"use client";
import { useEffect, useMemo, useState } from "react";
import lignes from "@/data/tournees.json";
import { analyser, analyserDictee, grouper, suggerer } from "@/lib/search";
import { useDictee } from "@/lib/useDictee";
import Resultat, { Choix } from "./Resultat";

const villes = grouper(lignes);
const DUREE_AFFICHAGE = 1000; // ms pendant lesquelles le numéro reste à l'écran

export default function Recherche() {
  const [saisie, setSaisie] = useState("");
  const [resultat, setResultat] = useState(null);
  const enAttente = resultat?.statut === "voie" ? resultat.ville : null;

  // Micro suspendu pendant l'affichage du numéro et pendant la saisie au clavier.
  const numeroAffiche = resultat?.statut === "trouve";
  const dictee = useDictee(
    (alternatives) => setResultat(analyserDictee(villes, alternatives, enAttente)),
    numeroAffiche || saisie !== ""
  );

  // Le numéro disparaît après 2 secondes, puis l'écoute reprend.
  useEffect(() => {
    if (resultat?.statut !== "trouve") return;
    const minuteur = setTimeout(() => setResultat(null), DUREE_AFFICHAGE);
    return () => clearTimeout(minuteur);
  }, [resultat]);

  const suggestions = useMemo(() => suggerer(villes, saisie), [saisie]);

  function afficher(r) {
    setResultat(r);
    setSaisie("");
    document.activeElement?.blur(); // referme le clavier
    window.scrollTo(0, 0);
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
        <h1 className="mb-3 text-2xl font-black text-poste-bleu">Tournées</h1>
        <form onSubmit={valider} role="search" className="relative">
          <input
            value={saisie}
            onChange={(e) => setSaisie(e.target.value)}
            placeholder="Taper une ville ou une rue"
            aria-label="Ville ou rue"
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
          suggestions.length ? (
            <Choix elements={suggestions} onChoisir={afficher} />
          ) : (
            <p className="py-6 text-center text-slate-500">
              Aucune suggestion. Validez avec la touche Recherche du clavier.
            </p>
          )
        ) : (
          <Resultat resultat={resultat} onChoisir={afficher} />
        )}
      </main>

      <footer className="pointer-events-none fixed inset-x-0 bottom-0 mx-auto max-w-md bg-gradient-to-t from-fond from-70% to-transparent px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-6 text-center">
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