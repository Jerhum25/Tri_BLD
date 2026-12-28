"use client";
import { useEffect, useRef } from "react";
import base from "@/data/base.json";
import { DUREE } from "@/lib/useReglages";

const dateBase = base.date
  ? new Date(base.date).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" })
  : "date inconnue";
const PALIERS = (DUREE.max - DUREE.min) / DUREE.pas + 1;

export function BoutonReglages({ onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Réglages"
      className="flex h-12 w-12 items-center justify-center rounded-xl bg-white text-poste-bleu active:scale-95"
    >
      <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
        <circle cx="12" cy="12" r="3" />
      </svg>
    </button>
  );
}

function Interrupteur({ titre, aide, actif, onChange }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={actif}
      onClick={() => onChange(!actif)}
      className="flex w-full items-center justify-between gap-4 border-t border-slate-200 py-3 text-left"
    >
      <span>
        <span className="block font-semibold text-slate-800">{titre}</span>
        <span className="block text-sm text-slate-500">{aide}</span>
      </span>
      <span className={`relative h-8 w-14 shrink-0 rounded-full transition-colors ${actif ? "bg-poste-bleu" : "bg-slate-300"}`}>
        <span className={`absolute left-1 top-1 h-6 w-6 rounded-full bg-white transition-transform ${actif ? "translate-x-6" : ""}`} />
      </span>
    </button>
  );
}

export default function Reglages({ ouvert, onFermer, reglages, onModifier }) {
  const dialogue = useRef(null);

  useEffect(() => {
    const d = dialogue.current;
    if (ouvert && !d.open) d.showModal();
    else if (!ouvert && d.open) d.close();
  }, [ouvert]);

  const { duree } = reglages;
  const pourcent = ((duree - DUREE.min) / (DUREE.max - DUREE.min)) * 100;
  const bouton = "h-12 w-12 shrink-0 rounded-xl border-2 border-poste-bleu text-2xl text-poste-bleu disabled:opacity-30";

  return (
    <dialog
      ref={dialogue}
      onClose={onFermer}
      onClick={(e) => e.target === e.currentTarget && onFermer()}
      aria-labelledby="titre-reglages"
      className="mx-auto mb-0 mt-auto max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-3xl border-t-[6px] border-poste-jaune bg-white text-slate-900 backdrop:bg-slate-900/50"
    >
      <div className="px-5 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        <div className="flex items-center justify-between">
          <h2 id="titre-reglages" className="text-xl font-bold text-poste-bleu">Réglages</h2>
          <button type="button" onClick={onFermer} aria-label="Fermer" className="h-12 w-12 text-3xl text-slate-500">
            ×
          </button>
        </div>

        <label htmlFor="duree" className="mt-2 block text-slate-700">
          Durée d&apos;affichage de la tournée
        </label>
        <p className="my-2 text-center text-3xl font-black text-poste-bleu">
          {duree.toLocaleString("fr-FR")}
          <span className="ml-2 text-base font-semibold">{duree < 2 ? "seconde" : "secondes"}</span>
        </p>
        <div className="flex items-center gap-4">
          <button type="button" className={bouton} aria-label="Moins" disabled={duree <= DUREE.min} onClick={() => onModifier({ duree: duree - DUREE.pas })}>
            −
          </button>
          <div className="flex-1">
            <input
              id="duree"
              type="range"
              min={DUREE.min}
              max={DUREE.max}
              step={DUREE.pas}
              value={duree}
              onChange={(e) => onModifier({ duree: Number(e.target.value) })}
              className="curseur"
              style={{ "--rempli": `${pourcent}%` }}
            />
            {/* Un trait par palier de 0,5 s, aligné sur le centre du curseur. */}
            <div className="flex justify-between px-4" aria-hidden>
              {Array.from({ length: PALIERS }, (_, i) => (
                <span key={i} className="h-1.5 w-px bg-slate-400" />
              ))}
            </div>
            <div className="mt-1 flex justify-between text-sm text-slate-500">
              <span>{DUREE.min} s</span>
              <span>{DUREE.max} s</span>
            </div>
          </div>
          <button type="button" className={bouton} aria-label="Plus" disabled={duree >= DUREE.max} onClick={() => onModifier({ duree: duree + DUREE.pas })}>
            +
          </button>
        </div>

        <div className="mt-4">
          <Interrupteur
            titre="Garder l'écran allumé"
            aide="Pas de mise en veille pendant le tri"
            actif={reglages.ecranAllume}
            onChange={(ecranAllume) => onModifier({ ecranAllume })}
          />
          <Interrupteur
            titre="Vibrations"
            aide="1 : tournée trouvée · 2 : exception ou non répertorié"
            actif={reglages.vibrations}
            onChange={(vibrations) => {
              if (vibrations) navigator.vibrate?.(200);
              onModifier({ vibrations });
            }}
          />
        </div>

        <p className="border-t border-slate-200 py-3 text-center text-sm text-slate-500">
          Base de données du <strong className="text-slate-700">{dateBase}</strong>
        </p>
        <button type="button" onClick={onFermer} className="min-h-12 w-full rounded-xl bg-poste-bleu font-bold text-white">
          Terminé
        </button>
      </div>
    </dialog>
  );
}
