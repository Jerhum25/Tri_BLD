// Convertit data/tournees.xlsx en data/tournees.json (lancé avant "dev" et "build").
// Colonnes : A code postal, B ville, C voie, D numéro de tournée.
import { readFile, writeFile } from "node:fs/promises";
import { strFromU8, unzipSync } from "fflate";
import { readSheet } from "read-excel-file/node";

const [, ...rows] = await readSheet("data/tournees.xlsx");
const texte = (v) => String(v ?? "").trim().replace(/\s+/g, " ");

const lignes = [];
const erreurs = [];
const sansTournee = [];
const vues = new Map();
const codes = new Map(); // ville -> code postal

rows.forEach((row, i) => {
  let [cp, ville, voie, tournee] = [0, 1, 2, 3].map((c) => texte(row[c]));
  if (!cp && !ville && !voie && !tournee) return;
  const n = i + 2; // numéro de ligne dans Excel
  cp = cp && cp.padStart(5, "0"); // Excel supprime le zéro initial
  if (!/^\d{5}$/.test(cp)) erreurs.push(`ligne ${n} : code postal manquant ou invalide`);
  const nomVille = ville.replace(/\(.*?\)/g, "").trim().toLowerCase();
  if (codes.has(nomVille) && codes.get(nomVille) !== cp) {
    erreurs.push(`ligne ${n} : ${ville} a deux codes postaux différents`);
  }
  codes.set(nomVille, cp);
  const cle = `${ville}|${voie}`.toLowerCase();
  if (!ville) erreurs.push(`ligne ${n} : ville manquante`);
  if (vues.has(cle) && vues.get(cle) !== tournee) {
    erreurs.push(`ligne ${n} : ${ville} ${voie} a deux tournées différentes`);
  }
  vues.set(cle, tournee);
  if (!tournee) sansTournee.push(`ligne ${n} : ${ville} ${voie}`);
  lignes.push({ cp, ville, voie, tournee });
});

if (erreurs.length || !lignes.length) {
  console.error("Fichier Excel invalide :\n" + (erreurs.join("\n") || "aucune ligne"));
  process.exit(1);
}
if (sansTournee.length) {
  console.warn(`Attention, tournée non renseignée :\n${sansTournee.join("\n")}`);
}

// Date du dernier enregistrement, lue dans le fichier Excel lui-même
// (la date du fichier sur le disque change à chaque copie ou déploiement).
const proprietes = unzipSync(await readFile("data/tournees.xlsx"))["docProps/core.xml"];
const date = proprietes && strFromU8(proprietes).match(/<dcterms:modified[^>]*>([^<]+)</)?.[1];
if (!date) console.warn("Attention : date introuvable dans le fichier Excel.");
await writeFile("data/base.json", JSON.stringify({ date: date ?? null }) + "\n");

await writeFile("data/tournees.json", JSON.stringify(lignes, null, 2) + "\n");
console.log(`${lignes.length} lignes importées.`);
