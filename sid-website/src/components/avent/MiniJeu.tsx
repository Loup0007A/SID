"use client";

import { useEffect, useRef, useState } from "react";
import { JEUX } from "./jeux";
import { hasard, lirePalette, type CreerJeu, type Jeu } from "./jeux/moteur";
import { useSourdine } from "@/components/musique/Musique";

/**
 * Fait tourner un mini-jeu du calendrier de l'avent sur un canevas :
 * compte à rebours, boucle d'animation, doigt / souris / clavier, puis
 * onFin(score) une fois la partie terminée.
 */
export function MiniJeu({ jeu, graine, onFin }: { jeu: string; graine: number; onFin: (score: number) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const instance = useRef<Jeu | null>(null);
  const fin = useRef(onFin);
  useEffect(() => {
    fin.current = onFin;
  }, [onFin]);
  const [decompte, setDecompte] = useState(3);
  const [score, setScore] = useState(0);
  const def = JEUX[jeu];
  // Musique du site : en retrait pendant la partie, coupée pour les jeux de notes.
  useSourdine("mini-jeu", jeu === "chorale" || jeu === "carillon" ? 0 : 0.3);
  // Le code du jeu arrive à la demande ; le compte à rebours attend qu'il soit là.
  const [charge, setCharge] = useState<{ jeu: string; creer: CreerJeu } | null>(null);
  const [echec, setEchec] = useState(false);
  const creer = charge?.jeu === jeu ? charge.creer : null;

  useEffect(() => {
    if (!def) return;
    let vivant = true;
    def
      .charger()
      .then((c) => vivant && setCharge({ jeu, creer: c }))
      .catch(() => vivant && setEchec(true));
    return () => {
      vivant = false;
    };
  }, [def, jeu]);

  useEffect(() => {
    const cv = canvas.current;
    if (!cv || !creer) return;
    const j = creer({ pal: lirePalette(cv), rng: hasard(graine) });
    instance.current = j;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = j.largeur * dpr;
    cv.height = j.hauteur * dpr;
    const g = cv.getContext("2d")!;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    j.dessiner(g);

    let depart = 3;
    setDecompte(3);
    const tic = setInterval(() => {
      depart--;
      setDecompte(depart);
      if (depart <= 0) clearInterval(tic);
    }, 700);

    let raf = 0;
    let avant = performance.now();
    let apresFin = 0;
    let envoye = false;
    let dernierScore = -1;
    const boucle = (t: number) => {
      const dt = Math.min(0.05, (t - avant) / 1000);
      avant = t;
      if (depart <= 0 && !document.hidden) {
        j.maj(dt);
        if (j.fini) apresFin += dt;
      }
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      j.dessiner(g);
      if (j.score !== dernierScore) {
        dernierScore = j.score;
        setScore(j.score);
      }
      if (j.fini && apresFin > 0.9 && !envoye) {
        envoye = true;
        fin.current(Math.max(0, Math.round(j.score)));
        return;
      }
      raf = requestAnimationFrame(boucle);
    };
    raf = requestAnimationFrame(boucle);

    const TOUCHES = new Set(["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " ", "Enter"]);
    const clavier = (e: KeyboardEvent) => {
      if (depart > 0) return;
      const cible = e.target as HTMLElement | null;
      if (cible && /^(INPUT|TEXTAREA|SELECT)$/.test(cible.tagName)) return;
      if (TOUCHES.has(e.key)) e.preventDefault();
      j.saisie({ type: e.type === "keydown" ? "keydown" : "keyup", key: e.key });
    };
    window.addEventListener("keydown", clavier);
    window.addEventListener("keyup", clavier);
    return () => {
      cancelAnimationFrame(raf);
      clearInterval(tic);
      window.removeEventListener("keydown", clavier);
      window.removeEventListener("keyup", clavier);
    };
  }, [creer, graine]);

  function pointeur(type: "down" | "move" | "up", e: React.PointerEvent<HTMLCanvasElement>) {
    const j = instance.current;
    const cv = canvas.current;
    if (!j || !cv || decompte > 0) return;
    if (type === "down") cv.setPointerCapture?.(e.pointerId);
    const r = cv.getBoundingClientRect();
    j.saisie({
      type,
      x: ((e.clientX - r.left) * j.largeur) / r.width,
      y: ((e.clientY - r.top) * j.hauteur) / r.height,
      id: e.pointerId,
      appui: e.pointerType !== "mouse" || e.buttons > 0 || type === "down",
    });
  }

  if (!def || echec) return <p className="font-body text-sm text-paper/80">{echec ? "Le jeu n'a pas pu être chargé : vérifie ta connexion et recharge la page." : "Ce jeu n'existe pas encore sur ton site : recharge la page."}</p>;
  return (
    <div className="space-y-2">
      <div className="minijeu-cadre relative mx-auto w-full">
        <canvas
          ref={canvas}
          aria-label={`Mini-jeu, score ${score}`}
          className={`${creer ? "block" : "hidden"} h-auto w-full touch-none select-none rounded-[18px] [-webkit-tap-highlight-color:transparent] [-webkit-touch-callout:none]`}
          onPointerDown={(e) => pointeur("down", e)}
          onPointerMove={(e) => pointeur("move", e)}
          onPointerUp={(e) => pointeur("up", e)}
          onPointerCancel={(e) => pointeur("up", e)}
          onContextMenu={(e) => e.preventDefault()}
        />
        {!creer && <div className="aspect-[2/3] w-full animate-pulse rounded-[18px] bg-encre/40" role="status" aria-label="Chargement du jeu" />}
        {creer && decompte > 0 && (
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-3">
            <span className="font-display text-7xl text-creme [text-shadow:4px_4px_0_rgb(var(--encre))]">{decompte}</span>
            <span className="minijeu-tourner rounded-full bg-encre/85 px-3 py-1 text-center font-body text-xs text-creme">Plus grand avec le téléphone en hauteur</span>
          </div>
        )}
      </div>
      <p className="minijeu-aide text-center font-body text-xs text-paper/80">{def.commandes}</p>
    </div>
  );
}
