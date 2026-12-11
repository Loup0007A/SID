"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import clsx from "clsx";
import { SidIcon } from "@/components/icons/SidIcon";
import { abonner, activerMusique, choisirMorceau, etatMusique, etatServeur, refuserMusique, sourdine } from "@/lib/musique/moteur";
import { MORCEAUX, morceauPour } from "@/lib/musique/pistes";

/** État du lecteur, pour l'interface. */
export function useMusique() {
  return useSyncExternalStore(abonner, etatMusique, etatServeur);
}

/** Choisit le morceau de la page (dans la mise en page du Dossier Central). `noel` : null tant que le décor n'est pas connu. */
export function MusiqueDirecteur({ noel }: { noel: boolean | null }) {
  const chemin = usePathname() ?? "/dashboard";
  const { prefs } = useMusique();
  const cle = noel === null ? null : morceauPour(chemin, noel && prefs.fetes);
  useEffect(() => {
    if (cle) choisirMorceau(cle);
  }, [cle, prefs.morceau, prefs.active]);
  useEffect(() => () => choisirMorceau(null), []);
  return null;
}

/** Baisse la musique tant que le composant est affiché (mini-jeu en cours). */
export function useSourdine(raison: string, niveau: number, actif = true) {
  useEffect(() => {
    if (!actif) return;
    sourdine(raison, niveau);
    return () => sourdine(raison, null);
  }, [raison, niveau, actif]);
}

/** Bouton de l'en-tête : couper ou remettre la musique ; invitation la première fois. */
export function MusiqueBouton() {
  const e = useMusique();
  const [invite, setInvite] = useState(false);
  useEffect(() => {
    if (e.prefs.choisi) return setInvite(false);
    const t = setTimeout(() => setInvite(true), 2500);
    return () => clearTimeout(t);
  }, [e.prefs.choisi]);

  const titre = e.piste ? MORCEAUX[e.piste].titre : null;
  const allume = e.prefs.active;
  const label = !allume ? "Mettre la musique" : e.attente ? "Lancer la musique" : "Couper la musique";
  const bulle = !allume ? "Musique coupée" : e.erreur ? "Musique indisponible" : e.chargement ? "Musique : chargement…" : `Musique : ${titre ?? "…"}`;

  return (
    <span className="relative shrink-0">
      <button
        type="button"
        onClick={() => activerMusique(!allume || e.attente)}
        aria-label={label}
        aria-pressed={allume}
        title={bulle}
        className={clsx(
          "musique-bouton relative flex h-9 w-9 items-center justify-center rounded-lg border bg-white/5 text-paper hover:bg-white/10",
          allume ? "border-gold/60" : "border-white/15",
        )}
      >
        <span className={clsx("transition-opacity", !allume && "opacity-75")}>
          <SidIcon name="notes" />
        </span>
        {allume && e.joue ? (
          <span className="musique-egaliseur" aria-hidden>
            <i />
            <i />
            <i />
          </span>
        ) : !allume ? (
          <span className="musique-barre" aria-hidden />
        ) : null}
      </button>
      {invite && !e.prefs.choisi && (
        <span role="group" aria-label="Musique du site" className="musique-invite">
          <span className="block font-body text-sm font-bold text-ink">Le S.I.D. a sa musique.</span>
          <span className="mt-0.5 block font-body text-xs text-ink/75">Des morceaux composés pour lui, selon la page. Le volume se règle dans Réglages.</span>
          <span className="mt-2 flex gap-2">
            <button type="button" onClick={() => activerMusique(true)} className="rounded-md bg-ink px-3 py-1.5 font-body text-xs font-bold text-paper hover:bg-red">
              Écouter
            </button>
            <button type="button" onClick={refuserMusique} className="rounded-md px-2 py-1.5 font-body text-xs font-semibold text-ink/80 underline-offset-2 hover:underline">
              Plus tard
            </button>
          </span>
        </span>
      )}
    </span>
  );
}
