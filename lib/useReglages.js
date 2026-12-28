"use client";
import { useEffect, useState } from "react";

export const DUREE = { min: 1, max: 10, pas: 0.5 };
const DEFAUT = { duree: 2, ecranAllume: true, vibrations: true };
const CLE = "tournees.reglages";

// On ne fait pas confiance à ce qui est enregistré : valeurs bornées.
function valider(r) {
  const duree = Math.round(Number(r?.duree) / DUREE.pas) * DUREE.pas;
  return {
    duree: duree >= DUREE.min && duree <= DUREE.max ? duree : DEFAUT.duree,
    ecranAllume: typeof r?.ecranAllume === "boolean" ? r.ecranAllume : DEFAUT.ecranAllume,
    vibrations: typeof r?.vibrations === "boolean" ? r.vibrations : DEFAUT.vibrations,
  };
}

// Réglages enregistrés sur le téléphone.
export function useReglages() {
  const [reglages, setReglages] = useState(DEFAUT);

  useEffect(() => {
    try {
      setReglages(valider(JSON.parse(localStorage.getItem(CLE))));
    } catch {
      // Stockage indisponible : on garde les valeurs par défaut.
    }
  }, []);

  function modifier(changement) {
    const suivant = valider({ ...reglages, ...changement });
    setReglages(suivant);
    try {
      localStorage.setItem(CLE, JSON.stringify(suivant));
    } catch {}
  }

  return [reglages, modifier];
}

// Empêche la mise en veille tant que l'application est affichée.
export function useEcranAllume(actif) {
  useEffect(() => {
    if (!actif || !("wakeLock" in navigator)) return;
    let verrou;
    let fini = false;

    async function demander() {
      if (document.hidden || (verrou && !verrou.released)) return;
      try {
        const v = await navigator.wakeLock.request("screen");
        if (fini) v.release();
        else verrou = v;
      } catch {
        // Refusé (économiseur de batterie, par exemple).
      }
    }

    demander();
    // Android libère le verrou en arrière-plan : on le reprend au retour.
    // Le toucher sert de rattrapage si la première demande a été refusée.
    document.addEventListener("visibilitychange", demander);
    document.addEventListener("pointerdown", demander);
    return () => {
      fini = true;
      document.removeEventListener("visibilitychange", demander);
      document.removeEventListener("pointerdown", demander);
      verrou?.release();
    };
  }, [actif]);
}

// 1 vibration : tournée trouvée. 2 : exception ou non répertorié.
export function vibrer(resultat) {
  if (!resultat) return;
  const { statut, note, tournee, inconnue, mauvaisCode } = resultat;
  const alerte =
    statut === "inconnu" || Boolean(inconnue) || Boolean(mauvaisCode) || (statut === "trouve" && (note || !tournee));
  if (alerte) navigator.vibrate?.([200, 150, 200]);
  else if (statut === "trouve") navigator.vibrate?.(200);
}
