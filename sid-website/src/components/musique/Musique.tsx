"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import clsx from "clsx";
import Link from "@/components/Lien";
import { SidIcon } from "@/components/icons/SidIcon";
import {
  abonner,
  activerMusique,
  basculerSelection,
  choisirLieu,
  choixEvenement,
  etatMusique,
  etatServeur,
  infosPiste,
  minuterArret,
  precedent,
  refuserMusique,
  reglerMusique,
  sourdine,
  spectre,
  suivant,
  type Mode,
} from "@/lib/musique/moteur";
import type { Perso } from "@/lib/musique/perso";
import { CLES_MORCEAUX, GENRES, LIEUX, MORCEAUX, MUSIQUES_EVENEMENT, ORDRE_EVENEMENTS, ORDRE_GENRES, estEvenement, lieuPour, nomEvenement, type Evenement, type Piste } from "@/lib/musique/pistes";

/** État du lecteur, pour l'interface. */
export function useMusique() {
  return useSyncExternalStore(abonner, etatMusique, etatServeur);
}

function abonnerTheme(f: () => void) {
  const mo = new MutationObserver(f);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => mo.disconnect();
}
const themeAffiche = (): Evenement | null => {
  const t = document.documentElement.dataset.theme;
  return estEvenement(t) ? t : null;
};

/** L'événement affiché sur le site (thème du fond, posé par FondThemeSync et l'élection). */
export function useEvenementAffiche(): Evenement | null {
  return useSyncExternalStore(abonnerTheme, themeAffiche, () => null);
}

/** Indique au lecteur l'endroit de la page et l'événement affiché. `pret` : faux tant que le décor n'est pas connu. */
export function MusiqueDirecteur({ pret }: { pret: boolean }) {
  const chemin = usePathname() ?? "/dashboard";
  const { prefs } = useMusique();
  const evenement = useEvenementAffiche();
  // L'événement passe avant le choix « selon l'endroit » seulement : « toujours le même »
  // et « ma sélection » sont des choix du membre, ils gardent la main (Lot 124).
  const lieu = pret ? lieuPour(chemin, prefs.fetes && prefs.mode === "page" ? evenement : null) : null;
  useEffect(() => {
    if (lieu) choisirLieu(lieu, evenement);
  }, [lieu, evenement]);
  useEffect(() => () => choisirLieu(null), []);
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

export const MODES: { v: Mode; titre: string; aide: string }[] = [
  { v: "page", titre: "Selon l'endroit", aide: "Un morceau pour chaque endroit du site." },
  { v: "un", titre: "Toujours le même", aide: "Un seul morceau partout." },
  { v: "liste", titre: "Ma sélection", aide: "Tes morceaux préférés, l'un après l'autre." },
];

/**
 * Les choix d'une liste déroulante : morceaux du site par genre (ceux des
 * événements rangés par événement), puis ceux du membre. `tous` : un premier
 * choix « tous ses morceaux » (pour un événement).
 */
export function OptionsPistes({ persos, avecStyle = false, tous }: { persos: Perso[]; avecStyle?: boolean; tous?: string }) {
  const option = (k: (typeof CLES_MORCEAUX)[number]) => (
    <option key={k} value={k}>
      {avecStyle ? `${MORCEAUX[k].titre} — ${MORCEAUX[k].style}` : MORCEAUX[k].titre}
    </option>
  );
  return (
    <>
      {tous && <option value="tous">{tous}</option>}
      {ORDRE_GENRES.filter((g) => g !== "fetes").map((g) => (
        <optgroup key={g} label={GENRES[g]}>
          {CLES_MORCEAUX.filter((k) => MORCEAUX[k].genre === g).map(option)}
        </optgroup>
      ))}
      {ORDRE_EVENEMENTS.map((ev) => (
        <optgroup key={ev} label={nomEvenement(ev)}>
          {MUSIQUES_EVENEMENT[ev].filter((k) => MORCEAUX[k].genre === "fetes").map(option)}
        </optgroup>
      ))}
      {persos.length > 0 && (
        <optgroup label="Tes morceaux">
          {persos.map((p) => (
            <option key={p.id} value={`perso:${p.id}`}>
              {p.nom}
            </option>
          ))}
        </optgroup>
      )}
    </>
  );
}

/** Spectre du son qui sort, en barres (immobile si l'animation est réduite). */
function Spectre({ actif }: { actif: boolean }) {
  const toile = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = toile.current;
    const g = c?.getContext("2d");
    if (!c || !g || !actif) return;
    const donnees = new Uint8Array(new ArrayBuffer(128));
    const N = 24;
    const lisse = new Float32Array(N);
    const calme = document.documentElement.classList.contains("calme") || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let id = 0;
    const dessine = () => {
      const r = window.devicePixelRatio || 1;
      const w = c.clientWidth;
      const h = c.clientHeight;
      if (c.width !== Math.round(w * r)) c.width = Math.round(w * r);
      if (c.height !== Math.round(h * r)) c.height = Math.round(h * r);
      g.setTransform(r, 0, 0, r, 0, 0);
      g.clearRect(0, 0, w, h);
      const ok = spectre(donnees);
      const couleur = getComputedStyle(c).color;
      const bw = w / N;
      for (let i = 0; i < N; i++) {
        // Bandes logarithmiques de 170 Hz à 15 kHz ; l'aigu, moins fort, est un peu relevé.
        const a = Math.max(1, Math.round(90 ** (i / N)));
        const b = Math.max(a + 1, Math.round(90 ** ((i + 1) / N)));
        let m = 0;
        for (let k = a; k < b; k++) m = Math.max(m, ok ? donnees[k] : 0);
        const v = Math.min(1, (m / 255) * (1 + (0.9 * i) / N));
        lisse[i] = calme ? v : lisse[i] * 0.55 + v * 0.45;
        const bh = Math.max(2, lisse[i] ** 1.4 * h);
        g.fillStyle = i % 6 === 5 ? "#c8261f" : couleur;
        g.fillRect(i * bw + 1, h - bh, bw - 2, bh);
      }
      if (!calme) id = requestAnimationFrame(dessine);
    };
    dessine();
    const t = calme ? setInterval(dessine, 1000) : null;
    return () => {
      cancelAnimationFrame(id);
      if (t) clearInterval(t);
    };
  }, [actif]);
  return <canvas ref={toile} aria-hidden className="musique-spectre" />;
}

/** Temps restant avant l'arrêt, en minutes. */
function useRestant(fin: number | null) {
  const [, force] = useState(0);
  useEffect(() => {
    if (!fin) return;
    const t = setInterval(() => force((n) => n + 1), 15000);
    return () => clearInterval(t);
  }, [fin]);
  return fin ? Math.max(1, Math.ceil((fin - Date.now()) / 60000)) : null;
}

/** Bouton de l'en-tête et mini-lecteur : marche/arrêt, morceau, volume, façon de choisir. */
export function MusiqueBouton() {
  const e = useMusique();
  const { prefs } = e;
  const [invite, setInvite] = useState(false);
  const [ouvert, setOuvert] = useState(false);
  const racine = useRef<HTMLSpanElement>(null);
  const panneau = useId();
  const boite = useRef<HTMLDivElement>(null);

  // Le panneau ne dépasse jamais le bas de l'écran (petits téléphones, texte agrandi).
  useLayoutEffect(() => {
    if (!ouvert) return;
    const ajuste = () => {
      const el = boite.current;
      if (el) el.style.maxHeight = `${Math.max(180, window.innerHeight - el.getBoundingClientRect().top - 12)}px`;
    };
    ajuste();
    window.addEventListener("resize", ajuste);
    return () => window.removeEventListener("resize", ajuste);
  }, [ouvert]);

  useEffect(() => {
    if (prefs.choisi) return setInvite(false);
    const t = setTimeout(() => setInvite(true), 2500);
    return () => clearTimeout(t);
  }, [prefs.choisi]);

  // Fermeture : clic ailleurs, Échap.
  useEffect(() => {
    if (!ouvert) return;
    const dehors = (ev: PointerEvent) => {
      if (!racine.current?.contains(ev.target as Node)) setOuvert(false);
    };
    const touche = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") {
        setOuvert(false);
        racine.current?.querySelector<HTMLButtonElement>("button.musique-bouton")?.focus();
      }
    };
    document.addEventListener("pointerdown", dehors);
    document.addEventListener("keydown", touche);
    return () => {
      document.removeEventListener("pointerdown", dehors);
      document.removeEventListener("keydown", touche);
    };
  }, [ouvert]);

  const allume = prefs.active;
  const infos = e.piste ? infosPiste(e.piste, e.persos) : null;
  const titre = infos?.titre ?? null;
  const bulle = !allume ? "Musique coupée" : e.erreur ? "Musique indisponible" : e.chargement ? "Musique : chargement…" : `Musique : ${titre ?? "…"}`;
  const fete = e.lieu === "fetes" && e.evenement ? e.evenement : null;
  const ici = e.lieu && e.lieu !== "fetes" ? e.lieu : "central";
  const restant = useRestant(e.arretA);
  const favori = !!e.piste && prefs.liste.includes(e.piste);

  return (
    <span ref={racine} className="relative shrink-0">
      <button
        type="button"
        onClick={() => {
          setOuvert((o) => !o);
          setInvite(false);
        }}
        aria-label={`Musique : ${allume ? (titre ?? "activée") : "coupée"}`}
        aria-expanded={ouvert}
        aria-controls={panneau}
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

      {ouvert && (
        <div ref={boite} id={panneau} role="dialog" aria-label="Musique" className="musique-panneau">
          <div className="flex items-center justify-between gap-3">
            <p className="font-display text-lg uppercase leading-none tracking-wide text-ink">Musique</p>
            <label className="musique-interrupteur" title={allume ? "Couper la musique" : "Mettre la musique"}>
              <input type="checkbox" checked={allume} onChange={(ev) => activerMusique(ev.target.checked)} aria-label="Musique du site" autoFocus />
              <span aria-hidden />
            </label>
          </div>

          <div className="mt-3 rounded-lg bg-ink/5 px-3 py-2">
            <p className="font-mono text-[11px] text-ink/70">
              {!allume ? "Coupée" : e.attente ? "Démarre au prochain clic" : e.chargement ? "Chargement…" : fete ? nomEvenement(fete) : prefs.mode === "liste" ? "Ma sélection" : prefs.mode === "un" ? "Toujours le même" : LIEUX[ici].nom}
            </p>
            <div className="flex items-center gap-2">
              <p className="min-w-0 flex-1 truncate font-body text-base font-extrabold text-ink">{titre ?? "—"}</p>
              {e.piste && allume && (
                <button
                  type="button"
                  onClick={() => basculerSelection(e.piste!)}
                  aria-pressed={favori}
                  aria-label={favori ? `Retirer ${titre} de ma sélection` : `Ajouter ${titre} à ma sélection`}
                  title={favori ? "Dans ma sélection (toucher pour retirer)" : "Ajouter à ma sélection"}
                  className={clsx("musique-coeur", favori && "is-on")}
                >
                  <svg viewBox="0 0 24 24" aria-hidden width="18" height="18">
                    <path d="M12 20.5 4.2 12.9a4.9 4.9 0 0 1 7-6.9l.8.8.8-.8a4.9 4.9 0 0 1 7 6.9Z" />
                  </svg>
                </button>
              )}
            </div>
            {infos && <p className="truncate font-body text-xs text-ink/75">{infos.style}</p>}
            {allume && <Spectre actif={e.joue} />}
          </div>

          {fete ? (
            <label className="mt-2 block">
              <span className="font-body text-xs font-semibold text-ink/80">Pendant l&apos;événement ({nomEvenement(fete)})</span>
              <select className="musique-choix mt-1 w-full" value={choixEvenement(prefs, fete)} onChange={(ev) => reglerMusique({ evenements: { [fete]: ev.target.value as Piste | "tous" } })}>
                <OptionsPistes persos={e.persos} avecStyle tous={`Ses ${MUSIQUES_EVENEMENT[fete].length} morceaux, à la suite`} />
              </select>
            </label>
          ) : prefs.mode === "liste" ? null : (
            <label className="mt-2 block">
              <span className="font-body text-xs font-semibold text-ink/80">{prefs.mode === "un" ? "Partout" : `Ici (${LIEUX[ici].nom})`}</span>
              <select
                className="musique-choix mt-1 w-full"
                value={prefs.mode === "un" ? prefs.unique : prefs.lieux[ici]}
                onChange={(ev) => {
                  const v = ev.target.value as Piste;
                  if (prefs.mode === "un") reglerMusique({ unique: v });
                  else reglerMusique({ lieux: { ...prefs.lieux, [ici]: v } });
                }}
              >
                <OptionsPistes persos={e.persos} avecStyle />
              </select>
            </label>
          )}
          {e.rotation && (
            <div className="mt-2 grid grid-cols-[auto_1fr] gap-2">
              <button type="button" onClick={precedent} disabled={!allume || !e.retour} className="musique-action px-3" aria-label="Morceau précédent" title="Morceau précédent">
                <svg viewBox="0 0 24 24" aria-hidden width="16" height="16" fill="currentColor">
                  <path d="M6 5h2.5v14H6zM20 5v14L9 12z" />
                </svg>
              </button>
              <button type="button" onClick={suivant} disabled={!allume} className="musique-action">
                Morceau suivant
              </button>
            </div>
          )}

          <label className="mt-3 flex items-center gap-3">
            <span className="font-body text-xs font-semibold text-ink/80">Volume</span>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={Math.round(prefs.volume * 100)}
              onChange={(ev) => reglerMusique({ volume: Number(ev.target.value) / 100 })}
              aria-label="Volume de la musique"
              className="min-w-0 flex-1 accent-[#c8261f]"
            />
            <span className="w-9 text-right font-mono text-xs text-ink/75">{Math.round(prefs.volume * 100)}</span>
          </label>

          {allume && (
            <div className="mt-3 flex flex-wrap items-center gap-1.5" role="group" aria-label="Couper la musique dans">
              <span className="font-body text-xs font-semibold text-ink/80">{restant ? `Coupée dans ${restant} min` : "Couper dans"}</span>
              {restant ? (
                <button type="button" className="musique-puce" onClick={() => minuterArret(null)}>
                  Annuler
                </button>
              ) : (
                [15, 30, 60].map((m) => (
                  <button key={m} type="button" className="musique-puce" onClick={() => minuterArret(m)}>
                    {m} min
                  </button>
                ))
              )}
            </div>
          )}

          {e.evenement && prefs.mode === "page" && (
            <label className="musique-priorite mt-3">
              <input type="checkbox" checked={prefs.fetes} onChange={(ev) => reglerMusique({ fetes: ev.target.checked })} />
              <span>
                Musique de l&apos;événement en priorité
                <span className="block font-normal text-ink/70">{nomEvenement(e.evenement)}, sauf mini-jeux et récap</span>
              </span>
            </label>
          )}

          <div role="radiogroup" aria-label="Façon de choisir" className="mt-3 grid grid-cols-3 gap-1">
            {MODES.map((m) => (
              <button
                key={m.v}
                type="button"
                role="radio"
                aria-checked={prefs.mode === m.v}
                title={m.aide}
                onClick={() => reglerMusique({ mode: m.v })}
                className={clsx("musique-mode", prefs.mode === m.v && "is-on")}
              >
                {m.titre}
              </button>
            ))}
          </div>

          <Link href="/dashboard/settings#son" scroll={false} onClick={() => setOuvert(false)} className="mt-3 block text-center font-body text-xs font-bold text-ink underline underline-offset-2">
            Tous les morceaux et réglages
          </Link>
        </div>
      )}

      {invite && !prefs.choisi && !ouvert && (
        <span role="group" aria-label="Musique du site" className="musique-invite">
          <span className="block font-body text-sm font-bold text-ink">Le S.I.D. a sa musique.</span>
          <span className="mt-0.5 block font-body text-xs text-ink/75">{CLES_MORCEAUX.length} morceaux composés pour lui, dont un pour chaque événement.</span>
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
