import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { analyser, choisir, grouper, suggerer } from "../lib/search.js";

const lignes = JSON.parse(readFileSync(new URL("../data/tournees.json", import.meta.url)));
const villes = grouper(lignes);
const ville = (nom) => villes.find((v) => v.nom === nom);

// Numéros qu'on peut atteindre depuis un résultat (directement ou en choisissant).
const tournees = (r) =>
  r.statut === "trouve" ? [r.tournee] : r.statut === "choix" ? r.choix.map((c) => choisir(c.ville, c.ligne).tournee) : [];

test("toutes les voies et villes du fichier sont atteignables", () => {
  const rates = [];
  for (const v of villes) {
    for (const l of v.voies) {
      const r = analyser(villes, `${v.nom} ${l.base}`);
      if (!tournees(r).includes(l.tournee)) rates.push(`${v.nom} ${l.nom}`);
    }
    if (!v.voies.length) {
      const r = analyser(villes, v.nom);
      for (const x of v.variantes) if (!tournees(r).includes(x.tournee)) rates.push(v.nom);
    }
  }
  assert.deepEqual(rates, []);
});

test("phrases dictées", () => {
  const cas = [
    ["Baume les Dames avenue du général de Gaulle", "9701"],
    ["25110 Baume les Dames Grande rue", "9702"],
    ["Baume les Dames place du moulin 25 110", "9707"],
    ["Baume les Dames rue du moulin", "9703"],
    ["Baume les Dames route de Fontenotte", "9703"],
    ["Baume les Dames rue de Fontenotte", "9701"],
    ["Bretigney Notre Dame", "9702"],
    ["25110 Séchin", "9703"],
  ];
  for (const [phrase, t] of cas) assert.equal(analyser(villes, phrase).tournee, t, phrase);
});

test("code postal", () => {
  const seul = analyser(villes, "25110");
  assert.equal(seul.statut, "choix");
  assert.ok(seul.choix.every((c) => c.ville.cp === "25110"));
  assert.equal(analyser(villes, "75001").code, "75001");
  // Ville qui n'est pas à ce code : pas de numéro.
  const faux = analyser(villes, "25340 Séchin");
  assert.equal(faux.statut, "choix");
  assert.equal(faux.mauvaisCode, "25340");
  assert.ok(suggerer(villes, "25820").some((s) => s.ville.nom === "LAISSEY"));
});

test("jamais de numéro unique en cas de doute", () => {
  for (const phrase of [
    "Baume les Dames", "Baume les Dames Helvétie", "Baume les Dames chemin du moulin",
    "Baume les Dames rue inconnue", "Hyèvre", "Clerval", "Paris", "rue de la gare", "25110", "25340 Baume les Dames Gare",
  ]) {
    assert.notEqual(analyser(villes, phrase).statut, "trouve", phrase);
  }
});

test("tri par mot directeur et recherche au clavier", () => {
  const noms = ville("BAUME LES DAMES").voies.map((l) => l.base);
  assert.deepEqual(noms, [...noms].sort((a, b) => a.localeCompare(b, "fr")));
  assert.ok(suggerer(villes, "rue de la gare").some((s) => s.ligne?.nom === "GARE"));
});
