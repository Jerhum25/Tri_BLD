# Tournées

    npm install
    npm run dev     # http://localhost:3000
    npm test        # vérifie les 77 lignes et les cas douteux
    npm run build

## Mettre à jour les tournées
Remplacer `data/Tri_BLD.xlsx` (mêmes 3 colonnes : ville, dénomination de voie, numéro de tournée),
lancer `npm test`, puis redéployer. `data/tournees.json` est régénéré automatiquement.
Le build échoue si une ville ou une tournée manque, ou en cas de doublon.

## Micro
Le micro exige HTTPS (ou localhost) et une connexion Internet.
