"use client";
import { useEffect, useMemo, useState } from "react";
import lignes from "@/data/tournees.json";
import { analyser, analyserDictee, grouper, suggerer } from "@/lib/search";
import { useDictee } from "@/lib/useDictee";
import { useEcranAllume, useReglages, vibrer } from "@/lib/useReglages";
import Reglages, { BoutonReglages } from "./Reglages";
import Resultat, { Choix, Retour } from "./Resultat";

const villes = grouper(lignes);

export default function Recherche() {
  const [saisie, setSaisie] = useState("");
  const [resultat, setResultat] = useState(null);
  const [reglagesOuverts, setReglagesOuverts] = useState(false);
  const [reglages, modifierReglages] = useReglages();
  useEcranAllume(reglages.ecranAllume);
  const enAttente = resultat?.statut === "voie" ? resultat.ville : null;

  // Micro suspendu pendant l'affichage du numéro, tant qu'un choix est attendu
  // à l'écran, pendant la saisie au clavier et quand les réglages sont ouverts.
  const numeroAffiche = resultat?.statut === "trouve";
  const choixAttendu = resultat?.statut === "choix" || resultat?.statut === "voie";
  const dictee = useDictee(
    (alternatives) => setResultat(analyserDictee(villes, alternatives, enAttente)),
    numeroAffiche || choixAttendu || saisie !== "" || reglagesOuverts
  );

  // Le numéro disparaît après la durée choisie, puis l'écoute reprend.
  useEffect(() => {
    if (resultat?.statut !== "trouve") return;
    const minuteur = setTimeout(() => setResultat(null), reglages.duree * 1000);
    return () => clearTimeout(minuteur);
  }, [resultat, reglages.duree]);

  // Une vibration par nouveau résultat (pas quand on change le réglage).
  useEffect(() => {
    if (reglages.vibrations) vibrer(resultat);
  }, [resultat]); // eslint-disable-line react-hooks/exhaustive-deps

  const suggestions = useMemo(() => suggerer(villes, saisie), [saisie]);

  function afficher(r) {
    setResultat(r);
    setSaisie("");
    document.activeElement?.blur(); // referme le clavier
    window.scrollTo(0, 0);
  }

  function retour() {
    setResultat(null);
    setSaisie("");
    document.activeElement?.blur();
  }

  function valider(e) {
    e.preventDefault();
    if (saisie.trim()) afficher(analyser(villes, saisie, enAttente));
  }

  function basculerMicro() {
    setSaisie("");
    dictee.basculer();
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col">
      <header className="sticky top-0 z-10 bg-poste-jaune px-4 pb-4 pt-[max(1rem,env(safe-area-inset-top))]">
        <div className="mb-3 flex items-center justify-between">
          <h1 className="text-2xl font-black text-poste-bleu">Tournées</h1>
          <BoutonReglages onClick={() => setReglagesOuverts(true)} />
        </div>
        <form onSubmit={valider} role="search" className="relative">
          <input
            value={saisie}
            onChange={(e) => setSaisie(e.target.value)}
            placeholder="Ville, code postal ou rue"
            aria-label="Ville, code postal ou rue"
            enterKeyHint="search"
            autoComplete="off"
            className="h-14 w-full rounded-xl border-2 border-poste-bleu bg-white pl-4 pr-14 text-lg outline-none focus:ring-4 focus:ring-poste-bleu/30"
          />
          {saisie && (
            <button
              type="button"
              onClick={() => setSaisie("")}
              aria-label="Effacer"
              className="absolute right-1 top-1 h-12 w-12 text-2xl text-slate-500"
            >
              ×
            </button>
          )}
        </form>
      </header>

      <main className="flex-1 p-4 pb-44" aria-live="polite">
        {saisie.trim().length >= 2 ? (
          <div className="space-y-3">
            <Retour onRetour={retour} />
            {suggestions.length ? (
              <Choix
                elements={suggestions}
                onChoisir={afficher}
                numero={Number(saisie.match(/(?<!\d)\d{1,4}(?!\d)/)?.[0] ?? NaN) || null}
              />
            ) : (
              <p className="py-6 text-center text-slate-500">
                Aucune suggestion. Validez avec la touche Recherche du clavier.
              </p>
            )}
          </div>
        ) : (
          <Resultat resultat={resultat} onChoisir={afficher} onRetour={retour} />
        )}
      </main>

      <Reglages
        ouvert={reglagesOuverts}
        onFermer={() => setReglagesOuverts(false)}
        reglages={reglages}
        onModifier={modifierReglages}
      />

      <footer className="pointer-events-none fixed inset-x-0 bottom-0 mx-auto max-w-md border-t border-slate-200 bg-fond px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 text-center">
        <p className="mb-2 min-h-6 text-poste-bleu" role="status">
          {!dictee.disponible
            ? "Dictée non disponible sur ce navigateur."
            : dictee.erreur ||
              dictee.provisoire ||
              (dictee.ecoute ? "Je vous écoute…" : dictee.actif ? "Micro en pause" : "Micro désactivé")}
        </p>
        <button
          type="button"
          onClick={basculerMicro}
          disabled={!dictee.disponible}
          aria-label={dictee.actif ? "Désactiver le micro" : "Activer le micro"}
          aria-pressed={dictee.actif}
          className={`pointer-events-auto inline-flex h-24 w-24 items-center justify-center rounded-full border-4 border-poste-jaune text-white shadow-lg active:scale-95 disabled:opacity-40 ${
            dictee.actif ? "bg-red-600" : "bg-poste-bleu"
          } ${dictee.ecoute ? "animate-pulse" : ""
          }`}
        >
          <svg viewBox="0 0 24 24" className="h-11 w-11" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
            <rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor" />
            <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
          </svg>
        </button>
      </footer>
    </div>
  );
}