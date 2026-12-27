// Convertit data/Tri_BLD.xlsx en data/tournees.json (lancé avant "dev" et "build").
import { writeFile } from "node:fs/promises";
import { readSheet } from "read-excel-file/node";

const [, ...rows] = await readSheet("data/Tri_BLD.xlsx");
const texte = (v) => String(v ?? "").trim();

const lignes = [];
const erreurs = [];
const vues = new Set();

rows.forEach((row, i) => {
  const [ville, voie, tournee] = [0, 1, 2].map((c) => texte(row[c]));
  if (!ville && !voie && !tournee) return;
  const n = i + 2; // numéro de ligne dans Excel
  const cle = `${ville}|${voie}`.toLowerCase();
  if (!ville || !tournee) erreurs.push(`ligne ${n} : ville ou tournée manquante`);
  else if (vues.has(cle)) erreurs.push(`ligne ${n} : doublon ${ville} ${voie}`);
  vues.add(cle);
  lignes.push({ ville, voie, tournee });
});

// Une tournée fausse est pire qu'un build qui échoue.
if (erreurs.length || !lignes.length) {
  console.error("Fichier Excel invalide :\n" + (erreurs.join("\n") || "aucune ligne"));
  process.exit(1);
}

await writeFile("data/tournees.json", JSON.stringify(lignes, null, 2) + "\n");
console.log(`${lignes.length} lignes importées.`);
