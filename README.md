# Tournées

    npm install
    npm run dev     # http://localhost:3000
    npm test        # vérifie les toutes les lignes et les cas douteux
    npm run build

## Mettre à jour les tournées
Remplacer `data/tournees.xlsx` (colonnes : code postal, ville, voie, numéro de tournée),
lancer `npm test`, puis redéployer. `data/tournees.json` est régénéré automatiquement.
Le build échoue si une ville manque ou si une voie a deux tournées différentes.
Une tournée vide est signalée et affichée « Non renseignée ».

## Micro
Le micro exige HTTPS (ou localhost) et une connexion Internet.
