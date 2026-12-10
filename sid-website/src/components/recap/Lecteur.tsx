"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as PointerEv } from "react";
import { createPortal } from "react-dom";
import { construire, plancheFiche, type Theme } from "./planches";
import { FinDossier } from "./FinDossier";
import { FiltreEncre, calme } from "./briques";
import type { Recap } from "@/types/recap";
import { BRAND } from "@/lib/brand";

/**
 * Le dossier en plein écran, planche après planche (comme une story) :
 * toucher à droite pour avancer, à gauche pour revenir, appui long pour
 * mettre en pause, glisser vers le bas pour fermer. Clavier : flèches,
 * espace, Échap.
 */

type Vue = { i: number; tour: number };

const vars = (t: Theme) => ({ "--fond": t.fond, "--texte": t.texte, "--accent": t.accent, "--barre": t.barre }) as CSSProperties;

const interactif = (t: EventTarget | null) => t instanceof Element && !!t.closest("button, a, input, select, textarea");

export function Lecteur({ recap, onFermer }: { recap: Recap; onFermer: () => void }) {
  const revoir = useRef<() => void>(() => {});
  const planches = useMemo(
    () => [...construire(recap), plancheFiche(recap, <FinDossier r={recap} onRevoir={() => revoir.current()} />)],
    [recap],
  );
  const N = planches.length;
  const [vue, setVue] = useState<Vue>({ i: 0, tour: 0 });
  const [sortante, setSortante] = useState<(Vue & { sens: 1 | -1 }) | null>(null);
  const [tenu, setTenu] = useState(false);
  const [cache, setCache] = useState(false);
  const [arret, setArret] = useState(false);
  const [secousse, setSecousse] = useState(false);
  const [monte, setMonte] = useState(false);
  const scene = useRef<HTMLDivElement>(null);
  const carte = useRef<HTMLDivElement>(null);
  const appui = useRef<{ x: number; y: number; minuteur: number; long: boolean } | null>(null);
  const { i, tour } = vue;
  const p = planches[i];
  const sigle = BRAND.name.replace(/\./g, "");

  function aller(n: number, sens: 1 | -1) {
    if (n < 0 || n >= N) return;
    setSortante(n !== i && !calme() ? { i, tour, sens } : null);
    setVue({ i: n, tour: tour + 1 });
  }
  const suivant = () => {
    if (i < N - 1) aller(i + 1, 1);
  };
  const precedent = () => aller(Math.max(0, i - 1), -1);
  revoir.current = () => aller(0, 1);

  // Monté côté navigateur seulement (portail dans <body>).
  useEffect(() => setMonte(true), []);

  // Page figée derrière, focus dans le lecteur, rendu au départ à la fermeture.
  useEffect(() => {
    if (!monte) return;
    const avant = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const html = document.documentElement;
    const ancien = html.style.overflow;
    html.style.overflow = "hidden";
    carte.current?.focus({ preventScroll: true });
    return () => {
      html.style.overflow = ancien;
      avant?.focus({ preventScroll: true });
    };
  }, [monte]);

  // Onglet masqué : pause.
  useEffect(() => {
    const v = () => setCache(document.hidden);
    document.addEventListener("visibilitychange", v);
    return () => document.removeEventListener("visibilitychange", v);
  }, []);

  // La feuille retirée disparaît une fois l'animation finie.
  useEffect(() => {
    if (!sortante) return;
    const t = window.setTimeout(() => setSortante(null), 620);
    return () => clearTimeout(t);
  }, [sortante]);

  // Le tampon s'abat : la carte tressaille (et le téléphone avec).
  useEffect(() => {
    if (!p.tampon || calme()) return;
    let fin = 0;
    const t = window.setTimeout(
      () => {
        setSecousse(true);
        try {
          navigator.vibrate?.(12);
        } catch {
          /* sans vibreur */
        }
        fin = window.setTimeout(() => setSecousse(false), 320);
      },
      (p.tampon + 0.22) * 1000,
    );
    return () => {
      clearTimeout(t);
      clearTimeout(fin);
      setSecousse(false);
    };
  }, [i, tour, p.tampon]);

  // Clavier (réabonné à chaque rendu : toujours la planche en cours).
  useEffect(() => {
    const piege = (e: KeyboardEvent) => {
      const racine = scene.current;
      if (!racine) return;
      const f = [...racine.querySelectorAll<HTMLElement>("button:not([disabled]), a[href]")].filter((el) => el.offsetParent !== null && !el.closest("[inert]"));
      if (f.length === 0) return;
      const a = document.activeElement;
      if (!racine.contains(a) || (e.shiftKey && a === f[0]) || (e.shiftKey && a === carte.current)) {
        e.preventDefault();
        (e.shiftKey ? f[f.length - 1] : f[0]).focus();
      } else if (!e.shiftKey && a === f[f.length - 1]) {
        e.preventDefault();
        f[0].focus();
      }
    };
    const k = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key === "Escape") {
        e.preventDefault();
        onFermer();
      } else if (e.key === "ArrowRight" || e.key === "PageDown") {
        e.preventDefault();
        suivant();
      } else if (e.key === "ArrowLeft" || e.key === "PageUp") {
        e.preventDefault();
        precedent();
      } else if (e.key === " " && !interactif(e.target)) {
        e.preventDefault();
        if (p.duree > 0) setArret((a) => !a);
        else suivant();
      } else if (e.key === "Tab") piege(e);
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  });

  function relacher() {
    const a = appui.current;
    appui.current = null;
    if (a) clearTimeout(a.minuteur);
    setTenu(false);
    return a;
  }

  function onDown(e: PointerEv<HTMLDivElement>) {
    if (!e.isPrimary || e.button !== 0 || interactif(e.target)) return;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      /* déjà relâché */
    }
    const minuteur = window.setTimeout(() => {
      if (!appui.current) return;
      appui.current.long = true;
      setTenu(true);
    }, 230);
    appui.current = { x: e.clientX, y: e.clientY, minuteur, long: false };
  }

  function onUp(e: PointerEv<HTMLDivElement>) {
    const a = relacher();
    if (!a || a.long) return;
    const dx = e.clientX - a.x;
    const dy = e.clientY - a.y;
    if (dy > 110 && dy > Math.abs(dx) * 1.4) return onFermer();
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) return dx < 0 ? suivant() : precedent();
    if (Math.abs(dx) > 14 || Math.abs(dy) > 14) return;
    const r = e.currentTarget.getBoundingClientRect();
    if (e.clientX - r.left < r.width * 0.3) precedent();
    else suivant();
  }

  const pause = tenu || cache || arret;

  const rendre = (v: Vue, role: string) => {
    const pl = planches[v.i];
    const fantome = role === "dessous" ? v.i !== i : role.includes("retire");
    return (
      <section
        key={`${v.i}-${v.tour}`}
        className={`recap-planche ${pl.trame ? `trame-${pl.trame}` : ""} ${pl.classe ?? ""} ${role}`}
        style={vars(pl.theme)}
        aria-hidden={fantome || undefined}
        inert={fantome || undefined}
      >
        {pl.contenu}
      </section>
    );
  };

  let feuilles;
  if (!sortante) feuilles = [rendre(vue, "")];
  else if (sortante.sens === 1) feuilles = [rendre(sortante, "dessous"), rendre(vue, "dessus")];
  else feuilles = [rendre(vue, "dessous"), rendre(sortante, "dessus retire")];

  if (!monte) return null;

  return createPortal(
    <div ref={scene} className="recap recap-scene" style={vars(p.theme)} role="dialog" aria-modal="true" aria-label={`Récap de l'année ${recap.annee}`}>
      <FiltreEncre />
      <div
        ref={carte}
        tabIndex={-1}
        className={`recap-carte ${p.theme.sombre ? "sombre" : ""} ${pause ? "pause" : ""} ${tenu ? "tenu" : ""} ${secousse ? "secousse" : ""}`}
        style={vars(p.theme)}
        onPointerDown={onDown}
        onPointerUp={onUp}
        onPointerCancel={relacher}
        onContextMenu={(e) => {
          if (!interactif(e.target)) e.preventDefault();
        }}
      >
        <div className="recap-progres" aria-hidden="true">
          {planches.map((pl, j) => (
            <span key={pl.cle} className={j < i || (j === i && pl.duree === 0) ? "lu" : j === i ? "en-cours" : ""}>
              <i
                key={j === i ? `t${tour}` : "x"}
                style={{ "--duree": `${pl.duree}s` } as CSSProperties}
                onAnimationEnd={
                  j === i && pl.duree > 0
                    ? (e) => {
                        if (e.target === e.currentTarget) suivant();
                      }
                    : undefined
                }
              />
            </span>
          ))}
        </div>

        <div className="recap-haut">
          <span className="piece min-w-0 truncate">
            {sigle}/{recap.annee} · {recap.agent.nickname}
          </span>
          <span className="flex shrink-0 gap-[6px]">
            {p.duree > 0 && (
              <button type="button" className="recap-bouton-rond" onClick={() => setArret((a) => !a)} aria-label={arret ? "Reprendre" : "Mettre en pause"} aria-pressed={arret}>
                {arret ? <Ico d="M8 5.5v13l10.5-6.5z" plein /> : <Ico d="M8.5 5.5v13M15.5 5.5v13" />}
              </button>
            )}
            <button type="button" className="recap-bouton-rond" onClick={onFermer} aria-label="Fermer le récap">
              <Ico d="M6.5 6.5l11 11M17.5 6.5l-11 11" />
            </button>
          </span>
        </div>

        {feuilles}

        {p.cle !== "fiche" && (
          <div className="recap-pied" aria-hidden="true">
            <span>
              Pièce {i + 1}/{N}
            </span>
            <span>{p.titre}</span>
          </div>
        )}

        <p className="sr-only" aria-live="polite">
          {p.lecture}
        </p>
      </div>

      <button type="button" className="recap-fleche avant" onClick={precedent} disabled={i === 0} aria-label="Planche précédente">
        <Ico d="M14.5 5.5L8 12l6.5 6.5" />
      </button>
      <button type="button" className="recap-fleche apres" onClick={suivant} disabled={i === N - 1} aria-label="Planche suivante">
        <Ico d="M9.5 5.5L16 12l-6.5 6.5" />
      </button>
    </div>,
    document.body,
  );
}

function Ico({ d, plein }: { d: string; plein?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill={plein ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
      <path d={d} />
    </svg>
  );
}
