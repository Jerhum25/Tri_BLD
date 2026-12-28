// Numéro dans la rue : quelle ligne du fichier s'applique ?
// Formats reconnus : (35 à 49)  (1 à 3 et 2 à 8)  (17+18+19)  (21)  (sauf n°10 en 9703)
// Une ligne sans précision vaut pour tous les autres numéros.
// Règle : au moindre doute, on ne choisit pas à la place de l'utilisateur.

const EXCEPTION = /(?:n°\s*)?(\d+)\s+en\s+(\d+)/g;

export function lireTranche(nom) {
  const exceptions = [...nom.matchAll(EXCEPTION)].map(([, numero, tournee]) => ({ numero: Number(numero), tournee }));
  const texte = nom.replace(EXCEPTION, " ");
  const plages = [...texte.matchAll(/(\d+)\s*[A-Z]?\s*à\s*(\d+)/g)].map(([, de, a]) => [Number(de), Number(a)]);
  const liste = texte.match(/\((?:n°\s*)?(\d+(?:\s*\+\s*\d+)*)\)|\sn°\s*(\d+)\s*$/);
  return {
    exceptions,
    reste: /reste/i.test(texte),
    plages,
    liste: !plages.length && liste ? (liste[1] ?? liste[2]).split("+").map(Number) : null,
  };
}

// La voie a-t-elle des règles qui dépendent du numéro ?
export const depend = (lignes) =>
  lignes.some((l) => {
    const t = lireTranche(l.nom);
    return t.reste || t.plages.length || t.liste || t.exceptions.length;
  });

function candidates(tranches, n) {
  const listes = tranches.filter((t) => t.liste?.includes(n));
  if (listes.length) return listes;
  // Usage La Poste : « 35 à 49 » = les seuls impairs, « 2 à 34 » = les seuls pairs.
  const contient = ([de, a]) => n >= de && n <= a && (de % 2 !== a % 2 || n % 2 === de % 2);
  const plages = tranches.filter((t) => t.plages.some(contient));
  if (plages.length) return plages;
  const reste = tranches.filter((t) => t.reste);
  if (reste.length) return reste;
  return tranches.filter((t) => !t.plages.length && !t.liste);
}

// Retourne { exception }, { ligne } ou {} si on ne peut pas trancher.
export function appliquerNumero(lignes, n) {
  const tranches = lignes.map((ligne) => ({ ligne, ...lireTranche(ligne.nom) }));

  const exceptions = tranches.flatMap((t) => t.exceptions.filter((e) => e.numero === n).map((e) => ({ ...e, ligne: t.ligne })));
  if (exceptions.length) {
    return new Set(exceptions.map((e) => e.tournee)).size === 1 ? { exception: exceptions[0] } : {};
  }

  const resultats = candidates(tranches, n);
  const tournees = new Set(resultats.map((t) => t.ligne.tournee));
  return tournees.size === 1 ? { ligne: resultats[0].ligne } : {};
}