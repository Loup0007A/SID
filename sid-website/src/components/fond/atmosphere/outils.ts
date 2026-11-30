/**
 * Outils de dessin des atmosphères d'événement (Lot 105) : ciel, reliefs,
 * silhouettes, brume, grain, et sprites de particules pré-rendus.
 * Tout est procédural (hasard à graine) : aucune image à télécharger.
 */

export type G = CanvasRenderingContext2D;
export type Rng = () => number;

export function hasard(graine: number): Rng {
  let a = graine >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const entre = (r: Rng, a: number, b: number) => a + r() * (b - a);
export const choisir = <T>(r: Rng, l: readonly T[]) => l[Math.floor(r() * l.length)];

/** "#rrggbb" ou [r,g,b] → "rgba(r,g,b,a)". */
export function rgba(c: string | readonly number[], a = 1) {
  const [r, g, b] = typeof c === "string" ? [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)) : c;
  return `rgba(${r},${g},${b},${a})`;
}

/** Mélange deux couleurs "#rrggbb" (t = 0 → a, 1 → b). */
export function mix(a: string, b: string, t: number) {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  return "#" + pa.map((v, i) => Math.round(v + (pb[i] - v) * t).toString(16).padStart(2, "0")).join("");
}

/** Dégradé vertical sur toute la surface. */
export function ciel(g: G, w: number, h: number, arrets: [number, string][]) {
  const d = g.createLinearGradient(0, 0, 0, h);
  for (const [o, c] of arrets) d.addColorStop(o, c);
  g.fillStyle = d;
  g.fillRect(0, 0, w, h);
}

/** Halo lumineux (soleil, lune, réverbère, projecteur au sol…). */
export function halo(g: G, x: number, y: number, r: number, couleur: string, a = 1) {
  const d = g.createRadialGradient(x, y, 0, x, y, r);
  d.addColorStop(0, rgba(couleur, a));
  d.addColorStop(0.35, rgba(couleur, a * 0.35));
  d.addColorStop(1, rgba(couleur, 0));
  g.fillStyle = d;
  g.fillRect(x - r, y - r, r * 2, r * 2);
}

/** Étoiles : petites, scintillement figé, plus denses en haut. */
export function etoiles(g: G, w: number, h: number, n: number, r: Rng, couleur = "#ffffff") {
  for (let i = 0; i < n; i++) {
    const y = Math.pow(r(), 1.8) * h;
    const x = r() * w;
    const t = r();
    g.fillStyle = rgba(couleur, 0.25 + t * 0.65);
    const s = t > 0.97 ? 1.8 : t > 0.8 ? 1.2 : 0.7;
    g.fillRect(x, y, s, s);
    if (t > 0.985) halo(g, x, y, 7, couleur, 0.35);
  }
}

/** Ligne de crête fractale (montagnes) : renvoie les points, de gauche à droite. */
export function crete(w: number, base: number, amp: number, rugosite: number, r: Rng, pas = 8) {
  const n = Math.ceil(w / pas) + 2;
  let size = 1;
  while (size < n) size *= 2;
  const ys = new Array(size + 1).fill(0);
  ys[0] = entre(r, -0.5, 0.5);
  ys[size] = entre(r, -0.5, 0.5);
  for (let step = size; step > 1; step /= 2) {
    const ampl = Math.pow(rugosite, Math.log2(size / step));
    for (let i = step / 2; i < size; i += step) ys[i] = (ys[i - step / 2] + ys[i + step / 2]) / 2 + entre(r, -1, 1) * ampl;
  }
  const pts: [number, number][] = [];
  for (let i = 0; i < n; i++) pts.push([i * pas - pas, base - ys[i] * amp]);
  return pts;
}

/** Remplit sous une ligne de points jusqu'au bas, avec un dégradé vertical. */
export function relief(g: G, pts: [number, number][], h: number, haut: string, bas: string, lisse = true) {
  const yMin = Math.min(...pts.map((p) => p[1]));
  const d = g.createLinearGradient(0, yMin, 0, h);
  d.addColorStop(0, haut);
  d.addColorStop(1, bas);
  g.fillStyle = d;
  g.beginPath();
  g.moveTo(pts[0][0], h);
  g.lineTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    if (lisse && i < pts.length - 1) {
      const mx = (pts[i][0] + pts[i + 1][0]) / 2;
      const my = (pts[i][1] + pts[i + 1][1]) / 2;
      g.quadraticCurveTo(pts[i][0], pts[i][1], mx, my);
    } else g.lineTo(pts[i][0], pts[i][1]);
  }
  g.lineTo(pts[pts.length - 1][0], h);
  g.closePath();
  g.fill();
}

/** Collines douces (somme de sinus). */
export function collines(w: number, base: number, amp: number, r: Rng, pas = 12) {
  const k = [entre(r, 0.002, 0.004), entre(r, 0.006, 0.01), entre(r, 0.014, 0.02)];
  const ph = [r() * 6, r() * 6, r() * 6];
  const pts: [number, number][] = [];
  for (let x = -pas; x <= w + pas; x += pas)
    pts.push([x, base - amp * (0.6 * Math.sin(x * k[0] + ph[0]) + 0.3 * Math.sin(x * k[1] + ph[1]) + 0.1 * Math.sin(x * k[2] + ph[2]))]);
  return pts;
}

/** Hauteur d'une ligne de points à l'abscisse x. */
export function hauteurA(pts: [number, number][], x: number) {
  for (let i = 1; i < pts.length; i++)
    if (pts[i][0] >= x) {
      const [x0, y0] = pts[i - 1];
      const [x1, y1] = pts[i];
      return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0 || 1);
    }
  return pts[pts.length - 1][1];
}

/** Sapin en silhouette, étages dentelés. */
export function sapin(g: G, x: number, y: number, h: number, couleur: string, r: Rng, neige?: string) {
  const l = h * entre(r, 0.36, 0.46);
  const etages = 5 + Math.floor(h / 40);
  g.fillStyle = couleur;
  g.fillRect(x - h * 0.025, y - h * 0.12, h * 0.05, h * 0.14);
  for (let e = 0; e < etages; e++) {
    const t0 = e / etages;
    const yb = y - h * 0.1 - t0 * h * 0.82;
    const lb = l * (1 - t0 * 0.85);
    const ht = (h * 0.95) / etages + h * 0.06;
    g.beginPath();
    g.moveTo(x - lb, yb);
    const dents = 4;
    for (let k = 1; k <= dents; k++) g.lineTo(x - lb + (lb * 2 * k) / dents - (lb / dents) * 0.5, yb - entre(r, 0, ht * 0.18));
    g.lineTo(x + lb, yb);
    g.lineTo(x, yb - ht);
    g.closePath();
    g.fill();
    if (neige) {
      g.fillStyle = neige;
      g.beginPath();
      g.moveTo(x - lb * 0.75, yb - ht * 0.2);
      g.quadraticCurveTo(x - lb * 0.3, yb - ht * 0.32, x, yb - ht * 0.62);
      g.quadraticCurveTo(x + lb * 0.15, yb - ht * 0.3, x + lb * 0.55, yb - ht * 0.24);
      g.quadraticCurveTo(x, yb - ht * 0.14, x - lb * 0.75, yb - ht * 0.2);
      g.fill();
      g.fillStyle = couleur;
    }
  }
}

/** Arbre feuillu ou nu en silhouette (branches récursives). */
export function arbre(g: G, x: number, y: number, h: number, couleur: string, r: Rng, nu = false) {
  g.strokeStyle = couleur;
  g.fillStyle = couleur;
  g.lineCap = "round";
  const branche = (x0: number, y0: number, a: number, l: number, ep: number, n: number) => {
    const x1 = x0 + Math.cos(a) * l;
    const y1 = y0 + Math.sin(a) * l;
    g.lineWidth = ep;
    g.beginPath();
    g.moveTo(x0, y0);
    g.quadraticCurveTo(x0 + Math.cos(a + 0.3) * l * 0.5, y0 + Math.sin(a + 0.3) * l * 0.5, x1, y1);
    g.stroke();
    if (n <= 0) {
      if (!nu) {
        g.beginPath();
        g.arc(x1, y1, l * entre(r, 0.9, 1.5), 0, Math.PI * 2);
        g.fill();
      }
      return;
    }
    const k = 2 + (r() < 0.4 ? 1 : 0);
    for (let i = 0; i < k; i++) branche(x1, y1, a + entre(r, -0.75, 0.75), l * entre(r, 0.62, 0.8), ep * 0.66, n - 1);
  };
  branche(x, y, -Math.PI / 2 + entre(r, -0.08, 0.08), h * 0.32, Math.max(1.5, h * 0.05), nu ? 6 : 4);
  g.lineCap = "butt";
}

/** Bande de brume horizontale. */
export function brume(g: G, w: number, y: number, ep: number, couleur: string, a: number) {
  const d = g.createLinearGradient(0, y - ep, 0, y + ep);
  d.addColorStop(0, rgba(couleur, 0));
  d.addColorStop(0.5, rgba(couleur, a));
  d.addColorStop(1, rgba(couleur, 0));
  g.fillStyle = d;
  g.fillRect(0, y - ep, w, ep * 2);
}

/** Vignette : assombrit les bords (profondeur, lisibilité du centre). */
export function vignette(g: G, w: number, h: number, couleur: string, a: number) {
  const d = g.createRadialGradient(w / 2, h * 0.45, Math.min(w, h) * 0.35, w / 2, h * 0.45, Math.max(w, h) * 0.85);
  d.addColorStop(0, rgba(couleur, 0));
  d.addColorStop(1, rgba(couleur, a));
  g.fillStyle = d;
  g.fillRect(0, 0, w, h);
}

/** Grain fin (aspect pellicule, casse les aplats et les bandes de dégradé). */
let motifGrain: HTMLCanvasElement | null = null;
export function grain(g: G, w: number, h: number, a = 0.05) {
  if (!motifGrain) {
    motifGrain = document.createElement("canvas");
    motifGrain.width = motifGrain.height = 128;
    const c = motifGrain.getContext("2d")!;
    const img = c.createImageData(128, 128);
    const r = hasard(7);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = Math.floor(r() * 255);
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
    c.putImageData(img, 0, 0);
  }
  g.save();
  g.globalAlpha = a;
  g.globalCompositeOperation = "overlay";
  g.fillStyle = g.createPattern(motifGrain, "repeat")!;
  g.fillRect(0, 0, w, h);
  g.restore();
}

/* ------------------------------------------------------------------
   Sprites de particules : dessinés une fois, nets ou flous (bokeh).
   ------------------------------------------------------------------ */

export type Sprite = { c: HTMLCanvasElement; t: number };

/** Pré-rend une forme nette dessinée dans un carré de `taille` px (centre 0,0). */
export function sprite(taille: number, dessin: (g: G, s: number) => void): Sprite {
  const t = Math.ceil(taille + 4);
  const c = document.createElement("canvas");
  c.width = c.height = t;
  const g = c.getContext("2d")!;
  g.translate(t / 2, t / 2);
  dessin(g, taille);
  return { c, t };
}

/**
 * Version floue (bokeh) d'une forme, d'une seule couleur : la forme est
 * dessinée hors du cadre et seule son ombre floue, déportée, est gardée
 * (marche dans tous les navigateurs, contrairement à ctx.filter).
 */
export function spriteFlou(taille: number, dessin: (g: G, s: number) => void, flou: number, couleur: string): Sprite {
  const marge = Math.ceil(flou * 2.5);
  const t = Math.ceil(taille + 4 + marge * 2);
  const c = document.createElement("canvas");
  c.width = c.height = t;
  const g = c.getContext("2d")!;
  g.shadowColor = couleur;
  g.shadowBlur = flou;
  g.shadowOffsetX = t * 3;
  g.translate(t / 2 - t * 3, t / 2);
  g.fillStyle = couleur;
  dessin(g, taille);
  return { c, t };
}

/** Point lumineux doux (neige proche, braise, poussière dans la lumière). */
export function point(couleur: string, rayon: number, durete = 0.35): Sprite {
  const t = Math.ceil(rayon * 2 + 2);
  const c = document.createElement("canvas");
  c.width = c.height = t;
  const g = c.getContext("2d")!;
  const d = g.createRadialGradient(t / 2, t / 2, 0, t / 2, t / 2, rayon);
  d.addColorStop(0, rgba(couleur, 1));
  d.addColorStop(durete, rgba(couleur, 0.85));
  d.addColorStop(1, rgba(couleur, 0));
  g.fillStyle = d;
  g.fillRect(0, 0, t, t);
  return { c, t };
}

/** Dessine un sprite centré en (x, y), à l'échelle s, tourné de a, aplati en y (retournement 3D). */
export function poser(g: G, sp: Sprite, x: number, y: number, s: number, a = 0, flip = 1, alpha = 1) {
  g.globalAlpha = alpha;
  if (a === 0 && flip === 1) {
    const d = sp.t * s;
    g.drawImage(sp.c, x - d / 2, y - d / 2, d, d);
  } else {
    g.save();
    g.translate(x, y);
    g.rotate(a);
    g.scale(s, s * flip);
    g.drawImage(sp.c, -sp.t / 2, -sp.t / 2);
    g.restore();
  }
  g.globalAlpha = 1;
}

/* Formes vectorielles réutilisées par plusieurs scènes ------------------ */

export function formeCoeur(g: G, s: number) {
  const r = s / 2;
  g.beginPath();
  g.moveTo(0, r * 0.8);
  g.bezierCurveTo(-r * 1.3, -r * 0.05, -r * 0.55, -r * 1.05, 0, -r * 0.4);
  g.bezierCurveTo(r * 0.55, -r * 1.05, r * 1.3, -r * 0.05, 0, r * 0.8);
  g.fill();
}

export function formePetale(g: G, s: number) {
  const r = s / 2;
  g.beginPath();
  g.moveTo(0, -r);
  g.bezierCurveTo(r * 0.9, -r * 0.6, r * 0.7, r * 0.7, 0, r);
  g.bezierCurveTo(-r * 0.7, r * 0.7, -r * 0.9, -r * 0.6, 0, -r);
  g.fill();
}

export function formeFeuille(g: G, s: number) {
  const r = s / 2;
  g.beginPath();
  g.moveTo(0, -r);
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    const a = -Math.PI / 2 + t * Math.PI;
    const rr = r * (0.55 + 0.15 * Math.sin(t * Math.PI * 5));
    g.lineTo(Math.cos(a) * rr, -r + t * 2 * r);
  }
  for (let i = 10; i >= 0; i--) {
    const t = i / 10;
    const rr = r * (0.55 + 0.15 * Math.sin(t * Math.PI * 5 + 1));
    g.lineTo(-Math.cos(-Math.PI / 2 + t * Math.PI) * rr, -r + t * 2 * r);
  }
  g.fill();
  g.strokeStyle = "rgba(0,0,0,0.25)";
  g.lineWidth = Math.max(0.6, s * 0.04);
  g.beginPath();
  g.moveTo(0, -r * 0.9);
  g.lineTo(0, r * 1.05);
  g.stroke();
}

export function formeFlocon(g: G, s: number) {
  const r = s / 2;
  g.strokeStyle = g.fillStyle as string;
  g.lineCap = "round";
  g.lineWidth = Math.max(0.8, s * 0.07);
  for (let i = 0; i < 6; i++) {
    g.save();
    g.rotate((i * Math.PI) / 3);
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(0, -r);
    g.moveTo(0, -r * 0.5);
    g.lineTo(r * 0.22, -r * 0.7);
    g.moveTo(0, -r * 0.5);
    g.lineTo(-r * 0.22, -r * 0.7);
    g.stroke();
    g.restore();
  }
}

/** Sommets nets (pics) + détail fractal : renvoie la ligne de crête et les pics. */
export function montagnes(w: number, base: number, amp: number, r: Rng, n = 5) {
  const pics = Array.from({ length: n }, (_, i) => ({
    x: ((i + entre(r, 0.15, 0.85)) / n) * w,
    H: amp * entre(r, 0.55, 1),
    W: (w / n) * entre(r, 0.7, 1.3),
  }));
  const detail = crete(w, 0, amp * 0.08, 0.6, r, 4);
  const pts: [number, number][] = detail.map(([x, d]) => {
    let haut = 0;
    for (const p of pics) haut = Math.max(haut, p.H * Math.pow(Math.max(0, 1 - Math.abs(x - p.x) / p.W), 1.25));
    return [x, base - haut + d * (0.3 + haut / amp)];
  });
  return { pts, pics: pics.map((p) => ({ ...p, y: base - p.H })) };
}

/**
 * Ombre des montagnes : la face de chaque pic opposée à la lumière est
 * assombrie (du sommet jusqu'au pied), et de fins couloirs de neige
 * éclairés descendent des crêtes.
 */
export function facettes(
  g: G,
  m: { pts: [number, number][]; pics: { x: number; y: number; W: number }[] },
  base: number,
  ombre: string,
  lumiere: string,
  soleilADroite: boolean,
  r: Rng,
) {
  const sens = soleilADroite ? -1 : 1;
  for (const p of m.pics) {
    // Arête : du sommet vers le pied, légèrement déviée
    const piedX = p.x + sens * p.W * entre(r, 0.12, 0.3);
    const fin = p.x + sens * p.W * 0.95;
    g.fillStyle = ombre;
    g.beginPath();
    g.moveTo(p.x, p.y);
    const pas = 6;
    for (let x = p.x; sens > 0 ? x <= fin : x >= fin; x += sens * pas) g.lineTo(x, hauteurA(m.pts, x));
    g.lineTo(fin, base);
    // Arête sinueuse qui remonte au sommet
    for (let k = 10; k >= 0; k--) {
      const f = k / 10;
      g.lineTo(p.x + (piedX - p.x) * f + Math.sin(f * 9 + p.x) * 6, p.y + (base - p.y) * f);
    }
    g.closePath();
    g.fill();
    g.strokeStyle = lumiere;
    g.lineWidth = 1.1;
    for (let c = 0; c < 3; c++) {
      g.beginPath();
      let x = p.x - sens * entre(r, 4, p.W * 0.25);
      let y = hauteurA(m.pts, x) + 3;
      g.moveTo(x, y);
      const l = (base - y) * entre(r, 0.25, 0.6);
      for (let d = 0; d < l; d += 5) {
        x += entre(r, -2, 2) - sens * 0.5;
        y += 5;
        g.lineTo(x, y);
      }
      g.stroke();
    }
  }
}

/** Tache de brume douce (pas de bords nets). */
export function nappe(g: G, x: number, y: number, rx: number, ry: number, couleur: string, a: number) {
  g.save();
  g.translate(x, y);
  g.scale(1, ry / rx);
  const d = g.createRadialGradient(0, 0, 0, 0, 0, rx);
  d.addColorStop(0, rgba(couleur, a));
  d.addColorStop(0.5, rgba(couleur, a * 0.6));
  d.addColorStop(1, rgba(couleur, 0));
  g.fillStyle = d;
  g.fillRect(-rx, -rx, rx * 2, rx * 2);
  g.restore();
}

/**
 * Lisibilité : le texte crème du site peut se poser n'importe où sur le
 * fond. On compresse donc en douceur la luminance des zones claires (neige,
 * nuages, lune) au-dessus d'un seuil, teinte gardée : contraste d'au moins
 * ~3,5:1 avec le crème partout (Lot 95 visait 4,6:1 pour les aplats).
 */
let lutLin: Float32Array | null = null;
let lutSrgb: Uint8ClampedArray | null = null;
export function plafonner(g: G, lmax = 0.23, genou = 0.12) {
  const c = g.canvas;
  if (!lutLin) {
    lutLin = new Float32Array(256);
    for (let i = 0; i < 256; i++) {
      const v = i / 255;
      lutLin[i] = v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    }
    lutSrgb = new Uint8ClampedArray(4097);
    for (let i = 0; i <= 4096; i++) {
      const v = i / 4096;
      lutSrgb[i] = Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055));
    }
  }
  const L = lutLin;
  const S = lutSrgb!;
  const img = g.getImageData(0, 0, c.width, c.height);
  const d = img.data;
  const plage = lmax - genou;
  for (let i = 0; i < d.length; i += 4) {
    const r = L[d[i]];
    const gg = L[d[i + 1]];
    const b = L[d[i + 2]];
    const y = 0.2126 * r + 0.7152 * gg + 0.0722 * b;
    if (y <= genou) continue;
    const y2 = genou + plage * (1 - Math.exp(-(y - genou) / plage));
    const k = y2 / y;
    d[i] = S[Math.min(4096, Math.round(r * k * 4096))];
    d[i + 1] = S[Math.min(4096, Math.round(gg * k * 4096))];
    d[i + 2] = S[Math.min(4096, Math.round(b * k * 4096))];
  }
  g.putImageData(img, 0, 0);
}
