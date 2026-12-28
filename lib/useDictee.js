"use client";
import { useEffect, useRef, useState } from "react";

const ERREURS = {
  "not-allowed": "Micro refusé. Autorisez-le dans les réglages du site.",
  "service-not-allowed": "Micro refusé. Autorisez-le dans les réglages du site.",
  "audio-capture": "Aucun micro détecté.",
  network: "La voix a besoin d'Internet. Tapez le nom ci-dessus.",
};

// Reconnaissance vocale du navigateur (Chrome sur Android).
// "actif" : choix de l'utilisateur (bouton). "pause" : suspension temporaire.
// Tant que le micro est actif et non suspendu, l'écoute est relancée en boucle.
export function useDictee(onPhrase, pause) {
  const [disponible, setDisponible] = useState(true);
  const [actif, setActif] = useState(false);
  const [provisoire, setProvisoire] = useState("");
  const [erreur, setErreur] = useState("");
  const callback = useRef(onPhrase);
  callback.current = onPhrase;

  useEffect(() => {
    setDisponible(Boolean(window.SpeechRecognition || window.webkitSpeechRecognition));
    // Le micro se coupe si l'application passe en arrière-plan.
    const masquer = () => document.hidden && setActif(false);
    document.addEventListener("visibilitychange", masquer);
    return () => document.removeEventListener("visibilitychange", masquer);
  }, []);

  useEffect(() => {
    if (!actif || pause) return;
    const Reco = window.SpeechRecognition || window.webkitSpeechRecognition;
    let reco;
    let relance;
    let fini = false;

    function ecouter() {
      reco = new Reco();
      reco.lang = "fr-FR";
      reco.interimResults = true;
      reco.maxAlternatives = 5;
      reco.onresult = (e) => {
        if (fini) return;
        const res = e.results[e.results.length - 1];
        if (!res.isFinal) return setProvisoire(res[0].transcript);
        setProvisoire("");
        callback.current(Array.from(res, (a) => a.transcript));
      };
      reco.onerror = (e) => {
        // Silence ("no-speech") : on relance simplement. Vraie panne : on coupe.
        if (fini || !ERREURS[e.error]) return;
        setErreur(ERREURS[e.error]);
        setActif(false);
      };
      reco.onend = () => {
        if (fini) return;
        setProvisoire("");
        relance = setTimeout(ecouter, 300);
      };
      try {
        reco.start();
      } catch {
        relance = setTimeout(ecouter, 300);
      }
    }

    ecouter();
    return () => {
      fini = true;
      clearTimeout(relance);
      reco.abort();
      setProvisoire("");
    };
  }, [actif, pause]);

  function basculer() {
    setErreur("");
    setActif((a) => !a);
  }

  return { disponible, actif, ecoute: actif && !pause, provisoire, erreur, basculer };
}
