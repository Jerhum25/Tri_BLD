import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { analyser, analyserDictee, grouper } from "../lib/search.js";

const lignes = JSON.parse(readFileSync(new URL("../data/tournees.json", import.meta.url)));
const villes = grouper(lignes);

test("chaque ligne du fichier Excel est retrouvée", () => {
  for (const { ville, voie, tournee } of lignes) {
    for (const phrase of [`${ville} ${voie}`, `${voie} à ${ville}`]) {
      const r = analyser(villes, phrase);
      assert.equal(r.statut, "trouve", phrase);
      assert.equal(r.tournee, tournee, phrase);
    }
  }
});

test("variantes de dictée", () => {
  const cas = [
    ["baume les dames 12 rue de l'abreuvoir", "7102"],
    ["Baume les Dames boulevard de Besancon", "7182"],
    ["hyevre paroisse", "7112"],
    ["sechin", "7117"],
    ["Lomont sur Crete", "7113"],
  ];
  for (const [phrase, tournee] of cas) assert.equal(analyser(villes, phrase).tournee, tournee, phrase);
});

test("jamais de numéro en cas de doute", () => {
  for (const phrase of [
    "Besançon", "Hyèvre", "moulin", "grande rue", "Paris",
    "Baume les Dames", "Baume les Dames rue de la gare",
    "Baume les Dames rue des lys", "Baume les Dames moulin",
    "Baume les Messieurs",
  ]) {
    assert.notEqual(analyser(villes, phrase).statut, "trouve", phrase);
  }
});

test("voie dictée après la ville", () => {
  const attente = analyser(villes, "Baume-les-Dames").ville;
  assert.equal(analyserDictee(villes, ["rue du moulin"], attente).tournee, "7185");
  assert.equal(analyserDictee(villes, ["chemin du moulin"], attente).tournee, "7184");
  assert.equal(analyserDictee(villes, ["rue de la gare"], attente).statut, "voie");
});
