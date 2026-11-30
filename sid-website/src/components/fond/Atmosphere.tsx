"use client";

import { useEffect, useRef, useState } from "react";
import type { Ctx, Scene } from "./atmosphere/scenes";

/**
 * Atmosphère des événements (Lot 105) : à la place du motif plat, une scène
 * peinte (ciel, reliefs, lumière, brume) et des particules en profondeur,
 * propres à chaque fête. Dessinée sur deux canevas derrière la page :
 *  - le fond, peint une fois (et à chaque changement de taille) ;
 *  - l'animation (neige, feux d'artifice, projecteurs…).
 * Le code n'est téléchargé que pendant un événement. Respecte les réglages
 * d'affichage : rien en mode épuré, contraste fort ou sans décor des fêtes ;
 * image fixe en mode calme ; assombrie en mode sombre (CSS).
 */
const MASQUE = ["epure", "contraste-fort", "sans-decor"];

function lireTheme() {
  const html = document.documentElement;
  const t = html.dataset.theme;
  if (!t || t === "sid" || MASQUE.some((k) => html.classList.contains(k))) return null;
  return t;
}

export function Atmosphere() {
  const [theme, setTheme] = useState<string | null>(null);
  const fond = useRef<HTMLCanvasElement>(null);
  const anim = useRef<HTMLCanvasElement>(null);
  const [pret, setPret] = useState(false);

  useEffect(() => {
    const maj = () => setTheme(lireTheme());
    maj();
    const mo = new MutationObserver(maj);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "class"] });
    return () => mo.disconnect();
  }, []);

  useEffect(() => {
    const html = document.documentElement;
    setPret(false);
    if (!theme) return;
    let fini = false;
    let raf = 0;
    let scene: Scene | null = null;
    let mesure = { w: 0, h: 0 };
    let minuterie: ReturnType<typeof setTimeout> | undefined;

    const dessiner = async () => {
      const { SCENES, plafonner } = await import("./atmosphere/scenes");
      const creer = SCENES[theme];
      const cf = fond.current;
      const ca = anim.current;
      if (fini || !creer || !cf || !ca) return;
      const rect = cf.getBoundingClientRect();
      const w = Math.round(rect.width);
      const h = Math.round(rect.height);
      if (!w || !h) return;
      mesure = { w, h };
      const mobile = w < 700;
      const dpr = Math.min(window.devicePixelRatio || 1, mobile ? 2 : 1.5);
      const dprA = Math.min(window.devicePixelRatio || 1, mobile ? 1.5 : 1.25);
      const ctx: Ctx = { w, h, mobile, r: graine(theme), u: Math.max(0.65, Math.min(1.4, Math.min(w / 1280, h / 820) * (mobile ? 1.25 : 1))) };
      scene = creer(ctx);
      for (const [cv, k] of [
        [cf, dpr],
        [ca, dprA],
      ] as const) {
        cv.width = Math.round(w * k);
        cv.height = Math.round(h * k);
        cv.getContext("2d")!.setTransform(k, 0, 0, k, 0, 0);
      }
      const gf = cf.getContext("2d")!;
      scene.fond(gf);
      plafonner(gf);
      html.classList.add("atmo");
      setPret(true);
      cancelAnimationFrame(raf);
      const ga = ca.getContext("2d")!;
      const calme = html.classList.contains("calme");
      let t = 0;
      let avant = performance.now();
      const pas = mobile ? 1000 / 31 : 1000 / 61;
      const image = (now: number) => {
        if (fini) return;
        raf = requestAnimationFrame(image);
        if (document.hidden || now - avant < pas) return;
        const dt = Math.min(0.05, (now - avant) / 1000);
        avant = now;
        t += dt;
        ga.clearRect(0, 0, w, h);
        scene?.image?.(ga, dt, t);
      };
      if (calme) {
        // Mode calme : une seule image, déjà « en cours » (particules posées).
        ga.clearRect(0, 0, w, h);
        for (let i = 0; i < 40; i++) {
          ga.clearRect(0, 0, w, h);
          scene.image?.(ga, 0.05, i * 0.05);
        }
      } else raf = requestAnimationFrame(image);
    };

    dessiner();
    const redimension = () => {
      clearTimeout(minuterie);
      minuterie = setTimeout(() => {
        const r = fond.current?.getBoundingClientRect();
        // La barre d'adresse des téléphones change un peu la hauteur : on ignore.
        if (r && (Math.abs(r.width - mesure.w) > 2 || Math.abs(r.height - mesure.h) > 120)) dessiner();
      }, 200);
    };
    window.addEventListener("resize", redimension);
    return () => {
      fini = true;
      cancelAnimationFrame(raf);
      clearTimeout(minuterie);
      window.removeEventListener("resize", redimension);
      html.classList.remove("atmo");
    };
  }, [theme]);

  if (!theme) return null;
  return (
    <div className={`atmo-couche${pret ? " atmo-pret" : ""}`} aria-hidden>
      <canvas ref={fond} />
      <canvas ref={anim} />
    </div>
  );
}

/** Même paysage pour un thème donné (le hasard dépend du thème et du jour). */
function graine(theme: string) {
  let a = new Date().getDate() * 7919;
  for (const c of theme) a = (Math.imul(a ^ c.charCodeAt(0), 2654435761) + 0x9e3779b9) >>> 0;
  let s = a >>> 0 || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
