import { appliquerNumero, depend, lireTranche } from "./numeros.js";

// Recherche tolérante aux fautes de frappe et aux erreurs de dictée.
// Règle : on n'affiche un numéro que si la correspondance est sûre,
// sinon on demande à l'utilisateur de choisir.

const ABREVIATIONS = {
  st: "saint", ste: "sainte", bd: "boulevard", bld: "boulevard", boul: "boulevard",
  av: "avenue", che: "chemin", chem: "chemin", imp: "impasse", rte: "route",
  espl: "esplanade", temp: "templiers",
};
const TYPES = [
  "rue", "boulevard", "chemin", "impasse", "avenue", "route", "place", "allee",
  "lotissement", "promenade", "esplanade", "quai", "faubourg", "grande",
];
const ARTICLES = ["de", "du", "des", "la", "le", "les", "l", "d"];
const LIAISONS = ["a", "au", "aux", "ville", "commune", "dans", "sur", "de"];

export function normaliser(texte) {
  return texte
    .toLowerCase()
    .replace(/œ/g, "oe")
    .replace(/\//g, " sur ")
    .replace(/\bn\.\s?d\./g, "notre dame")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .split(" ")
    .filter((m) => m && !/^\d+$/.test(m) && m !== "bis" && m !== "ter")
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

// "BOULLOCHE (reste n°)" -> base "BOULLOCHE", note "reste n°"
// "place MOULIN"         -> base "MOULIN" (type de voie écrit en minuscules devant)
const TYPE_DEVANT = /^(rue|place|route|chemin|impasse|avenue|boulevard|allée|promenade|esplanade) (?=\p{Lu})/u;
function decouper(texte) {
  const base = texte.replace(/\(.*?\)/g, " ").replace(/\s+/g, " ").trim().replace(TYPE_DEVANT, "");
  const note = [...texte.matchAll(/\((.*?)\)/g)].map((m) => m[1]).join(", ");
  const reste = texte.replace(/^[^(]*(\([^)]*\))?/, "").trim(); // « n°12 », « reste n° »
  return { base: base.replace(/ (n°\S*|reste n°)( .*)?$/, ""), note: reste && !reste.startsWith("(") ? `${note}, ${reste}` : note };
}

// "Mot directeur" (usage La Poste) : le dernier mot de la dénomination de voie.
const motDirecteur = (nom) => nom.trim().split(/[\s'’]+/).at(-1);
const alpha = (a, b) => a.localeCompare(b, "fr", { sensitivity: "base" });
const parMotDirecteur = (a, b) => alpha(motDirecteur(a.base), motDirecteur(b.base)) || alpha(a.nom, b.nom);

export function grouper(lignes) {
  const villes = new Map();
  for (const { cp, ville, voie, tournee } of lignes) {
    const { base: nomVille, note: noteVille } = decouper(ville);
    if (!villes.has(nomVille)) villes.set(nomVille, { nom: nomVille, cp, variantes: [], voies: [] });
    const v = villes.get(nomVille);
    if (voie) v.voies.push({ nom: voie, ...decouper(voie), tournee });
    else v.variantes.push({ nom: "", base: "", note: noteVille, tournee });
  }
  for (const { voies } of villes.values()) voies.sort(parMotDirecteur);
  return [...villes.values()];
}

const trouve = (ville, ligne, approx = false) => ({
  statut: "trouve", ville, voie: ligne.nom ? ligne : null, tournee: ligne.tournee, approx,
  // Pour une voie, seule une exception mérite une alerte : le reste est déjà dans son nom.
  note: ligne.nom && !lireTranche(ligne.nom).exceptions.length ? "" : ligne.note,
});

// Ville avec un numéro général ET des voies particulières (Clerval, Branne…).
const parDefaut = (ville) => (ville.voies.length ? (ville.variantes[0] ?? null) : null);

function resultatGeneral(ville, approx = false) {
  const general = parDefaut(ville);
  const autres = ville.voies.filter((l) => l.tournee !== general.tournee);
  const note = autres.length ? `Sauf ${autres.map((l) => `${l.nom} : ${l.tournee}`).join(" · ")}` : "";
  return { ...trouve(ville, general, approx), note };
}

// Les noms qui se prononcent pareil (ABBAYE / ABBAYES) sont traités ensemble.
const cleVoie = (ligne) => son(normaliser(ligne.base));

function groupes(ville) {
  const parCle = new Map();
  for (const ligne of ville.voies) {
    const cle = cleVoie(ligne);
    if (!parCle.has(cle)) parCle.set(cle, []);
    parCle.get(cle).push(ligne);
  }
  // « RENAUD (21) » : les autres numéros de la rue suivent le numéro général.
  const general = parDefaut(ville);
  if (general) {
    for (const lignes of parCle.values()) {
      const tranches = lignes.map((l) => lireTranche(l.nom));
      if (tranches.every((t) => t.liste || t.plages.length)) {
        const { base } = lignes[0];
        lignes.push({ nom: `${base} (autres numéros)`, base, note: "autres numéros", tournee: general.tournee });
      }
    }
  }
  return parCle;
}

// Numéro dans la rue connu : on applique les tranches et les exceptions.
function selonNumero(ville, lignes, numero, approx) {
  const { exception, ligne } = appliquerNumero(lignes, numero);
  const voie = (l) => ({ ...l, nom: `n° ${numero} · ${l.base}` });
  if (exception) {
    const l = exception.ligne;
    const note = `Exception pour le n° ${numero}`;
    return { ...trouve(ville, voie(l), approx), tournee: exception.tournee, note, regle: l.nom };
  }
  if (!ligne) {
    return { statut: "choix", precision: true, numero, choix: lignes.map((l) => ({ ville, ligne: l })) };
  }
  return { ...trouve(ville, voie(ligne), approx), note: "", regle: ligne.nom };
}

// Plusieurs lignes possibles : un numéro seulement si elles ont toutes le même.
function resoudre(ville, lignes, approx = false, numero = null) {
  if (numero !== null && lignes[0].nom && depend(lignes)) return selonNumero(ville, lignes, numero, approx);
  if (lignes.length === 1) return trouve(ville, lignes[0], approx);
  if (lignes[0].tournee && lignes.every((l) => l.tournee === lignes[0].tournee)) {
    // Même tournée partout : les tranches ne changent rien, mais les exceptions restent affichées.
    const nom = lignes[0].nom ? lignes[0].base : "";
    const note = lignes
      .filter((l) => l.nom && lireTranche(l.nom).exceptions.length)
      .map((l) => l.note)
      .join(" ; ");
    return trouve(ville, { ...lignes[0], nom, note }, approx);
  }
  return { statut: "choix", precision: true, choix: lignes.map((ligne) => ({ ville, ligne })) };
}

// L'utilisateur touche un élément d'une liste.
export function choisir(ville, ligne = null, numero = null, precision = false) {
  if (ligne) {
    // Après « Précisez », la ligne touchée fait foi.
    if (numero === null || precision || !ligne.nom) return trouve(ville, ligne);
    const memes = groupes(ville)
      .get(cleVoie(ligne))
      .filter((l) => typesDeLigne(l).join() === typesDeLigne(ligne).join());
    return resoudre(ville, memes, false, numero);
  }
  if (parDefaut(ville)) return resultatGeneral(ville);
  if (ville.voies.length) return { statut: "voie", ville, numero };
  return resoudre(ville, ville.variantes);
}

const typeDe = (mots) => mots.find((m) => TYPES.includes(m));
// Le type peut être écrit devant le nom (« rue MOULIN ») ou entre parenthèses.
const typesDeLigne = (ligne) =>
  normaliser(`${ligne.nom.match(TYPE_DEVANT)?.[1] ?? ""} ${ligne.note}`)
    .split(" ")
    .filter((m) => TYPES.includes(m));

// Voies d'une ville classées par ressemblance du mot directeur.
function classerVoies(ville, demande) {
  const mots = demande.split(" ");
  const dernier = mots.at(-1);
  const coeur = mots.filter((m) => !TYPES.includes(m) && !ARTICLES.includes(m)).join(" ");
  return [...groupes(ville).values()]
    .map((lignes) => {
      const essais = [...new Set(lignes.map((l) => normaliser(l.base)))].map((nom) => {
        const fin = nom.split(" ").at(-1);
        return {
          longueur: fin.length,
          exact: dernier === fin || compact(coeur) === compact(nom),
          complet: compact(coeur) === compact(nom), // départage BASSE COUR / MI COUR
          memeSon: son(dernier) === son(fin),
          score: Math.max(similarite(dernier, fin), similarite(coeur, nom)),
        };
      });
      essais.sort((a, b) => b.complet - a.complet || b.exact - a.exact || b.score - a.score);
      return { lignes, ...essais[0] };
    })
    .sort((a, b) => b.complet - a.complet || b.exact - a.exact || b.memeSon - a.memeSon || b.score - a.score);
}

function voieSure(classement) {
  const [a, b] = classement;
  if (!a) return null;
  if (a.complet && !b?.complet) return a;
  if (a.exact) return b?.exact ? null : a;
  if (a.memeSon) return b?.memeSon ? null : a;
  // Mots courts (CUDE / CURIE…) : pas d'à-peu-près.
  return a.score >= 0.86 && a.longueur >= 6 && a.score - (b?.score ?? 0) >= 0.1 ? a : null;
}

export function chercherVoie(ville, demande, numero = null) {
  const classement = classerVoies(ville, demande);
  const sure = voieSure(classement);
  const general = parDefaut(ville);
  if (!sure) {
    const proches = classement.filter((c) => c.score >= 0.65).slice(0, 4);
    if (!proches.length) {
      // Voie non listée : numéro général s'il existe, sinon « non répertoriée ».
      return general ? resultatGeneral(ville) : { statut: "voie", ville, inconnue: demande, numero };
    }
    const choix = proches.flatMap((c) => c.lignes.map((ligne) => ({ ville, ligne })));
    if (general) choix.push({ ville, ligne: { ...general, note: "", libelle: "Autre voie" } });
    return { statut: "choix", choix, phrase: demande, numero };
  }

  // « rue » / « place » départage les homonymes : ABBANS (Rue) et ABBANS (Place).
  let { lignes } = sure;
  const type = typeDe(demande.split(" "));
  if (type) {
    const memeType = lignes.filter((l) => typesDeLigne(l).includes(type));
    if (memeType.length) lignes = memeType;
    else if (lignes.every((l) => typesDeLigne(l).length)) {
      // On a dit « rue » et le fichier ne connaît que la place : à confirmer.
      return { statut: "choix", choix: lignes.map((ligne) => ({ ville, ligne })), phrase: demande, numero };
    }
  }
  return resoudre(ville, lignes, !sure.exact, numero);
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
          const exact = compact(extrait) === compact(nom);
          if (exact > meilleur.exact || (exact === meilleur.exact && score > meilleur.score)) {
            meilleur = { ville, score, debut, fin, exact };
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

// Code postal dicté ou tapé : « 25110 », « 25 110 »…
const CODE = /(?<!\d)\d(?:[\s.-]?\d){4}(?!\d)/;
const lireCode = (phrase) => {
  const trouveCode = phrase.match(CODE);
  if (!trouveCode) return { code: null, reste: phrase };
  const reste = phrase.replace(CODE, " ").replace(/code postal/i, " ").trim();
  return { code: trouveCode[0].replace(/\D/g, ""), reste };
};
const villesDuCode = (villes, code) =>
  villes.filter((v) => v.cp === code).sort((a, b) => alpha(a.nom, b.nom));

// Numéro dans la rue : « 39 », « 4 bis », « 27 B ». (« 4ème » n'en est pas un.)
const NUMERO = /(?<![\p{L}\d])(\d{1,4})(?:\s?(?:bis|ter|b))?(?![\p{L}\d])/iu;
const lireNumero = (phrase) => {
  const n = phrase.match(NUMERO);
  return n ? { numero: Number(n[1]), texte: phrase.replace(NUMERO, " ").trim() } : { numero: null, texte: phrase };
};

export function analyser(villes, phrase, villeEnAttente = null) {
  const { code, reste: sansCode } = lireCode(phrase);
  const { numero, texte: reste } = lireNumero(sansCode);
  if (!code) return analyserNom(villes, reste, villeEnAttente, numero);

  const duCode = villesDuCode(villes, code);
  if (!duCode.length) return { statut: "inconnu", phrase, code };
  if (!normaliser(reste)) {
    // Code seul : on fait toujours choisir la ville.
    return { statut: "choix", code, choix: duCode.map((ville) => ({ ville, ligne: null })) };
  }

  const r = analyserNom(duCode, reste, villeEnAttente?.cp === code ? villeEnAttente : null, numero);
  if (r.statut !== "inconnu") return r;

  // La ville dite n'est pas à ce code postal : jamais de numéro sans confirmation.
  const ailleurs = analyserNom(villes, reste, null, numero);
  if (ailleurs.statut === "inconnu") return { statut: "inconnu", phrase };
  const choix =
    ailleurs.statut === "choix"
      ? ailleurs.choix
      : [{ ville: ailleurs.ville, ligne: ailleurs.voie ?? null }];
  return { statut: "choix", choix, phrase, mauvaisCode: code, numero };
}

// villeEnAttente : ville choisie pour laquelle il manque encore la voie.
function analyserNom(villes, phrase, villeEnAttente, numero) {
  const norm = normaliser(phrase);
  if (!norm) return { statut: "inconnu", phrase };
  const mots = norm.split(" ");
  let classement = classerVilles(villes, mots);

  // « Chaux les Clerval » n'est pas « Clerval » : un nom contenu dans un plus long est écarté.
  const englobe = (a, b) => a.debut <= b.debut && a.fin >= b.fin && a.fin - a.debut > b.fin - b.debut;
  const longs = classement.filter((c) => c.score >= 0.86);
  classement = classement.filter((c) => !longs.some((l) => englobe(l, c)));

  // « Baume les Dames rue d'Esnans » : la ville avec voies passe avant le nom de la rue.
  const avecVoies = classement.find((c) => c.ville.voies.length && c.score >= 0.86);
  const premier = avecVoies || classement[0];
  const second = classement.find((c) => c !== premier);
  const reste = resteHorsVille(mots, premier);

  // Des mots non compris autour d'une ville sans voies : on fait confirmer.
  const sure =
    (premier.exact || (premier.score >= 0.86 && premier.score - (second?.score ?? 0) >= 0.06)) &&
    (premier.ville.voies.length > 0 || !reste);

  if (sure) {
    const { ville } = premier;
    if (!ville.voies.length) return resoudre(ville, ville.variantes, !premier.exact);
    if (reste) return chercherVoie(ville, reste, numero);
    return parDefaut(ville) ? resultatGeneral(ville, !premier.exact) : { statut: "voie", ville, numero };
  }

  if (villeEnAttente) {
    const r = chercherVoie(villeEnAttente, norm, numero);
    if (r.statut === "trouve" || r.precision) return r;
  }

  // Voie dite sans la ville : proposée, jamais validée d'office.
  const choix = [];
  for (const ville of villes) {
    const voie = voieSure(classerVoies(ville, norm));
    if (voie) choix.push(...voie.lignes.map((ligne) => ({ ville, ligne })));
  }
  const debutDeNom = (c) => ` ${normaliser(c.ville.nom)}`.includes(` ${norm}`);
  classement
    .filter((c) => c.score >= 0.6 || debutDeNom(c))
    .sort((a, b) => debutDeNom(b) - debutDeNom(a))
    .slice(0, 6)
    .forEach((c) => choix.push({ ville: c.ville, ligne: null }));

  if (choix.length) return { statut: "choix", choix: choix.slice(0, 8), phrase, numero };
  if (villeEnAttente) return { statut: "voie", ville: villeEnAttente, inconnue: norm, numero };
  return { statut: "inconnu", phrase };
}

// Le micro renvoie plusieurs interprétations de la même phrase.
export function analyserDictee(villes, alternatives, villeEnAttente = null) {
  const resultats = alternatives.map((a) => analyser(villes, a, villeEnAttente));
  const premier = resultats[0];
  if (premier.code || premier.mauvaisCode) return premier;
  // La 1re interprétation fait foi ; les autres ne servent que si elle n'aboutit pas.
  if (premier.statut === "trouve" || premier.statut === "voie" || premier.precision) return premier;

  const surs = resultats.filter((r) => r.statut === "trouve");
  const distincts = [...new Map(surs.map((r) => [`${r.ville.nom}|${r.voie?.nom}`, r])).values()];
  if (distincts.length === 1) return { ...distincts[0], approx: true };
  if (distincts.length > 1) {
    const choix = distincts.map((r) => ({ ville: r.ville, ligne: r.voie }));
    return { statut: "choix", choix, phrase: alternatives[0], numero: distincts[0].numero };
  }
  return resultats.find((r) => r.statut !== "inconnu") ?? premier;
}

// Suggestions pendant la saisie au clavier.
export function suggerer(villes, saisie) {
  // « 25 » ou « 25110 … » est un code postal ; « 39 butterlin » un numéro dans la rue.
  const debutCode = saisie.trim().match(/^(\d{2,5}$|\d{5})/)?.[0];
  const q = normaliser(saisie);
  if (debutCode) villes = villes.filter((v) => v.cp.startsWith(debutCode));
  if (debutCode && !q) {
    return [...villes].sort((a, b) => alpha(a.nom, b.nom)).map((ville) => ({ ville, ligne: null }));
  }
  if (q.length < 2) return [];
  const tout = villes.flatMap((ville) => [
    { ville, ligne: null, texte: normaliser(ville.nom) },
    ...ville.voies.map((ligne) => ({ ville, ligne, texte: normaliser(`${ligne.nom} ${ville.nom}`) })),
  ]);
  const mots = q.split(" ").filter((m) => !TYPES.includes(m) && !ARTICLES.includes(m));
  const cherches = mots.length ? mots : q.split(" ");
  return tout
    .filter((e) => cherches.every((m) => ` ${e.texte}`.includes(` ${m}`)))
    .sort((a, b) => b.texte.startsWith(cherches[0]) - a.texte.startsWith(cherches[0]))
    .slice(0, 30);
}