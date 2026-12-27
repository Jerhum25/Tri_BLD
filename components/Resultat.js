import { choisir } from "@/lib/search";

export function Choix({ elements, onChoisir }) {
  return (
    <ul className="space-y-2">
      {elements.map(({ ville, voie }) => (
        <li key={`${ville.nom}|${voie?.nom ?? ""}`}>
          <button
            type="button"
            onClick={() => onChoisir(choisir(ville, voie))}
            className="flex min-h-14 w-full items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-left active:bg-poste-jaune/30"
          >
            <span>
              <span className="block font-semibold text-poste-bleu first-letter:uppercase">
                {voie ? voie.nom : ville.nom}
              </span>
              {voie && <span className="block text-sm text-slate-500">{ville.nom}</span>}
            </span>
            <span aria-hidden className="text-xl text-poste-bleu">›</span>
          </button>
        </li>
      ))}
    </ul>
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
        Activez le micro et dites le nom d&apos;une ville.
        <br />À Baume-les-Dames, ajoutez le nom de la rue.
      </p>
    );
  }

  if (resultat.statut === "trouve") {
    const { ville, voie, tournee, approx } = resultat;
    return (
      <section className="overflow-hidden rounded-2xl bg-white shadow-md">
        <div className="bg-poste-bleu px-4 py-3 text-center text-white">
          <h2 className="text-2xl font-bold">{ville.nom}</h2>
          {voie && <p className="text-lg first-letter:uppercase">{voie.nom}</p>}
        </div>
        <div className="px-4 py-6 text-center">
          <p className="text-sm font-semibold uppercase tracking-widest text-slate-500">Tournée</p>
          <p className="text-8xl font-black tabular-nums text-poste-bleu">{tournee}</p>
        </div>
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
            <p className="text-lg font-bold">{ville.nom}</p>
            <p>Quelle voie ? Touchez-la.</p>
          </div>
        )}
        <Choix elements={ville.voies.map((voie) => ({ ville, voie }))} onChoisir={onChoisir} />
      </section>
    );
  }

  if (resultat.statut === "choix") {
    return (
      <section className="space-y-3">
        <Retour onRetour={onRetour} />
        <p className="text-lg font-bold text-poste-bleu">Vouliez-vous dire… ?</p>
        <p className="text-sm text-slate-500">Entendu ou saisi : « {resultat.phrase} »</p>
        <Choix elements={resultat.choix} onChoisir={onChoisir} />
      </section>
    );
  }

  return (
    <div className="rounded-xl border-2 border-red-600 bg-red-50 px-4 py-4 text-red-800">
      <p className="text-lg font-bold">Ville non répertoriée</p>
      <p className="text-sm">Entendu ou saisi : « {resultat.phrase} »</p>
    </div>
  );
}