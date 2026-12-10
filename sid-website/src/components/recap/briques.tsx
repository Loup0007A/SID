"use client";

import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { MOIS_COURTS, nb, type Profil } from "@/types/recap";

/** Récap de l'année : les briques graphiques des planches. */

/** Animations réduites : la classe « calme » suit le réglage du membre (ou celui de l'appareil). */
export const calme = () => typeof document !== "undefined" && document.documentElement.classList.contains("calme");

const retard = (s: number) => ({ "--retard": `${s}s` }) as CSSProperties;

/** Texte caviardé : la barre se retire pour le révéler. */
export function Caviar({ children, apres = 0.45 }: { children: ReactNode; apres?: number }) {
  return (
    <span className="recap-caviar" style={retard(apres)}>
      {children}
    </span>
  );
}

/** Apparition en fondu, décalée. */
export function Fondu({ children, apres = 0.9, className = "", as: Tag = "div" }: { children: ReactNode; apres?: number; className?: string; as?: "div" | "p" | "span" }) {
  return (
    <Tag className={`recap-fondu ${className}`} style={retard(apres)}>
      {children}
    </Tag>
  );
}

/** Nombre qui défile jusqu'à sa valeur. */
export function Compteur({ valeur, apres = 0.5, duree = 1.2, format = nb }: { valeur: number; apres?: number; duree?: number; format?: (n: number) => string }) {
  const [v, setV] = useState(() => (calme() ? valeur : 0));
  useEffect(() => {
    if (calme()) {
      setV(valeur);
      return;
    }
    let raf = 0;
    const t0 = performance.now() + apres * 1000;
    const tick = (t: number) => {
      const p = Math.min(1, Math.max(0, (t - t0) / (duree * 1000)));
      setV(p >= 1 ? valeur : valeur * (1 - Math.pow(2, -10 * p)));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [valeur, apres, duree]);
  return <span className="tabular-nums">{format(v)}</span>;
}

/** Tampon encreur qui s'abat sur la planche. */
export function Tampon({ children, apres = 1.2, rot = -8, taille = "7cqw", couleur }: { children: ReactNode; apres?: number; rot?: number; taille?: string; couleur?: string }) {
  return (
    <span
      className="recap-tampon"
      style={{ "--retard": `${apres}s`, "--rot": `${rot}deg`, fontSize: taille, ...(couleur ? { "--encre-tampon": couleur } : {}) } as CSSProperties}
    >
      {children}
    </span>
  );
}

/** Filtre d'encre baveuse pour les tampons (une fois par page). */
export function FiltreEncre() {
  return (
    <svg width="0" height="0" aria-hidden="true" style={{ position: "absolute" }}>
      <filter id="recap-encre">
        <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="7" result="bruit" />
        <feDisplacementMap in="SourceGraphic" in2="bruit" scale="2.6" />
      </filter>
    </svg>
  );
}

/** Écran radar : le temps passé, heure par heure. */
export function Radar({ minutes }: { minutes: number[] }) {
  const max = Math.max(1, ...minutes);
  const pic = minutes.indexOf(Math.max(...minutes));
  const rad = (h: number) => ((h * 15 - 90) * Math.PI) / 180;
  return (
    <svg viewBox="0 0 200 200" className="recap-radar h-auto w-full" role="img" aria-label={`Ton heure : ${pic} h`}>
      <defs>
        <radialGradient id="radar-fond">
          <stop offset="0" stopColor="var(--accent)" stopOpacity=".16" />
          <stop offset="1" stopColor="var(--accent)" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="radar-balai" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="var(--accent)" stopOpacity="0" />
          <stop offset="1" stopColor="var(--accent)" stopOpacity=".45" />
        </linearGradient>
      </defs>
      <circle cx="100" cy="100" r="94" fill="url(#radar-fond)" />
      {[30, 55, 80].map((r) => (
        <circle key={r} cx="100" cy="100" r={r} fill="none" stroke="currentColor" strokeOpacity=".22" strokeWidth=".8" />
      ))}
      <line x1="100" y1="6" x2="100" y2="194" stroke="currentColor" strokeOpacity=".14" strokeWidth=".8" />
      <line x1="6" y1="100" x2="194" y2="100" stroke="currentColor" strokeOpacity=".14" strokeWidth=".8" />
      {minutes.map((m, h) => {
        const l = 4 + (m / max) * 62;
        const a = rad(h);
        const x1 = 100 + Math.cos(a) * 24;
        const y1 = 100 + Math.sin(a) * 24;
        const x2 = 100 + Math.cos(a) * (24 + l);
        const y2 = 100 + Math.sin(a) * (24 + l);
        return (
          <line
            key={h}
            className="secteur"
            style={{ "--i": h } as CSSProperties}
            x1={x1}
            y1={y1}
            x2={x2}
            y2={y2}
            stroke={h === pic ? "var(--accent)" : "currentColor"}
            strokeOpacity={h === pic ? 1 : 0.55}
            strokeWidth={h === pic ? 6.5 : 4.5}
            strokeLinecap="round"
          />
        );
      })}
      <g className="balai">
        <path d="M100 100 L100 6 A94 94 0 0 1 166.5 33.5 Z" fill="url(#radar-balai)" />
        <line x1="100" y1="100" x2="100" y2="6" stroke="var(--accent)" strokeWidth="1.2" />
      </g>
      {[0, 6, 12, 18].map((h) => {
        const a = rad(h);
        return (
          <text
            key={h}
            x={100 + Math.cos(a) * 104 * 0.89}
            y={100 + Math.sin(a) * 104 * 0.89 + 3}
            textAnchor="middle"
            fontSize="8"
            fill="currentColor"
            opacity=".7"
            style={{ fontFamily: "var(--mono-r)" }}
          >
            {h} h
          </text>
        );
      })}
      <circle cx="100" cy="100" r="3" fill="var(--accent)" />
    </svg>
  );
}

/** Douze barres, une par mois (négatives vers le bas). */
export function Barres({ valeurs, couleur = "currentColor", negatif = "var(--accent)", hauteur = 90, apres = 0.6 }: { valeurs: number[]; couleur?: string; negatif?: string; hauteur?: number; apres?: number }) {
  const max = Math.max(1, ...valeurs.map((v) => Math.abs(v)));
  const aNeg = valeurs.some((v) => v < 0);
  const base = aNeg ? hauteur * 0.62 : hauteur;
  const echelle = aNeg ? hauteur * 0.6 : hauteur - 4;
  return (
    <svg viewBox={`0 0 240 ${hauteur + 14}`} className="recap-barres h-auto w-full" aria-hidden="true" style={{ "--retard": `${apres}s` } as CSSProperties}>
      {aNeg && <line x1="0" x2="240" y1={base} y2={base} stroke="currentColor" strokeOpacity=".3" strokeWidth=".8" />}
      {valeurs.map((v, i) => {
        const h = Math.max(1.5, (Math.abs(v) / max) * echelle);
        return (
          <rect
            key={i}
            className={v < 0 ? "b neg" : "b"}
            style={{ "--i": i } as CSSProperties}
            x={i * 20 + 3}
            y={v < 0 ? base : base - h}
            width="14"
            height={h}
            rx="2"
            fill={v < 0 ? negatif : couleur}
          />
        );
      })}
      {MOIS_COURTS.map((m, i) => (
        <text key={i} x={i * 20 + 10} y={hauteur + 12} textAnchor="middle" fontSize="8" fill="currentColor" opacity=".7" style={{ fontFamily: "var(--mono-r)" }}>
          {m}
        </text>
      ))}
    </svg>
  );
}

/** Bande de téléscripteur : la part de chaque genre. */
export function Bande({ parts }: { parts: { nom: string; n: number; couleur: string }[] }) {
  const total = Math.max(1, parts.reduce((s, p) => s + p.n, 0));
  const vus = parts.filter((p) => p.n > 0);
  return (
    <div className="space-y-[3cqw]">
      <div className="recap-bande" role="img" aria-label={vus.map((p) => `${p.nom} ${Math.round((p.n / total) * 100)} %`).join(", ")}>
        {vus.map((p, i) => (
          <span key={p.nom} style={{ width: `${(p.n / total) * 100}%`, background: p.couleur, "--i": i } as CSSProperties} />
        ))}
      </div>
      <ul className="grid grid-cols-2 gap-x-[4cqw] gap-y-[1.6cqw]">
        {vus.map((p, i) => (
          <li key={p.nom} className="recap-fondu flex items-center gap-[2cqw]" style={retard(1 + i * 0.12)}>
            <i className="inline-block h-[3cqw] w-[3cqw] shrink-0 rounded-sm" style={{ background: p.couleur, boxShadow: "0 0 0 .4cqw currentColor" }} />
            <span className="recap-petit !opacity-100">
              {p.nom} <b className="tabular-nums">{Math.round((p.n / total) * 100)}&#8239;%</b>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Graine stable tirée d'un texte. */
function hasard(texte: string) {
  let h = 2166136261;
  for (const c of texte) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

/** Carte d'état-major : une épingle par lieu, reliées par l'itinéraire. */
export function Epingles({ n, graine }: { n: number; graine: string }) {
  const r = hasard(graine);
  const pts = Array.from({ length: Math.min(n, 18) }, () => ({ x: 8 + r() * 84, y: 10 + r() * 80 }));
  pts.sort((a, b) => a.x - b.x);
  return (
    <div className="trame-grille relative aspect-[4/3] w-full overflow-hidden rounded-[2.5cqw]" style={{ boxShadow: "inset 0 0 0 .6cqw currentColor" }}>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full" aria-hidden="true">
        <polyline
          points={pts.map((p) => `${p.x},${p.y}`).join(" ")}
          fill="none"
          stroke="currentColor"
          strokeWidth=".7"
          strokeDasharray="2 1.6"
          vectorEffect="non-scaling-stroke"
          opacity=".55"
        />
      </svg>
      {pts.map((p, i) => (
        <i key={i} className="recap-epingle" style={{ left: `${p.x}%`, top: `${p.y}%`, "--i": i } as CSSProperties} />
      ))}
      <svg viewBox="0 0 40 46" className="absolute bottom-[2.4cqw] right-[2.4cqw] h-[12cqw] w-auto opacity-75" aria-hidden="true">
        <text x="20" y="8" textAnchor="middle" fontSize="8" fontWeight="700" fill="currentColor" style={{ fontFamily: "var(--mono-r)" }}>
          N
        </text>
        <path d="M20 11l4.2 13.8L20 42l-4.2-17.2z" fill="currentColor" />
        <path d="M20 11l4.2 13.8H15.8z" fill="var(--accent)" />
        <path d="M6 26.5h28" stroke="currentColor" strokeWidth="1.4" />
      </svg>
    </div>
  );
}

/** Emblème du profil d'agent. */
export function Embleme({ cle }: { cle: Profil }) {
  const trait = { fill: "none", stroke: "currentColor", strokeWidth: 7, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  const formes: Record<Profil, ReactNode> = {
    missions: (
      <>
        <circle cx="100" cy="100" r="58" {...trait} />
        <circle cx="100" cy="100" r="26" {...trait} />
        <path d="M100 22v38M100 140v38M22 100h38M140 100h38" {...trait} />
        <circle cx="100" cy="100" r="6" fill="currentColor" />
      </>
    ),
    terrain: (
      <>
        <circle cx="100" cy="100" r="66" {...trait} />
        <path d="M100 38 L116 100 L100 162 L84 100 Z" fill="currentColor" />
        <path d="M38 100 L100 88 L162 100 L100 112 Z" {...trait} strokeWidth={5} />
      </>
    ),
    jeux: (
      <>
        <rect x="42" y="42" width="116" height="116" rx="22" {...trait} transform="rotate(-10 100 100)" />
        {[
          [72, 72],
          [128, 72],
          [100, 100],
          [72, 128],
          [128, 128],
        ].map(([x, y]) => (
          <circle key={`${x}-${y}`} cx={x} cy={y} r="9" fill="currentColor" transform="rotate(-10 100 100)" />
        ))}
      </>
    ),
    recrutement: (
      <>
        <rect x="46" y="40" width="80" height="112" rx="10" {...trait} transform="rotate(-14 86 96)" />
        <rect x="74" y="48" width="80" height="112" rx="10" {...trait} fill="var(--fond)" transform="rotate(8 114 104)" />
        <path d="M114 86l7 14 15 2-11 10 3 15-14-7-14 7 3-15-11-10 15-2z" fill="currentColor" transform="rotate(8 114 104)" />
      </>
    ),
    economie: (
      <>
        {[0, 1, 2, 3].map((i) => (
          <ellipse key={i} cx="100" cy={142 - i * 22} rx="52" ry="16" {...trait} fill="var(--fond)" />
        ))}
        <path d="M92 66h16" {...trait} />
      </>
    ),
    messages: (
      <>
        <circle cx="100" cy="128" r="12" fill="currentColor" />
        <path d="M70 98a42 42 0 0 1 60 0M48 76a74 74 0 0 1 104 0M26 54a106 106 0 0 1 148 0" {...trait} />
      </>
    ),
    dormant: (
      <>
        <path d="M128 40a64 64 0 1 0 34 104 54 54 0 0 1-34-104z" {...trait} />
        <path d="M150 58h16l-16 18h16M168 30h10l-10 11h10" {...trait} strokeWidth={5} />
      </>
    ),
  };
  return (
    <svg viewBox="0 0 200 200" className="h-full w-full" aria-hidden="true">
      {formes[cle]}
    </svg>
  );
}
