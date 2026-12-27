// Recherche tolérante aux fautes de frappe et aux erreurs de dictée.
// Règle : on n'affiche un numéro que si la correspondance est sûre,
// sinon on demande à l'utilisateur de choisir.

const ABREVIATIONS = {
  st: "saint", ste: "sainte", bd: "boulevard", bld: "boulevard",
  boul: "boulevard", av: "avenue", che: "chemin", chem: "chemin", imp: "impasse",
};
const TYPES = ["rue", "boulevard", "chemin", "impasse", "avenue", "route", "place", "allee", "lotissement"];
const ARTICLES = ["de", "du", "des", "la", "le", "les", "l", "d"];
const LIAISONS = ["a", "au", "aux", "ville", "commune", "dans", "sur", "de"];

export function normaliser(texte) {
  return texte
    .toLowerCase()
    .replace(/œ/g, "oe")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .split(" ")
    .filter((m) => m && !/^\d+$/.test(m) && m !== "bis")
    .map((m) => ABREVIATIONS[m] ?? m)
    .join(" ");
}

// Approximation phonétique du français.
function son(norm) {
  return norm
    .split(" ")
    .map((m) =>
      m
        .replace(/ch/g, "S")
        .replace(/ph/g, "f")
        .replace(/eau|au/g, "o")
        .replace(/ai|ei/g, "e")
        .replace(/qu/g, "k")
        .replace(/c(?=[eiy])/g, "s")
        .replace(/c/g, "k")
        .replace(/y/g, "i")
        .replace(/h/g, "")
        .replace(/(.)\1+/g, "$1")
        .replace(/(?<=..)e?[stxzd]?$/, "")
    )
    .join("");
}

function distance(a, b) {
  let prec = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const ligne = [i];
    for (let j = 1; j <= b.length; j++) {
      ligne[j] = Math.min(prec[j] + 1, ligne[j - 1] + 1, prec[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prec = ligne;
  }
  return prec[b.length];
}

const ratio = (a, b) => (a && b ? 1 - distance(a, b) / Math.max(a.length, b.length) : 0);
const compact = (s) => s.replace(/ /g, "");
const similarite = (a, b) => Math.max(ratio(compact(a), compact(b)), ratio(son(a), son(b)) * 0.97);

// "Mot directeur" (usage La Poste) : le dernier mot de la dénomination de voie.
const motDirecteur = (nom) => nom.trim().split(/[\s'’]+/).at(-1);
const alpha = (a, b) => a.localeCompare(b, "fr", { sensitivity: "base" });
// À mot directeur égal (chemin / rue du moulin), on départage par le nom complet.
const parMotDirecteur = (a, b) => alpha(motDirecteur(a.nom), motDirecteur(b.nom)) || alpha(a.nom, b.nom);

export function grouper(lignes) {
  const villes = new Map();
  for (const { ville, voie, tournee } of lignes) {
    if (!villes.has(ville)) villes.set(ville, { nom: ville, tournee: null, voies: [] });
    if (voie) villes.get(ville).voies.push({ nom: voie, tournee });
    else villes.get(ville).tournee = tournee;
  }
  for (const { voies } of villes.values()) voies.sort(parMotDirecteur);
  return [...villes.values()];
}

const trouve = (ville, voie = null, approx = false) => ({
  statut: "trouve", ville, voie, tournee: voie ? voie.tournee : ville.tournee, approx,
});

const typeDe = (mots) => mots.find((m) => TYPES.includes(m));
const coeur = (mots) => mots.filter((m) => !TYPES.includes(m) && !ARTICLES.includes(m)).join(" ");

function classerVoies(ville, demande) {
  const mots = demande.split(" ");
  return ville.voies
    .map((voie) => {
      const nom = normaliser(voie.nom);
      const motsVoie = nom.split(" ");
      const complet = similarite(demande, nom);
      const partiel = similarite(coeur(mots), coeur(motsVoie));
      const typeDifferent = typeDe(mots) && typeDe(motsVoie) && typeDe(mots) !== typeDe(motsVoie);
      const sur = complet >= 0.9 || (!typeDifferent && partiel >= 0.85);
      return { voie, sur, exact: compact(demande) === compact(nom), score: Math.max(complet, partiel) };
    })
    .sort((a, b) => b.exact - a.exact || b.sur - a.sur || b.score - a.score);
}

export function chercherVoie(ville, demande) {
  const [premier, second] = classerVoies(ville, demande);
  const unique = premier?.sur && (premier.exact || !second?.sur);
  if (unique) return trouve(ville, premier.voie, !premier.exact);
  return { statut: "voie", ville, inconnue: demande };
}

function classerVilles(villes, mots) {
  return villes
    .map((ville) => {
      const nom = normaliser(ville.nom);
      const taille = nom.split(" ").length;
      let meilleur = { ville, score: 0, debut: 0, fin: 0, exact: false };
      // La ville peut être n'importe où dans la phrase.
      for (let debut = 0; debut < mots.length; debut++) {
        for (let fin = debut + 1; fin <= Math.min(mots.length, debut + taille + 2); fin++) {
          const extrait = mots.slice(debut, fin).join(" ");
          const score = similarite(extrait, nom);
          if (score > meilleur.score) {
            meilleur = { ville, score, debut, fin, exact: compact(extrait) === compact(nom) };
          }
        }
      }
      return meilleur;
    })
    .sort((a, b) => b.exact - a.exact || b.score - a.score || (b.fin - b.debut) - (a.fin - a.debut));
}

const resteHorsVille = (mots, { debut, fin }) => {
  const reste = [...mots.slice(0, debut), ...mots.slice(fin)];
  while (reste.length && LIAISONS.includes(reste[0])) reste.shift();
  while (reste.length && LIAISONS.includes(reste.at(-1))) reste.pop();
  return reste.join(" ");
};

// villeEnAttente : ville choisie pour laquelle il manque encore la voie.
export function analyser(villes, phrase, villeEnAttente = null) {
  const norm = normaliser(phrase);
  if (!norm) return { statut: "inconnu", phrase };
  const mots = norm.split(" ");
  const classement = classerVilles(villes, mots);

  // « boulevard de Besançon Baume-les-Dames » : la ville avec voies est prioritaire.
  const avecVoies = typeDe(mots) && classement.find((c) => c.ville.voies.length && c.score >= 0.86);
  const premier = avecVoies || classement[0];
  const second = classement.find((c) => c !== premier);
  const reste = premier ? resteHorsVille(mots, premier) : "";

  // Des mots non compris autour d'une ville sans voies : on fait confirmer.
  const sure =
    premier &&
    (premier.exact || (premier.score >= 0.86 && premier.score - second.score >= 0.06)) &&
    (premier.ville.voies.length > 0 || !reste);

  if (sure) {
    const { ville } = premier;
    if (!ville.voies.length) return trouve(ville, null, !premier.exact);
    return reste ? chercherVoie(ville, reste) : { statut: "voie", ville };
  }

  if (villeEnAttente) {
    const r = chercherVoie(villeEnAttente, norm);
    if (r.statut === "trouve") return r;
  }

  // Voie dite sans la ville : proposée, jamais validée d'office.
  const choix = [];
  for (const ville of villes) {
    for (const v of classerVoies(ville, norm).filter((v) => v.sur)) choix.push({ ville, voie: v.voie });
  }
  const debutDeNom = (c) => ` ${normaliser(c.ville.nom)}`.includes(` ${norm}`);
  classement
    .filter((c) => c.score >= 0.6 || debutDeNom(c))
    .sort((a, b) => debutDeNom(b) - debutDeNom(a))
    .slice(0, 4)
    .forEach((c) => choix.push({ ville: c.ville, voie: null }));

  if (choix.length) return { statut: "choix", choix: choix.slice(0, 5), phrase };
  if (villeEnAttente) return { statut: "voie", ville: villeEnAttente, inconnue: norm };
  return { statut: "inconnu", phrase };
}

// Le micro renvoie plusieurs interprétations de la même phrase.
export function analyserDictee(villes, alternatives, villeEnAttente = null) {
  const resultats = alternatives.map((a) => analyser(villes, a, villeEnAttente));
  const surs = resultats.filter((r) => r.statut === "trouve");
  const distincts = [...new Map(surs.map((r) => [`${r.ville.nom}|${r.voie?.nom}`, r])).values()];

  // La 1re interprétation fait foi ; les autres ne servent que si elle n'aboutit pas.
  if (resultats[0].statut === "trouve" || resultats[0].statut === "voie") return resultats[0];
  if (distincts.length === 1) return { ...distincts[0], approx: true };
  if (distincts.length > 1) {
    return { statut: "choix", choix: distincts.map(({ ville, voie }) => ({ ville, voie })), phrase: alternatives[0] };
  }
  return resultats.find((r) => r.statut !== "inconnu") ?? resultats[0];
}

export const choisir = (ville, voie = null) =>
  voie || !ville.voies.length ? trouve(ville, voie) : { statut: "voie", ville };

// Suggestions pendant la saisie au clavier.
export function suggerer(villes, saisie) {
  const q = normaliser(saisie);
  if (q.length < 2) return [];
  const tout = villes.flatMap((ville) => [
    { ville, voie: null, texte: normaliser(ville.nom) },
    ...ville.voies.map((voie) => ({ ville, voie, texte: normaliser(`${voie.nom} ${ville.nom}`) })),
  ]);
  const mots = q.split(" ");
  return tout
    .filter((e) => mots.every((m) => ` ${e.texte}`.includes(` ${m}`)))
    .sort((a, b) => b.texte.startsWith(q) - a.texte.startsWith(q))
    .slice(0, 8);
}