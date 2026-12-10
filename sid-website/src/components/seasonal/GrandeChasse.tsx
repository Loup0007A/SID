"use client";

import "./seasonal-decor.css";
import "./holidays.css";
import "./grande-chasse.css";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "@/components/Lien";
import { createClient } from "@/lib/supabase/client";
import { useSiteDecor } from "@/components/seasonal/siteDecor";
import { Brasombre, Fang, HuntHorn, Pennant } from "@/components/seasonal/chasseArt";
import { SidIcon } from "@/components/icons/SidIcon";

/**
 * « La Grande Chasse » (Lot 46) : semaine des chasseurs autour du 11 mars.
 * Décor de crépuscule sur la vallée, campement et feu de camp, Brasombre (la
 * wyverne des cendres) perchée au loin puis qui survole la page, fanions de
 * chasse, cor au pied de page, tableau de chasse sur l'accueil.
 *
 * Ce module (et son CSS) n'est téléchargé que pendant l'événement : voir
 * Seasonal.tsx.
 */

/** Demande à Brasombre de repasser (le cor du pied de page, parfois). */
export const GC_CALL_EVENT = "sid:gc-call";
/** Émis par la chasse quand elle est réussie (le tableau se met à jour). */
export const GC_HUNT_DONE_EVENT = "sid:hunt-done";

function useOn() {
  return !!useSiteDecor()?.grande_chasse;
}

/** La nuit à Paris (21 h – 6 h) : le campement passe au clair de lune. */
function parisNight() {
  try {
    const h = Number(new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", hour: "numeric", hourCycle: "h23" }).format(new Date()));
    return h >= 21 || h < 6;
  } catch {
    return false;
  }
}
function useNight(on: boolean) {
  const [night, setNight] = useState(false);
  useEffect(() => {
    if (!on) return setNight(false);
    setNight(parisNight());
    const t = setInterval(() => setNight(parisNight()), 5 * 60_000);
    return () => clearInterval(t);
  }, [on]);
  return night;
}

/* ---------------------------------------------------------------
   Décor de fond + survol
   --------------------------------------------------------------- */

export function ChasseDecor() {
  const on = useOn();
  const night = useNight(on);
  const [mounted, setMounted] = useState(false);
  const [fly, setFly] = useState(0);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("gc-nuit", on && night);
    return () => root.classList.remove("gc-nuit");
  }, [on, night]);

  useEffect(() => setMounted(true), []);
  useEffect(() => {
    if (!on) return;
    const root = document.documentElement;
    root.classList.add("decor-grande_chasse");
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    let t: ReturnType<typeof setTimeout> | undefined;
    if (!reduce) {
      try {
        if (!sessionStorage.getItem("sid-gc-fly")) {
          sessionStorage.setItem("sid-gc-fly", "1");
          t = setTimeout(() => setFly(Date.now()), 1600);
        }
      } catch {
        t = setTimeout(() => setFly(Date.now()), 1600);
      }
    }
    const call = () => !reduce && setFly(Date.now());
    window.addEventListener(GC_CALL_EVENT, call);
    return () => {
      clearTimeout(t);
      window.removeEventListener(GC_CALL_EVENT, call);
      root.classList.remove("decor-grande_chasse", "gc-rumble");
    };
  }, [on]);

  // Le passage : la page tremble un instant quand Brasombre passe au-dessus.
  useEffect(() => {
    if (!fly) return;
    const root = document.documentElement;
    const a = setTimeout(() => root.classList.add("gc-rumble"), 3000);
    const b = setTimeout(() => root.classList.remove("gc-rumble"), 3700);
    const c = setTimeout(() => setFly(0), 7600);
    return () => {
      clearTimeout(a);
      clearTimeout(b);
      clearTimeout(c);
      root.classList.remove("gc-rumble");
    };
  }, [fly]);

  if (!mounted || !on) return null;
  return createPortal(
    <>
      <div className="gc-front" aria-hidden>
        {fly > 0 && (
          <div key={fly}>
            <div className="gc-shadow" />
            <div className="gc-flyover">
              <Brasombre pose="fly" />
            </div>
          </div>
        )}
      </div>
    </>,
    document.body
  );
}

/* ---------------------------------------------------------------
   Guirlande de fanions sous la barre du haut
   --------------------------------------------------------------- */

export function ChasseGarland() {
  const on = useOn();
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = box.current;
    if (!on || !el) return;
    const measure = () => setWidth(Math.floor(el.clientWidth));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [on]);
  if (!on) return null;
  if (!width) return <div ref={box} className="nl-garland-box" aria-hidden />;

  const small = width < 640;
  const swag = small ? 130 : 180;
  const n = Math.ceil(width / swag);
  const sag = small ? 8 : 12;
  const per = small ? 4 : 6;
  let wire = "M0 1";
  const items: { x: number; y: number; r: number; i: number }[] = [];
  for (let i = 0; i < n; i++) {
    const x0 = i * swag;
    wire += ` Q${x0 + swag / 2} ${1 + sag * 2} ${x0 + swag} 1`;
    for (let k = 1; k <= per; k++) {
      const t = k / (per + 1);
      const slope = (4 * sag * (1 - 2 * t)) / swag;
      items.push({ x: x0 + swag * t, y: 1 + 4 * sag * t * (1 - t), r: (Math.atan(slope) * 180) / Math.PI, i: i * per + k });
    }
  }
  return (
    <div ref={box} className="nl-garland-box" aria-hidden>
      <svg className="nl-garland gc-garland" width={width} height={sag * 2 + 30} viewBox={`0 0 ${width} ${sag * 2 + 30}`}>
        <path d={wire} className="gc-rope" />
        {items.map((it) => (
          <g key={it.i} transform={`translate(${it.x.toFixed(1)} ${it.y.toFixed(1)}) rotate(${it.r.toFixed(1)})`} className="gc-g-item" style={{ animationDelay: `${((it.i * 0.37) % 2.6).toFixed(2)}s` }}>
            {it.i % 3 === 2 ? <Fang /> : <Pennant variant={Math.floor(it.i / 3)} />}
          </g>
        ))}
      </svg>
    </div>
  );
}

/* ---------------------------------------------------------------
   Phrase d'accueil
   --------------------------------------------------------------- */

const NIGHT_GREETINGS = [
  "La nuit est tombée sur le campement. Lève les yeux : ce soir, le ciel bouge.",
  "Le feu baisse, les étoiles montent. Il paraît qu'elles tombent, certaines nuits de chasse.",
  "Nuit de veille au campement. Garde un œil sur le ciel, chasseur.",
];

const GREETINGS = [
  "La Grande Chasse est ouverte ! Des traces fraîches griffent les pages du S.I.D.…",
  "Brasombre rôde autour des archives. Affûtez vos lames, chasseurs.",
  "Semaine de la Grande Chasse : suivez les pistes, et bonne traque !",
  "Le feu de camp est allumé. Ce soir, on chasse la wyverne des cendres.",
];

function parisDay() {
  const p = new Date(new Date().toLocaleString("en-US", { timeZone: "Europe/Paris" }));
  return { month: p.getMonth() + 1, day: p.getDate() };
}

export function ChasseGreeting() {
  const on = useOn();
  const [text, setText] = useState<string | null>(null);
  useEffect(() => {
    if (!on) return setText(null);
    const { month, day } = parisDay();
    const pool = parisNight() ? NIGHT_GREETINGS : GREETINGS;
    setText(month === 3 && day === 11 && !parisNight() ? "Grand jour de chasse : le cor sonne pour l'anniversaire de la Grande Chasse !" : pool[Math.floor(Math.random() * pool.length)]);
  }, [on]);
  if (!on || !text) return null;
  return <p className="gc-greeting mt-1 font-body text-sm italic">{text}</p>;
}

/* ---------------------------------------------------------------
   Cor de chasse du pied de page
   --------------------------------------------------------------- */

const HORN_LINES = [
  "Le cor résonne dans la vallée… quelque chose lui répond.",
  "Trois sonneries courtes : la chasse est ouverte !",
  "Au loin, Brasombre relève la tête.",
  "Les braises du camp crépitent. Bonne chasse !",
  "Un chasseur ne rentre jamais bredouille. Enfin, presque jamais.",
];

export function ChasseFooter() {
  const on = useOn();
  const [msg, setMsg] = useState<string | null>(null);
  const [burst, setBurst] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  if (!on) return null;
  return (
    <span className="relative inline-flex normal-case tracking-normal">
      <button
        type="button"
        aria-label="Sonner du cor de chasse"
        onClick={() => {
          const answer = Math.random() < 0.3;
          setMsg(answer ? "Le cor résonne… et Brasombre répond ! Regarde en l'air." : HORN_LINES[Math.floor(Math.random() * HORN_LINES.length)]);
          setBurst((b) => b + 1);
          if (answer) window.dispatchEvent(new Event(GC_CALL_EVENT));
          clearTimeout(timer.current);
          timer.current = setTimeout(() => setMsg(null), 3200);
        }}
        className={`gc-horn ${burst ? "is-open" : ""}`}
      >
        <HuntHorn />
      </button>
      {burst > 0 && (
        <span key={burst} className="gc-horn-wave" aria-hidden>
          <i />
          <i />
          <i />
        </span>
      )}
      {msg && (
        <span role="status" className="hd-bubble gc-bubble">
          {msg}
        </span>
      )}
    </span>
  );
}

/* ---------------------------------------------------------------
   Tableau de chasse (accueil du Dossier Central)
   --------------------------------------------------------------- */

type Board = { today: number; week: number; hunters: number; mine: number; mine_today: boolean; top: { nickname: string; days: number; hunts: number }[] };

const TIPS = [
  "Les traces se cachent dans les recoins des pages : bords, bas de l'écran…",
  "Une piste mène à la suivante. Change de page pour la retrouver.",
  "Les points faibles brillent : vise-les vite, ils ne restent pas.",
  "Quand Brasombre recule en grondant, prépare-toi à esquiver.",
  "Une chasse par jour suffit. Reviens demain pour la suivante.",
];

function useCountdown() {
  const [label, setLabel] = useState<string | null>(null);
  useEffect(() => {
    const { month, day } = parisDay();
    if (month !== 3 || day > 15 || day < 9) return setLabel(null);
    const left = 15 - day;
    setLabel(left === 0 ? "dernier jour" : `encore ${left + 1} jours`);
  }, []);
  return label;
}

export function ChasseBoard() {
  const on = useOn();
  const [board, setBoard] = useState<Board | null>(null);
  const [tip] = useState(() => TIPS[Math.floor(Math.random() * TIPS.length)]);
  const countdown = useCountdown();

  useEffect(() => {
    if (!on) return;
    const supabase = createClient();
    let alive = true;
    const load = async () => {
      const { data, error } = await supabase.rpc("grande_chasse_board");
      if (alive && !error && data) setBoard(data as Board);
    };
    load();
    const t = setInterval(load, 60_000);
    window.addEventListener(GC_HUNT_DONE_EVENT, load);
    return () => {
      alive = false;
      clearInterval(t);
      window.removeEventListener(GC_HUNT_DONE_EVENT, load);
    };
  }, [on]);

  if (!on) return null;
  const mine = Math.min(board?.mine ?? 0, 3);
  return (
    <section className="gc-board" aria-label="Tableau de chasse">
      <header className="gc-board-head">
        <span className="gc-board-title"><SidIcon name="bow" /> Tableau de chasse</span>
        <span className="gc-board-sub">La Grande Chasse · du 9 au 15 mars{countdown ? ` · ${countdown}` : ""}</span>
      </header>
      <div className="gc-board-grid">
        <div className="gc-note">
          <p className="gc-note-title">Tes trophées</p>
          <div className="gc-trophies" aria-label={`${mine} jour${mine > 1 ? "s" : ""} de chasse réussi${mine > 1 ? "s" : ""} sur 3`}>
            {[0, 1, 2].map((i) => (
              <span key={i} className={`gc-trophy ${i < mine ? "is-won" : ""}`}>
                <svg viewBox="0 0 40 40" aria-hidden>
                  <circle cx="20" cy="20" r="17" className="gc-trophy-ring" />
                  <path className="gc-trophy-mark" d="M13 11 L16 29 M20 9 L20 30 M27 11 L24 29" />
                </svg>
              </span>
            ))}
          </div>
          <p className="gc-note-text">
            {mine >= 3
              ? "Trois chasses réussies : la vallée te salue, Grand Veneur."
              : board?.mine_today
                ? "Chasse du jour réussie. Reviens demain pour la suivante."
                : "Des traces t'attendent quelque part sur le site…"}
          </p>
        </div>
        <div className="gc-note">
          <p className="gc-note-title">Au S.I.D. cette semaine</p>
          <ul className="gc-stats">
            <li>
              <strong>{board?.today ?? "…"}</strong> chasse{(board?.today ?? 0) > 1 ? "s" : ""} réussie{(board?.today ?? 0) > 1 ? "s" : ""} aujourd&apos;hui
            </li>
            <li>
              <strong>{board?.week ?? "…"}</strong> depuis l&apos;ouverture
            </li>
            <li>
              <strong>{board?.hunters ?? "…"}</strong> chasseur{(board?.hunters ?? 0) > 1 ? "s" : ""} en piste
            </li>
          </ul>
        </div>
        <div className="gc-note">
          <p className="gc-note-title">Meilleurs chasseurs</p>
          {board && board.top.length > 0 ? (
            <ol className="gc-top">
              {board.top.map((t, i) => (
                <li key={t.nickname + i}>
                  <span className="gc-rank">{i < 3 ? <SidIcon name={(["podium1", "podium2", "podium3"] as const)[i]} /> : `${i + 1}.`}</span>
                  <span className="gc-name">{t.nickname}</span>
                  <span className="gc-score">
                    {t.days} j · {t.hunts} chasse{t.hunts > 1 ? "s" : ""}
                  </span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="gc-note-text">Personne n&apos;a encore ramené de trophée. Sois le premier !</p>
          )}
        </div>
      </div>
      <footer className="gc-board-foot">
        <span><SidIcon name="bulb" /> {tip}</span>
        <Link href="/dashboard/titles" scroll={false} className="gc-board-link">
          Les titres de la saison →
        </Link>
      </footer>
    </section>
  );
}
