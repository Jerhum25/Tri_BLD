import { useState } from "react";
import { choisir } from "@/lib/search";

const initiale = ({ ville, ligne }) => (ligne?.base || ville.nom).normalize("NFD")[0].toUpperCase();

export function Choix({ elements, onChoisir, numero = null, precision = false }) {
  return (
    <ul className="space-y-2">
      {elements.map(({ ville, ligne }) => (
        <li key={`${ville.nom}|${ligne?.nom}|${ligne?.note}|${ligne?.tournee}`}>
          <button
            type="button"
            onClick={() => onChoisir(choisir(ville, ligne, numero, precision))}
            className="flex min-h-14 w-full items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-left active:bg-poste-jaune/30"
          >
            <span>
              <span className="block font-semibold text-poste-bleu">
                {ligne?.libelle || ligne?.nom || ligne?.note || ville.nom}
              </span>
              <span className="block text-sm text-slate-500">
                {ligne ? `${ville.nom} · ${ville.cp}` : ville.cp}
              </span>
            </span>
            <span aria-hidden className="text-xl text-poste-bleu">›</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

// Longue liste (voies d'une ville, villes d'un code postal) : accès par initiale.
function Liste({ elements, ...choix }) {
  const [lettre, setLettre] = useState(null);
  const lettres = [...new Set(elements.map(initiale))];
  const visibles = elements.filter((e) => !lettre || initiale(e) === lettre);
  return (
    <>
      {elements.length > 15 && (
        <div className="grid grid-cols-7 gap-1">
          {lettres.map((l) => (
            <button
              key={l}
              type="button"
              onClick={() => setLettre(l === lettre ? null : l)}
              aria-pressed={l === lettre}
              className={`h-11 rounded-lg border font-bold ${
                l === lettre ? "border-poste-bleu bg-poste-bleu text-white" : "border-slate-200 bg-white text-poste-bleu"
              }`}
            >
              {l}
            </button>
          ))}
        </div>
      )}
      <Choix elements={visibles} {...choix} />
    </>
  );
}

export function Retour({ onRetour }) {
  return (
    <button
      type="button"
      onClick={onRetour}
      className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border-2 border-poste-bleu bg-white font-bold text-poste-bleu active:bg-poste-jaune/30"
    >
      <span aria-hidden>‹</span> Retour
    </button>
  );
}

export default function Resultat({ resultat, onChoisir, onRetour }) {
  if (!resultat) {
    return (
      <p className="px-4 py-10 text-center text-slate-500">
        Activez le micro et dites une ville ou un code postal.
        <br />Si la ville a plusieurs voies, ajoutez le nom de la voie.
      </p>
    );
  }

  if (resultat.statut === "trouve") {
    const { ville, voie, note, tournee, approx, regle } = resultat;
    return (
      <section className="overflow-hidden rounded-2xl bg-white shadow-md">
        <div className="bg-poste-bleu px-4 py-3 text-center text-white">
          <h2 className="text-2xl font-bold">{ville.nom}</h2>
          <p className="text-sm tracking-widest text-white/80">{ville.cp}</p>
          {voie && <p className="text-lg">{voie.nom}</p>}
        </div>
        {note && (
          <p className="border-b-2 border-amber-400 bg-amber-100 px-4 py-3 text-center text-lg font-bold text-amber-950">
            ⚠ {note}
          </p>
        )}
        <div className="px-4 py-6 text-center">
          <p className="text-sm font-semibold uppercase tracking-widest text-slate-500">Tournée</p>
          {tournee ? (
            <p className="text-8xl font-black tabular-nums text-poste-bleu">{tournee}</p>
          ) : (
            <p className="text-3xl font-black text-red-700">Non renseignée</p>
          )}
        </div>
        {regle && regle !== voie?.base && (
          <p className="border-t border-slate-200 px-4 py-2 text-center text-sm text-slate-500">Ligne du fichier : {regle}</p>
        )}
        {approx && (
          <p className="border-t border-amber-200 bg-amber-50 px-4 py-2 text-center text-sm text-amber-900">
            Nom reconnu approximativement : vérifiez la ville{voie ? " et la voie" : ""}.
          </p>
        )}
      </section>
    );
  }

  if (resultat.statut === "voie") {
    const { ville, inconnue } = resultat;
    return (
      <section className="space-y-3">
        <Retour onRetour={onRetour} />
        {inconnue ? (
          <div className="rounded-xl border-2 border-red-600 bg-red-50 px-4 py-3 text-red-800">
            <p className="text-lg font-bold">Rue non répertoriée</p>
            <p className="text-sm">
              Entendu ou saisi : « {inconnue} » à {ville.nom}
            </p>
          </div>
        ) : (
          <div className="rounded-xl bg-poste-bleu px-4 py-3 text-white">
            <p className="text-lg font-bold">
              {ville.nom} · {ville.cp}
            </p>
            <p>Quelle voie ? Touchez-la.</p>
          </div>
        )}
        <Liste
          key={ville.nom}
          elements={ville.voies.map((ligne) => ({ ville, ligne }))}
          onChoisir={onChoisir}
          numero={resultat.numero}
        />
      </section>
    );
  }

  if (resultat.statut === "choix") {
    return (
      <section className="space-y-3">
        <Retour onRetour={onRetour} />
        <p className="text-lg font-bold text-poste-bleu">
          {resultat.precision && resultat.numero != null
            ? `N° ${resultat.numero} : quelle ligne s'applique ?`
            : resultat.code
              ? `Code postal ${resultat.code} : quelle ville ?`
            : resultat.precision
              ? "Précisez :"
              : "Vouliez-vous dire… ?"}
        </p>
        {resultat.mauvaisCode && (
          <p className="rounded-xl border-2 border-red-600 bg-red-50 px-4 py-3 font-bold text-red-800">
            Ne correspond pas au code postal {resultat.mauvaisCode}. Vérifiez l&apos;adresse.
          </p>
        )}
        {resultat.phrase && <p className="text-sm text-slate-500">Entendu ou saisi : « {resultat.phrase} »</p>}
        <Liste
          key={resultat.code}
          elements={resultat.choix}
          onChoisir={onChoisir}
          numero={resultat.numero}
          precision={resultat.precision}
        />
      </section>
    );
  }

  return (
    <div className="rounded-xl border-2 border-red-600 bg-red-50 px-4 py-4 text-red-800">
      <p className="text-lg font-bold">
        {resultat.code ? "Code postal non répertorié" : "Ville non répertoriée"}
      </p>
      <p className="text-sm">Entendu ou saisi : « {resultat.phrase} »</p>
    </div>
  );
}