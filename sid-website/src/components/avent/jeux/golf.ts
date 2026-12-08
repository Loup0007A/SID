import { bandeau, boite, borne, Effets, etoile, hasard, note, pastille, pentatonique, teinte, texte, type CreerJeu, type Saisie } from "./moteur";

/**
 * Le Golf sur glace (case 22) : 9 trous sur la patinoire. Tire le doigt en
 * arrière (n'importe où sur l'écran) comme un lance-pierre, puis lâche :
 * plus tu tires, plus la balle part fort (clavier : ← → pour viser, ↑ ↓
 * pour la force, espace pour jouer).
 * Points par trou : trou en un 200, sous le par 150, par 100, +1 : 60,
 * +2 : 30, au-delà 10. Au 6e coup sans succès, la balle est ramassée (5).
 * - Congère : la balle freine fort. Sucre d'orge rond : il renvoie la balle.
 * - Trou dans la glace : un coup de pénalité, la balle revient.
 * - Trop vite au-dessus du trou, la balle ressort.
 */
const L = 360;
const H = 540;
const BR = 7;
const EP = 6;
const VMAX = 820;
const GLACE = 260;
const NEIGE = 1450;
const COUPE = 10;
const PAS = 1 / 240;
const TIRAGE = 130;
const MAX_COUPS = 6;
const BORD = { x0: 14, y0: 50, x1: 346, y1: 526 };

type Seg = [number, number, number, number];
type Rond = [number, number, number];
type Rect = [number, number, number, number];
export type Trou = {
  nom: string;
  par: number;
  depart: [number, number];
  coupe: [number, number];
  murs: Seg[];
  sapins?: Rond[];
  bumpers?: Rond[];
  neige?: Rect[];
  eau?: Rect[];
  moulin?: { x: number; y: number; l: number; v: number };
};

export const PARCOURS: Trou[] = [
  { nom: "Le sentier", par: 2, depart: [180, 470], coupe: [180, 128], murs: [], sapins: [[92, 300, 20], [268, 300, 20]] },
  { nom: "Le coude", par: 3, depart: [80, 470], coupe: [80, 130], murs: [[14, 300, 250, 300]], sapins: [[300, 420, 18]] },
  { nom: "Les bonbons", par: 2, depart: [180, 472], coupe: [180, 118], murs: [], bumpers: [[180, 292, 19], [124, 218, 16], [236, 218, 16]] },
  { nom: "La congère", par: 3, depart: [180, 482], coupe: [150, 104], murs: [], neige: [[14, 250, 332, 66]], eau: [[30, 150, 88, 52]], sapins: [[292, 150, 22]] },
  { nom: "Le slalom", par: 3, depart: [60, 482], coupe: [292, 118], murs: [[14, 384, 232, 384], [128, 232, 346, 232]] },
  { nom: "Le lac gelé", par: 3, depart: [180, 484], coupe: [180, 118], murs: [], eau: [[82, 214, 196, 116]], sapins: [[180, 176, 15]] },
  { nom: "La bande", par: 3, depart: [80, 472], coupe: [296, 148], murs: [[240, 104, 240, 204], [240, 204, 346, 204]], bumpers: [[96, 140, 16]] },
  { nom: "Le moulin", par: 3, depart: [180, 474], coupe: [180, 120], murs: [[14, 256, 112, 256], [248, 256, 346, 256]], moulin: { x: 180, y: 256, l: 64, v: 1.5 } },
  { nom: "Le grand final", par: 4, depart: [52, 490], coupe: [304, 92], murs: [[14, 404, 262, 404], [98, 286, 346, 286], [14, 172, 232, 172]], bumpers: [[300, 345, 15], [58, 230, 15]], eau: [[150, 196, 72, 40]], neige: [[260, 100, 86, 52]] },
];

export function pointsTrou(coups: number, par: number, rate: boolean) {
  if (rate) return 5;
  if (coups === 1) return 200;
  const d = coups - par;
  return d < 0 ? 150 : d === 0 ? 100 : d === 1 ? 60 : d === 2 ? 30 : 10;
}
const etiquette = (coups: number, par: number, rate: boolean) =>
  rate ? "Balle ramassée" : coups === 1 ? "Trou en un !" : coups < par ? "Sous le par !" : coups === par ? "Par" : `+${coups - par}`;

/** Physique d'une balle sur un trou (partagée avec les essais automatiques). */
export class Balle {
  x = 0;
  y = 0;
  vx = 0;
  vy = 0;
  avantX = 0;
  avantY = 0;
  t = 0;
  dedans = false;
  plouf = false;
  bumper = -1;
  mur = false;
  trou: Trou;
  constructor(trou: Trou) {
    this.trou = trou;
    this.x = trou.depart[0];
    this.y = trou.depart[1];
  }
  get vitesse() {
    return Math.hypot(this.vx, this.vy);
  }
  get arretee() {
    return this.vitesse === 0;
  }
  segments(): Seg[] {
    const b = BORD;
    const s: Seg[] = [[b.x0, b.y0, b.x1, b.y0], [b.x1, b.y0, b.x1, b.y1], [b.x1, b.y1, b.x0, b.y1], [b.x0, b.y1, b.x0, b.y0], ...this.trou.murs];
    const m = this.trou.moulin;
    if (m) {
      const a = this.t * m.v;
      s.push([m.x - Math.cos(a) * m.l, m.y - Math.sin(a) * m.l, m.x + Math.cos(a) * m.l, m.y + Math.sin(a) * m.l]);
    }
    return s;
  }
  jouer(angle: number, force: number) {
    this.avantX = this.x;
    this.avantY = this.y;
    const v = borne(force, 0, 1) * VMAX;
    this.vx = Math.cos(angle) * v;
    this.vy = Math.sin(angle) * v;
  }
  /** Un pas de simulation ; renvoie vrai si la balle est tombée dans le trou. */
  pas(h: number) {
    this.t += h;
    this.bumper = -1;
    this.mur = false;
    const v = this.vitesse;
    if (v === 0) return false;
    const freine = (this.trou.neige ?? []).some(([x, y, w, hh]) => this.x > x && this.x < x + w && this.y > y && this.y < y + hh) ? NEIGE : GLACE;
    const nv = Math.max(0, v - freine * h);
    if (nv < 6) {
      this.vx = 0;
      this.vy = 0;
    } else {
      this.vx *= nv / v;
      this.vy *= nv / v;
    }
    this.x += this.vx * h;
    this.y += this.vy * h;
    // Murs et barre du moulin
    const m = this.trou.moulin;
    const segs = this.segments();
    const iMoulin = m ? segs.length - 1 : -1;
    segs.forEach((s, i) => {
      const [x1, y1, x2, y2] = s;
      const dx = x2 - x1;
      const dy = y2 - y1;
      const l2 = dx * dx + dy * dy || 1;
      const k = borne(((this.x - x1) * dx + (this.y - y1) * dy) / l2, 0, 1);
      const cx = x1 + dx * k;
      const cy = y1 + dy * k;
      const d = Math.hypot(this.x - cx, this.y - cy);
      if (d < BR + EP && d > 0) {
        const nx = (this.x - cx) / d;
        const ny = (this.y - cy) / d;
        this.x = cx + nx * (BR + EP);
        this.y = cy + ny * (BR + EP);
        let vn = this.vx * nx + this.vy * ny;
        if (m && i === iMoulin) {
          // La barre pousse la balle dans son sens de rotation
          const rx = cx - m.x;
          const ry = cy - m.y;
          const ux = -ry * m.v;
          const uy = rx * m.v;
          const un = ux * nx + uy * ny;
          if (vn < un) {
            this.vx += (un - vn) * nx * 1.6;
            this.vy += (un - vn) * ny * 1.6;
            this.mur = true;
          }
          vn = this.vx * nx + this.vy * ny;
        } else if (vn < 0) {
          this.vx -= 1.74 * vn * nx;
          this.vy -= 1.74 * vn * ny;
          this.mur = Math.abs(vn) > 60;
        }
      }
    });
    for (const [x, y, r] of this.trou.sapins ?? []) {
      const d = Math.hypot(this.x - x, this.y - y);
      if (d < r + BR && d > 0) {
        const nx = (this.x - x) / d;
        const ny = (this.y - y) / d;
        this.x = x + nx * (r + BR);
        this.y = y + ny * (r + BR);
        const vn = this.vx * nx + this.vy * ny;
        if (vn < 0) {
          this.vx -= 1.6 * vn * nx;
          this.vy -= 1.6 * vn * ny;
          this.mur = Math.abs(vn) > 60;
        }
      }
    }
    (this.trou.bumpers ?? []).forEach(([x, y, r], i) => {
      const d = Math.hypot(this.x - x, this.y - y);
      if (d < r + BR && d > 0) {
        const nx = (this.x - x) / d;
        const ny = (this.y - y) / d;
        this.x = x + nx * (r + BR + 0.5);
        this.y = y + ny * (r + BR + 0.5);
        const vn = this.vx * nx + this.vy * ny;
        if (vn < 0) {
          this.vx -= 2 * vn * nx;
          this.vy -= 2 * vn * ny;
        }
        this.vx += nx * 140;
        this.vy += ny * 140;
        const s = Math.hypot(this.vx, this.vy);
        if (s > VMAX) {
          this.vx *= VMAX / s;
          this.vy *= VMAX / s;
        }
        this.bumper = i;
      }
    });
    // Trou dans la glace
    if ((this.trou.eau ?? []).some(([x, y, w, hh]) => this.x > x && this.x < x + w && this.y > y && this.y < y + hh)) {
      this.plouf = true;
      this.x = this.avantX;
      this.y = this.avantY;
      this.vx = 0;
      this.vy = 0;
      return false;
    }
    // Le trou
    const dc = Math.hypot(this.x - this.trou.coupe[0], this.y - this.trou.coupe[1]);
    if (dc < COUPE - 1) {
      if (this.vitesse < 330) {
        this.dedans = true;
        this.vx = 0;
        this.vy = 0;
        return true;
      }
      // Trop vite : la balle saute le trou et se dévie un peu
      const a = Math.atan2(this.vy, this.vx) + (this.x - this.trou.coupe[0] > 0 ? 0.12 : -0.12);
      const s = this.vitesse * 0.86;
      this.vx = Math.cos(a) * s;
      this.vy = Math.sin(a) * s;
    }
    return false;
  }
}

export const golf: CreerJeu = ({ pal, rng }) => {
  const fx = new Effets(rng);
  let n = 0;
  let balle = new Balle(PARCOURS[0]);
  let coups = 0;
  let score = 0;
  let total = 0;
  let temps = 0;
  let reste = 0;
  let tirage: { x0: number; y0: number; x: number; y: number } | null = null;
  let angleClavier = -Math.PI / 2;
  let forceClavier = 0.45;
  let clavier = false;
  let carte: { titre: string; detail: string; pts: number; t: number } | null = null;
  let chute = 0;
  let flashB: number[] = [];
  let message = "Tire le doigt en arrière, puis lâche";
  let messageT = 3.4;
  const rayures: { x: number; y: number; r: number; a: number; b: number }[][] = PARCOURS.map((_, i) => {
    const r2 = hasard(i * 17 + 3);
    return Array.from({ length: 16 }, () => ({ x: 20 + r2() * 320, y: 60 + r2() * 460, r: 30 + r2() * 90, a: r2() * 6, b: 0.4 + r2() * 1.2 }));
  });

  const trou = () => PARCOURS[n];

  function viseEtForce(): { a: number; f: number } | null {
    if (tirage) {
      const dx = tirage.x0 - tirage.x;
      const dy = tirage.y0 - tirage.y;
      const l = Math.hypot(dx, dy);
      if (l < 4) return null;
      return { a: Math.atan2(dy, dx), f: Math.min(1, l / TIRAGE) };
    }
    if (clavier) return { a: angleClavier, f: forceClavier };
    return null;
  }

  function jouer(a: number, f: number) {
    if (!balle.arretee || carte || jeu.fini || f < 0.06) return;
    balle.jouer(a, f);
    coups++;
    // La consigne de départ s'efface au premier coup (elle cachait le drapeau du 1er trou)
    if (messageT < 50) messageT = 0;
    note(pentatonique(2 + Math.round(f * 4)), 0.18, 0.08);
  }

  function finTrou(rate: boolean) {
    const pts = pointsTrou(coups, trou().par, rate);
    score += pts;
    total += coups;
    carte = { titre: etiquette(coups, trou().par, rate), detail: `${trou().nom} · ${coups} coup${coups > 1 ? "s" : ""} · par ${trou().par}`, pts, t: 0 };
    if (!rate && coups <= trou().par) {
      fx.gerbe(trou().coupe[0], trou().coupe[1], [pal.accent2, pal.neige, pal.accent], coups === 1 ? 40 : 22, 220, { forme: "etoile", taille: 3.5 });
      for (let k = 0; k < (coups === 1 ? 4 : 2); k++) note(pentatonique(8 + k * 2), 0.7, 0.1);
    } else note(pentatonique(5), 0.4, 0.08);
  }

  function trouSuivant() {
    n++;
    carte = null;
    if (n >= PARCOURS.length) {
      n = PARCOURS.length - 1;
      jeu.fini = true;
      message = `Parcours fini : ${total} coups`;
      messageT = 99;
      return;
    }
    balle = new Balle(trou());
    coups = 0;
    chute = 0;
    clavier = false;
  }

  function dessinerTrou(g: CanvasRenderingContext2D) {
    const t = trou();
    // Glace
    const d = g.createLinearGradient(0, BORD.y0, 0, BORD.y1);
    d.addColorStop(0, "rgb(222, 240, 252)");
    d.addColorStop(1, "rgb(196, 224, 246)");
    g.fillStyle = d;
    g.fillRect(BORD.x0, BORD.y0, BORD.x1 - BORD.x0, BORD.y1 - BORD.y0);
    g.strokeStyle = "rgba(255,255,255,0.7)";
    g.lineWidth = 1.2;
    for (const r of rayures[n]) {
      g.beginPath();
      g.arc(r.x, r.y, r.r, r.a, r.a + r.b);
      g.stroke();
    }
    // Congères
    for (const [x, y, w, hh] of t.neige ?? []) {
      g.fillStyle = "rgb(250, 252, 255)";
      g.strokeStyle = "rgba(120, 150, 190, 0.6)";
      g.lineWidth = 2;
      g.beginPath();
      g.roundRect(x, y, w, hh, 14);
      g.fill();
      g.stroke();
      g.fillStyle = "rgba(160, 190, 230, 0.35)";
      for (let k = 0; k < Math.floor((w * hh) / 600); k++) {
        const px = x + 8 + ((k * 47) % (w - 16));
        const py = y + 8 + ((k * 29) % (hh - 16));
        g.beginPath();
        g.arc(px, py, 2.2, 0, Math.PI * 2);
        g.fill();
      }
    }
    // Trous dans la glace
    for (const [x, y, w, hh] of t.eau ?? []) {
      g.fillStyle = "rgb(30, 70, 120)";
      g.strokeStyle = "rgb(250, 252, 255)";
      g.lineWidth = 3;
      g.beginPath();
      const pts: [number, number][] = [];
      const k = 18;
      for (let i = 0; i < k; i++) {
        const a = (i / k) * Math.PI * 2;
        const jit = 0.86 + 0.14 * Math.sin(i * 7.3 + x);
        pts.push([x + w / 2 + Math.cos(a) * (w / 2) * jit, y + hh / 2 + Math.sin(a) * (hh / 2) * jit]);
      }
      pts.forEach(([px, py], i) => (i ? g.lineTo(px, py) : g.moveTo(px, py)));
      g.closePath();
      g.fill();
      g.stroke();
      g.strokeStyle = "rgba(160, 210, 255, 0.5)";
      g.lineWidth = 1.5;
      for (let r = 0; r < 3; r++) {
        const rr = ((temps * 0.4 + r / 3) % 1) * Math.min(w, hh) * 0.4;
        g.beginPath();
        g.ellipse(x + w / 2, y + hh / 2, rr * (w / hh) * 0.8, rr * 0.8, 0, 0, Math.PI * 2);
        g.stroke();
      }
    }
    // Bords et murs de neige
    const murs: Seg[] = [...t.murs];
    g.lineCap = "round";
    g.strokeStyle = pal.encre;
    g.lineWidth = EP * 2 + 4;
    g.beginPath();
    g.roundRect(BORD.x0, BORD.y0, BORD.x1 - BORD.x0, BORD.y1 - BORD.y0, 10);
    for (const [x1, y1, x2, y2] of murs) {
      g.moveTo(x1, y1);
      g.lineTo(x2, y2);
    }
    g.stroke();
    g.strokeStyle = "rgb(250, 252, 255)";
    g.lineWidth = EP * 2;
    g.stroke();
    g.strokeStyle = "rgba(150, 180, 220, 0.6)";
    g.lineWidth = 2;
    g.beginPath();
    for (const [x1, y1, x2, y2] of murs) {
      g.moveTo(x1 + 2, y1 + 3);
      g.lineTo(x2 + 2, y2 + 3);
    }
    g.stroke();
    // Sapins vus d'en haut
    for (const [x, y, r] of t.sapins ?? []) {
      g.fillStyle = "rgba(20, 40, 80, 0.25)";
      g.beginPath();
      g.arc(x + 4, y + 5, r, 0, Math.PI * 2);
      g.fill();
      for (const [k, c] of [
        [1, "rgb(26, 100, 62)"],
        [0.7, "rgb(36, 128, 78)"],
        [0.4, "rgb(52, 150, 92)"],
      ] as const) {
        g.fillStyle = c;
        g.beginPath();
        for (let i = 0; i < 16; i++) {
          const a = (i / 16) * Math.PI * 2;
          const rr = r * k * (i % 2 ? 0.78 : 1);
          g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
        }
        g.closePath();
        g.fill();
      }
      g.strokeStyle = pal.encre;
      g.lineWidth = 2;
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.stroke();
      g.fillStyle = "rgb(250, 252, 255)";
      g.beginPath();
      g.arc(x - r * 0.15, y - r * 0.15, r * 0.22, 0, Math.PI * 2);
      g.fill();
    }
    // Sucres d'orge ronds (bumpers)
    (t.bumpers ?? []).forEach(([x, y, r], i) => {
      const f = flashB[i] ?? 0;
      const rr = r * (1 + f * 0.25);
      g.fillStyle = pal.encre;
      g.beginPath();
      g.arc(x + 3, y + 3, rr, 0, Math.PI * 2);
      g.fill();
      g.save();
      g.beginPath();
      g.arc(x, y, rr, 0, Math.PI * 2);
      g.clip();
      g.fillStyle = "rgb(255, 255, 255)";
      g.fillRect(x - rr, y - rr, rr * 2, rr * 2);
      g.strokeStyle = f > 0 ? "rgb(255, 200, 60)" : "rgb(214, 40, 56)";
      g.lineWidth = rr * 0.32;
      for (let k = 0; k < 4; k++) {
        g.beginPath();
        g.arc(x, y, rr * 0.75, (k * Math.PI) / 2 + temps, (k * Math.PI) / 2 + temps + 0.9);
        g.stroke();
      }
      g.restore();
      g.strokeStyle = pal.encre;
      g.lineWidth = 2.5;
      g.beginPath();
      g.arc(x, y, rr, 0, Math.PI * 2);
      g.stroke();
      g.fillStyle = "rgb(214, 40, 56)";
      g.beginPath();
      g.arc(x, y, rr * 0.25, 0, Math.PI * 2);
      g.fill();
    });
    // Moulin
    if (t.moulin) {
      const m = t.moulin;
      const a = balle.t * m.v;
      g.save();
      g.translate(m.x, m.y);
      g.rotate(a);
      boite(g, pal, -m.l, -EP, m.l * 2, EP * 2, "rgb(255, 255, 255)", { r: EP, ombre: 3, trait: 2.5 });
      g.save();
      g.beginPath();
      g.roundRect(-m.l, -EP, m.l * 2, EP * 2, EP);
      g.clip();
      g.fillStyle = "rgb(214, 40, 56)";
      for (let k = -m.l; k < m.l; k += 14) g.fillRect(k, -EP, 6, EP * 2);
      g.restore();
      g.restore();
      boite(g, pal, m.x - 9, m.y - 9, 18, 18, "rgb(214, 172, 74)", { r: 9, ombre: 2, trait: 2 });
    }
    // Le trou et son drapeau
    const [cx, cy] = t.coupe;
    g.fillStyle = "rgba(20, 40, 80, 0.25)";
    g.beginPath();
    g.ellipse(cx, cy + 2, COUPE + 4, COUPE + 2, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "rgb(16, 24, 40)";
    g.beginPath();
    g.arc(cx, cy, COUPE, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = pal.encre;
    g.lineWidth = 2;
    g.stroke();
    g.strokeStyle = "rgb(255,255,255)";
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(cx, cy);
    g.lineTo(cx, cy - 46);
    g.stroke();
    g.strokeStyle = "rgb(214, 40, 56)";
    g.setLineDash([4, 4]);
    g.stroke();
    g.setLineDash([]);
    const ond = Math.sin(temps * 4) * 3;
    g.fillStyle = pal.accent;
    g.strokeStyle = pal.encre;
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(cx + 1, cy - 46);
    g.quadraticCurveTo(cx + 14, cy - 44 + ond, cx + 26, cy - 40);
    g.lineTo(cx + 1, cy - 32);
    g.closePath();
    g.fill();
    g.stroke();
    texte(g, pal, String(n + 1), cx + 10, cy - 40, { taille: 9, couleur: pal.creme });
    // Repère de départ
    g.strokeStyle = "rgba(60, 100, 160, 0.5)";
    g.lineWidth = 2;
    const [dx0, dy0] = t.depart;
    g.beginPath();
    g.moveTo(dx0 - 6, dy0 + 12);
    g.lineTo(dx0 + 6, dy0 + 12);
    g.stroke();
  }

  const jeu = {
    largeur: L,
    hauteur: H,
    score: 0,
    fini: false,
    maj(dt: number) {
      fx.maj(dt);
      messageT -= dt;
      temps += dt;
      flashB = flashB.map((f) => Math.max(0, f - dt * 4));
      if (jeu.fini) return;
      if (carte) {
        carte.t += dt;
        if (carte.t > 1.8) trouSuivant();
        jeu.score = score;
        return;
      }
      if (balle.dedans) {
        chute += dt;
        if (chute > 0.35 && !carte) finTrou(false);
        return;
      }
      reste += dt;
      const bougeait = !balle.arretee;
      while (reste >= PAS) {
        reste -= PAS;
        // Le moulin tourne même quand la balle est arrêtée
        if (balle.arretee) {
          balle.t += PAS;
          continue;
        }
        const dedans = balle.pas(PAS);
        if (balle.bumper >= 0) {
          flashB[balle.bumper] = 1;
          note(pentatonique(9), 0.25, 0.08);
          fx.gerbe(balle.x, balle.y, ["rgb(255, 200, 60)", pal.neige], 5, 100, { forme: "etoile", taille: 2.5 });
        }
        if (balle.mur) note(pentatonique(0), 0.08, 0.04);
        if (balle.plouf) {
          balle.plouf = false;
          coups++;
          fx.flotte(balle.x, balle.y - 16, "Plouf ! +1 coup", "rgb(120, 190, 255)", 16);
          note(110, 0.4, 0.1);
        }
        if (dedans) {
          note(pentatonique(7), 0.5, 0.12);
          break;
        }
      }
      if (bougeait && balle.arretee && !balle.dedans && coups >= MAX_COUPS) finTrou(true);
      jeu.score = score;
    },
    dessiner(g: CanvasRenderingContext2D) {
      g.fillStyle = "rgb(150, 190, 230)";
      g.fillRect(0, 0, L, H);
      g.save();
      fx.decaler(g);
      dessinerTrou(g);
      // Visée
      const vf = balle.arretee && !carte && !jeu.fini ? viseEtForce() : null;
      if (vf) {
        const c = vf.f < 0.5 ? "rgb(60, 170, 90)" : vf.f < 0.8 ? "rgb(240, 180, 40)" : "rgb(220, 50, 60)";
        const lg = 24 + vf.f * 110;
        g.strokeStyle = teinte(c, 0.9);
        g.lineWidth = 4;
        g.setLineDash([7, 6]);
        g.beginPath();
        g.moveTo(balle.x, balle.y);
        g.lineTo(balle.x + Math.cos(vf.a) * lg, balle.y + Math.sin(vf.a) * lg);
        g.stroke();
        g.setLineDash([]);
        g.fillStyle = c;
        g.save();
        g.translate(balle.x + Math.cos(vf.a) * lg, balle.y + Math.sin(vf.a) * lg);
        g.rotate(vf.a);
        g.beginPath();
        g.moveTo(8, 0);
        g.lineTo(-6, -7);
        g.lineTo(-6, 7);
        g.closePath();
        g.fill();
        g.restore();
        // Élastique vers le doigt
        if (tirage) {
          g.strokeStyle = "rgba(20, 30, 60, 0.35)";
          g.lineWidth = 2;
          g.beginPath();
          g.moveTo(balle.x, balle.y);
          g.lineTo(balle.x - Math.cos(vf.a) * vf.f * TIRAGE * 0.6, balle.y - Math.sin(vf.a) * vf.f * TIRAGE * 0.6);
          g.stroke();
        }
        boite(g, pal, L / 2 - 60, H - 34, 120, 12, "rgba(0,0,0,0.25)", { r: 6, ombre: 0, trait: 0 });
        boite(g, pal, L / 2 - 60, H - 34, 120 * vf.f, 12, c, { r: 6, ombre: 0, trait: 0 });
      }
      // La balle
      if (!(balle.dedans && chute > 0.3)) {
        const s = balle.dedans ? 1 - chute / 0.3 : 1;
        g.fillStyle = "rgba(20, 40, 80, 0.3)";
        g.beginPath();
        g.arc(balle.x + 2.5, balle.y + 3, BR * s, 0, Math.PI * 2);
        g.fill();
        const bd = g.createRadialGradient(balle.x - 2, balle.y - 2, 1, balle.x, balle.y, BR * s);
        bd.addColorStop(0, "rgb(255, 255, 255)");
        bd.addColorStop(1, "rgb(220, 226, 238)");
        g.fillStyle = bd;
        g.beginPath();
        g.arc(balle.x, balle.y, BR * s, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = pal.encre;
        g.lineWidth = 1.8;
        g.stroke();
        if (balle.vitesse > 200) fx.trace(balle.x, balle.y, "rgba(255,255,255,0.7)", BR * 0.7, 0.15);
      }
      fx.dessiner(g, pal);
      g.restore();
      bandeau(g, pal, L, `Trou ${n + 1}/9 · par ${trou().par}`, `${score} pts`);
      // Coups joués sur ce trou
      for (let k = 0; k < MAX_COUPS; k++) {
        g.fillStyle = k < coups ? (k < trou().par ? pal.accent2 : pal.accent) : "rgba(255,255,255,0.55)";
        g.strokeStyle = pal.encre;
        g.lineWidth = 1.5;
        g.beginPath();
        g.arc(30 + k * 15, 58, 4.5, 0, Math.PI * 2);
        g.fill();
        g.stroke();
      }
      if (carte) {
        const a = Math.min(1, carte.t * 5);
        g.globalAlpha = a;
        boite(g, pal, 40, 200, L - 80, 120, pal.creme, { r: 14, ombre: 5 });
        texte(g, pal, carte.titre, L / 2, 236, { taille: 24, couleur: carte.pts >= 100 ? pal.accentCarte : pal.encre });
        texte(g, pal, carte.detail, L / 2, 268, { taille: 12, gras: false });
        texte(g, pal, `+${carte.pts}`, L / 2, 296, { taille: 18, mono: true });
        if (carte.pts >= 150) etoile(g, 74, 236, 11, 5, pal.accent2, pal.encre, temps);
        g.globalAlpha = 1;
      }
      if (messageT > 0 && !carte) pastille(g, pal, message, L / 2, 96, 13);
      fx.voile(g, L, H);
    },
    saisie(e: Saisie) {
      if (jeu.fini) return;
      if (e.type === "down") {
        if (!balle.arretee || carte) return;
        clavier = false;
        tirage = { x0: e.x, y0: e.y, x: e.x, y: e.y };
      } else if (e.type === "move") {
        if (tirage && e.appui !== false) {
          tirage.x = e.x;
          tirage.y = e.y;
        }
      } else if (e.type === "up") {
        if (!tirage) return;
        tirage.x = e.x;
        tirage.y = e.y;
        const vf = viseEtForce();
        tirage = null;
        if (vf) jouer(vf.a, vf.f);
      } else if (e.type === "keydown") {
        if (!balle.arretee || carte) return;
        if (e.key === "ArrowLeft" || e.key === "q" || e.key === "a") angleClavier -= 0.05;
        else if (e.key === "ArrowRight" || e.key === "d") angleClavier += 0.05;
        else if (e.key === "ArrowUp" || e.key === "z" || e.key === "w") forceClavier = borne(forceClavier + 0.05, 0.05, 1);
        else if (e.key === "ArrowDown" || e.key === "s") forceClavier = borne(forceClavier - 0.05, 0.05, 1);
        else if (e.key === " " || e.key === "Enter") {
          if (clavier) jouer(angleClavier, forceClavier);
        } else return;
        if (e.key !== " " && e.key !== "Enter") clavier = true;
        else clavier = false;
      }
    },
  };
  return jeu;
};
