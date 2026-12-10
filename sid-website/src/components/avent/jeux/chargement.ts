import { bandeau, boite, borne, cadeau, ciel, dessinerFlocons, Effets, etoile, flocons, majFlocons, note, pastille, pentatonique, teinte, texte, type CreerJeu, type Palette, type Saisie } from "./moteur";

/**
 * Le Chargement du traîneau (case 24) : 3 minutes. Fais glisser les paquets
 * du bas dans le traîneau ; une rangée ou une colonne pleine part en
 * livraison et libère la place.
 * - 1 point par case posée ;
 * - lignes : 20 × (nombre de lignes)² d'un coup, multiplié par la série
 *   (×1,5, ×2… jusqu'à ×4) tant qu'on en vide au moins une tous les trois
 *   paquets ;
 * - traîneau entièrement vidé : +300.
 * Si plus aucun paquet ne rentre, le traîneau part livrer tel quel : la place
 * est libre, mais la série est perdue et l'horloge saute de 10 secondes.
 */
const L = 360;
const H = 540;
const DUREE = 180;
const N = 8;
const C = 38;
const GX = (L - N * C) / 2;
const GY = 92;
const BAC_Y = 418;
const BAC_H = 106;
const FENTES = [62, 180, 298];
const ECHELLE = 0.56;
const LEVE = 34;
const PENALITE = 10;

/** Formes : « # » plein, « . » vide, « | » change de rangée ; poids au début et à la fin. */
const FORMES_TXT: [string, number, number][] = [
  ["#", 1.6, 0.6],
  ["##", 2.4, 1.4], ["#|#", 2.4, 1.4],
  ["###", 2.4, 2], ["#|#|#", 2.4, 2],
  ["####", 1.6, 2.2], ["#|#|#|#", 1.6, 2.2],
  ["#####", 0.6, 1.8], ["#|#|#|#|#", 0.6, 1.8],
  ["##|##", 2.6, 2.6],
  ["###|###|###", 0.35, 1.6],
  ["###|###", 0.6, 1.5], ["##|##|##", 0.6, 1.5],
  ["##|#.", 1.3, 1.1], ["##|.#", 1.3, 1.1], ["#.|##", 1.3, 1.1], [".#|##", 1.3, 1.1],
  ["###|#..|#..", 0.35, 1], ["###|..#|..#", 0.35, 1], ["#..|#..|###", 0.35, 1], ["..#|..#|###", 0.35, 1],
  ["#.|#.|##", 0.7, 1], [".#|.#|##", 0.7, 1], ["##|#.|#.", 0.7, 1], ["##|.#|.#", 0.7, 1],
  ["###|#..", 0.7, 1], ["###|..#", 0.7, 1], ["#..|###", 0.7, 1], ["..#|###", 0.7, 1],
  ["###|.#.", 0.8, 1.1], [".#.|###", 0.8, 1.1], ["#.|##|#.", 0.8, 1.1], [".#|##|.#", 0.8, 1.1],
  ["##.|.##", 0.6, 1], [".##|##.", 0.6, 1], ["#.|##|.#", 0.6, 1], [".#|##|#.", 0.6, 1],
];
type Forme = { cases: [number, number][]; h: number; w: number; a: number; b: number };
const FORMES: Forme[] = FORMES_TXT.map(([txt, a, b]) => {
  const lignes = txt.split("|");
  const cases: [number, number][] = [];
  lignes.forEach((l, r) => [...l].forEach((ch, c) => ch === "#" && cases.push([r, c])));
  return { cases, h: lignes.length, w: Math.max(...lignes.map((l) => l.length)), a, b };
});

/** Papiers cadeaux : fond et ruban. */
const PAPIERS: [string, string][] = [
  ["rgb(214, 48, 62)", "rgb(250, 206, 80)"],
  ["rgb(36, 138, 88)", "rgb(236, 64, 70)"],
  ["rgb(244, 190, 60)", "rgb(196, 36, 50)"],
  ["rgb(58, 108, 210)", "rgb(245, 245, 255)"],
  ["rgb(138, 78, 200)", "rgb(250, 206, 80)"],
  ["rgb(245, 244, 250)", "rgb(214, 40, 56)"],
  ["rgb(236, 124, 48)", "rgb(40, 120, 80)"],
];

type Piece = { f: Forme; p: number; arrivee: number };
type Eclat = { r: number; c: number; p: number; t: number; vx: number; vy: number };

/** Petit paquet d'une case (taille s), coin haut-gauche en x, y. */
function paquet(g: CanvasRenderingContext2D, pal: Palette, x: number, y: number, s: number, p: number) {
  const [fond, ruban] = PAPIERS[p];
  cadeau(g, pal, x + s * 0.06, y + s * 0.06, s * 0.88, s * 0.88, fond, ruban, 0);
  // Petit nœud au croisement des rubans
  g.fillStyle = ruban;
  g.strokeStyle = pal.encre;
  g.lineWidth = 1.2;
  for (const sens of [-1, 1]) {
    g.beginPath();
    g.ellipse(x + s / 2 + sens * s * 0.11, y + s / 2 - s * 0.02, s * 0.11, s * 0.07, sens * -0.5, 0, Math.PI * 2);
    g.fill();
    g.stroke();
  }
}

export const chargement: CreerJeu = ({ pal, rng }) => {
  const fx = new Effets(rng);
  const etoiles = flocons(36, L, 90, rng);
  const neige = flocons(28, L, H, rng);
  const grille: number[][] = Array.from({ length: N }, () => new Array<number>(N).fill(-1));
  const poseLe: number[][] = Array.from({ length: N }, () => new Array<number>(N).fill(-9));
  let bac: (Piece | null)[] = [null, null, null];
  let eclats: Eclat[] = [];
  let score = 0;
  let temps = 0;
  let serie = 0;
  let sansLigne = 0;
  let poses = 0;
  let lignesTotal = 0;
  let depart = 0;
  let message = "Glisse les paquets dans le traîneau";
  let messageT = 3.5;
  // Saisie
  let prise: { k: number; x: number; y: number; x0: number; y0: number; bouge: boolean } | null = null;
  let choisi = -1;
  let parClavier = false;
  let curseur = { r: 3, c: 3 };

  function rentre(f: Forme, r: number, c: number) {
    if (r < 0 || c < 0 || r + f.h > N || c + f.w > N) return false;
    return f.cases.every(([dr, dc]) => grille[r + dr][c + dc] < 0);
  }
  function peutPoser(f: Forme) {
    for (let r = 0; r + f.h <= N; r++) for (let c = 0; c + f.w <= N; c++) if (rentre(f, r, c)) return true;
    return false;
  }

  function tirer(): Forme {
    const p = borne(temps / 150, 0, 1);
    const poids = FORMES.map((f) => f.a + (f.b - f.a) * p);
    let x = rng() * poids.reduce((s, v) => s + v, 0);
    for (let i = 0; i < FORMES.length; i++) {
      x -= poids[i];
      if (x <= 0) return FORMES[i];
    }
    return FORMES[0];
  }

  function donner(son = true) {
    bac = [0, 1, 2].map(() => ({ f: tirer(), p: Math.floor(rng() * PAPIERS.length), arrivee: 0.0001 }));
    if (!bac.some((q) => q && peutPoser(q.f))) {
      const ordre = [...FORMES].sort(() => rng() - 0.5);
      const ok = ordre.find((f) => peutPoser(f));
      if (ok) bac[Math.floor(rng() * 3)]!.f = ok;
    }
    if (son) note(pentatonique(4), 0.15, 0.04);
  }
  donner(false);

  /** Lignes et colonnes qui seraient pleines si la forme était posée là. */
  function pleines(f: Forme | null, r0: number, c0: number) {
    const occupe = (r: number, c: number) => grille[r][c] >= 0 || (!!f && f.cases.some(([dr, dc]) => r0 + dr === r && c0 + dc === c));
    const rangs: number[] = [];
    const cols: number[] = [];
    for (let r = 0; r < N; r++) {
      let ok = true;
      for (let c = 0; c < N && ok; c++) ok = occupe(r, c);
      if (ok) rangs.push(r);
    }
    for (let c = 0; c < N; c++) {
      let ok = true;
      for (let r = 0; r < N && ok; r++) ok = occupe(r, c);
      if (ok) cols.push(c);
    }
    return { rangs, cols };
  }

  /** Où la pièce tenue tomberait : la case la plus proche, avec un peu de tolérance. */
  function visee(f: Forme, cxp: number, cyp: number): { r: number; c: number } | null {
    const fc = (cxp - (f.w * C) / 2 - GX) / C;
    const fr = (cyp - (f.h * C) / 2 - GY) / C;
    let best: { r: number; c: number } | null = null;
    let bd = Infinity;
    for (let dr = -1; dr <= 1; dr++)
      for (let dc = -1; dc <= 1; dc++) {
        const r = Math.round(fr) + dr;
        const c = Math.round(fc) + dc;
        const d = Math.hypot(r - fr, c - fc);
        if (d < 0.72 && d < bd && rentre(f, r, c)) {
          bd = d;
          best = { r, c };
        }
      }
    return best;
  }

  function tenue() {
    if (!prise) return null;
    const q = bac[prise.k];
    if (!q) return null;
    return { q, cx: prise.x, cy: prise.y - (q.f.h * C) / 2 - LEVE };
  }

  function poser(k: number, r0: number, c0: number) {
    const q = bac[k];
    if (!q || !rentre(q.f, r0, c0) || jeu.fini || depart > 0) return false;
    for (const [dr, dc] of q.f.cases) {
      grille[r0 + dr][c0 + dc] = q.p;
      poseLe[r0 + dr][c0 + dc] = temps;
    }
    bac[k] = null;
    poses++;
    let gain = q.f.cases.length;
    const { rangs, cols } = pleines(null, 0, 0);
    const n = rangs.length + cols.length;
    const cx = GX + (c0 + q.f.w / 2) * C;
    const cy = GY + (r0 + q.f.h / 2) * C;
    if (n > 0) {
      serie++;
      sansLigne = 0;
      lignesTotal += n;
      const mult = Math.min(4, 1 + 0.5 * (serie - 1));
      const pts = Math.round(20 * n * n * mult);
      gain += pts;
      const vider = new Set<string>();
      for (const r of rangs) for (let c = 0; c < N; c++) vider.add(`${r},${c}`);
      for (const c of cols) for (let r = 0; r < N; r++) vider.add(`${r},${c}`);
      for (const cle of vider) {
        const [r, c] = cle.split(",").map(Number);
        eclats.push({ r, c, p: grille[r][c], t: 0, vx: (fx.decor() - 0.5) * 120, vy: -120 - fx.decor() * 140 });
        fx.gerbe(GX + c * C + C / 2, GY + r * C + C / 2, [PAPIERS[grille[r][c]][0], PAPIERS[grille[r][c]][1], "rgb(255, 245, 200)"], 3, 120, { taille: 2.4, vie: 0.5, forme: "etoile" });
        grille[r][c] = -1;
      }
      fx.flotte(cx, cy - 12, `+${pts}`, n >= 2 ? pal.accent2 : pal.creme, n >= 2 ? 22 : 18);
      if (serie >= 2) fx.flotte(L / 2, GY - 12, `Série ×${mult.toLocaleString("fr-FR")}`, "rgb(255, 214, 120)", 16);
      for (let k2 = 0; k2 < Math.min(4, n); k2++) note(pentatonique(5 + k2 * 2 + Math.min(serie, 6)), 0.4, 0.08);
      if (n >= 3) fx.secouer(5);
      if (grille.every((l) => l.every((v) => v < 0))) {
        gain += 300;
        fx.flotte(L / 2, GY + (N * C) / 2, "Traîneau vidé ! +300", "rgb(255, 214, 120)", 22);
        fx.flash("rgb(255, 240, 200)", 0.3);
      }
    } else {
      sansLigne++;
      if (sansLigne >= 3) serie = 0;
      note(pentatonique(2 + (poses % 3)), 0.12, 0.05);
    }
    score += gain;
    if (bac.every((b) => !b)) donner();
    verifier();
    return true;
  }

  function verifier() {
    if (bac.some((q) => q && peutPoser(q.f))) return;
    // Plus rien ne rentre : le traîneau part livrer tel quel
    depart = 1.4;
    temps = Math.min(DUREE, temps + PENALITE);
    serie = 0;
    sansLigne = 0;
    for (let r = 0; r < N; r++)
      for (let c = 0; c < N; c++)
        if (grille[r][c] >= 0) {
          eclats.push({ r, c, p: grille[r][c], t: 0, vx: (fx.decor() - 0.5) * 60, vy: -260 - fx.decor() * 200 });
          grille[r][c] = -1;
        }
    message = `Traîneau plein : il part livrer (−${PENALITE} s)`;
    messageT = 2.2;
    note(pentatonique(2), 0.5, 0.08);
    note(pentatonique(0), 0.7, 0.08);
  }

  function lacher() {
    const t = tenue();
    if (!t || !prise) return;
    const v = visee(t.q.f, t.cx, t.cy);
    if (v) poser(prise.k, v.r, v.c);
    else note(pentatonique(0), 0.1, 0.03);
  }

  const jeu = {
    largeur: L,
    hauteur: H,
    score: 0,
    fini: false,
    maj(dt: number) {
      fx.maj(dt);
      majFlocons(neige, dt * 0.6, L, H);
      messageT -= dt;
      for (const q of bac) if (q && q.arrivee > 0) q.arrivee = q.arrivee + dt > 0.28 ? 0 : q.arrivee + dt;
      for (const e of eclats) {
        e.t += dt;
        e.vy += 600 * dt;
      }
      eclats = eclats.filter((e) => e.t < 0.9);
      if (depart > 0) depart = Math.max(0, depart - dt);
      if (jeu.fini) return;
      temps += dt;
      if (temps >= DUREE) {
        temps = DUREE;
        jeu.fini = true;
        prise = null;
        message = `Temps écoulé ! ${poses} paquets chargés`;
        messageT = 99;
      }
      jeu.score = score;
    },
    dessiner(g: CanvasRenderingContext2D) {
      ciel(g, pal, L, H, etoiles, temps);
      dessinerFlocons(g, neige, "rgba(255,255,255,0.5)");
      g.save();
      fx.decaler(g);
      // Temps : une bougie qui se consume
      const p = borne(1 - temps / DUREE, 0, 1);
      boite(g, pal, 16, 46, L - 32, 14, "rgba(0,0,0,0.35)", { r: 7, ombre: 0, trait: 0 });
      boite(g, pal, 16, 46, Math.max(14, (L - 32) * p), 14, p < 0.15 ? pal.accent : "rgb(250, 240, 225)", { r: 7, ombre: 0, trait: 2 });
      const fx0 = 16 + Math.max(14, (L - 32) * p);
      g.fillStyle = teinte("rgb(255, 190, 80)", 0.35);
      g.beginPath();
      g.arc(fx0, 53, 12 + Math.sin(temps * 14) * 1.5, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "rgb(255, 200, 70)";
      g.beginPath();
      g.ellipse(fx0 + 4, 53, 7, 4 + Math.sin(temps * 17) * 0.8, 0, 0, Math.PI * 2);
      g.fill();
      texte(g, pal, serie >= 2 ? `Série ×${Math.min(4, 1 + 0.5 * (serie - 1)).toLocaleString("fr-FR")} · encore ${3 - sansLigne} paquet${3 - sansLigne > 1 ? "s" : ""}` : `${lignesTotal} ligne${lignesTotal > 1 ? "s" : ""} livrée${lignesTotal > 1 ? "s" : ""}`, L / 2, 74, { taille: 12, couleur: serie >= 2 ? "rgb(255, 214, 120)" : "rgba(255, 240, 220, 0.75)" });
      // Le traîneau : caisse rouge à filet d'or, plancher de bois
      const bx = GX - 12;
      const by = GY - 10;
      const bw = N * C + 24;
      const bh = N * C + 20;
      const monte = depart > 0 ? (1 - depart / 1.4) : 0;
      g.save();
      if (depart > 0) g.translate(0, -Math.sin(monte * Math.PI) * 10);
      // Patins dorés de part et d'autre, recourbés à l'avant
      for (const cote of [-1, 1]) {
        const px = cote < 0 ? bx - 7 : bx + bw + 7;
        for (const [ep, coul] of [[6.5, pal.encre], [3.5, "rgb(240, 196, 80)"]] as const) {
          g.strokeStyle = coul;
          g.lineWidth = ep;
          g.lineCap = "round";
          g.beginPath();
          g.moveTo(px, by + bh - 4);
          g.lineTo(px, by + 18);
          if (cote < 0) g.arc(px + 9, by + 18, 9, Math.PI, Math.PI * 2.3, false);
          else g.arc(px - 9, by + 18, 9, 0, -Math.PI * 1.3, true);
          g.stroke();
        }
        for (const yy of [by + 60, by + bh / 2, by + bh - 50]) boite(g, pal, cote < 0 ? px : bx + bw - 2, yy - 3, 9, 6, "rgb(200, 150, 60)", { r: 1, ombre: 0, trait: 1.5 });
      }
      g.lineCap = "butt";
      boite(g, pal, bx, by, bw, bh, "rgb(170, 28, 44)", { r: 18, ombre: 5 });
      g.strokeStyle = "rgb(240, 196, 80)";
      g.lineWidth = 2;
      g.beginPath();
      g.roundRect(bx + 5, by + 4, bw - 10, bh - 8, 14);
      g.stroke();
      for (const [ox, oy] of [[bx + 8, by + 8], [bx + bw - 8, by + 8], [bx + 8, by + bh - 8], [bx + bw - 8, by + bh - 8]]) etoile(g, ox, oy, 6, 2.6, "rgb(250, 214, 110)", pal.encre);
      g.fillStyle = "rgb(122, 78, 48)";
      g.fillRect(GX, GY, N * C, N * C);
      for (let r = 0; r < N; r++) {
        g.fillStyle = r % 2 ? "rgba(0,0,0,0.08)" : "rgba(255,255,255,0.04)";
        g.fillRect(GX, GY + r * C, N * C, C);
      }
      // Lignes qui se rempliraient avec la pièce tenue
      const t = tenue();
      const kSel = t ? prise!.k : choisi;
      const qSel = kSel >= 0 ? bac[kSel] : null;
      let ombre: { r: number; c: number } | null = null;
      if (t) ombre = visee(t.q.f, t.cx, t.cy);
      else if (qSel && choisi >= 0 && parClavier) ombre = rentre(qSel.f, curseur.r, curseur.c) ? curseur : null;
      const futures = ombre && qSel ? pleines(qSel.f, ombre.r, ombre.c) : { rangs: [], cols: [] };
      for (let r = 0; r < N; r++)
        for (let c = 0; c < N; c++) {
          const x = GX + c * C;
          const y = GY + r * C;
          g.fillStyle = "rgba(0, 0, 0, 0.18)";
          g.beginPath();
          g.roundRect(x + 3, y + 3, C - 6, C - 6, 5);
          g.fill();
          g.strokeStyle = "rgba(255, 220, 170, 0.12)";
          g.lineWidth = 1;
          g.stroke();
        }
      g.fillStyle = teinte("rgb(255, 220, 120)", 0.22 + 0.1 * Math.sin(temps * 10));
      for (const r of futures.rangs) g.fillRect(GX, GY + r * C, N * C, C);
      for (const c of futures.cols) g.fillRect(GX + c * C, GY, C, N * C);
      for (let r = 0; r < N; r++)
        for (let c = 0; c < N; c++) {
          const v = grille[r][c];
          if (v < 0) continue;
          const age = temps - poseLe[r][c];
          const s = age < 0.14 ? 1 + 0.18 * Math.sin((age / 0.14) * Math.PI) : 1;
          const x = GX + c * C + C / 2;
          const y = GY + r * C + C / 2;
          g.save();
          g.translate(x, y);
          g.scale(s, s);
          paquet(g, pal, -C / 2, -C / 2, C, v);
          g.restore();
          if (futures.rangs.includes(r) || futures.cols.includes(c)) {
            g.fillStyle = teinte("rgb(255, 240, 200)", 0.3);
            g.fillRect(GX + c * C + 2, GY + r * C + 2, C - 4, C - 4);
          }
        }
      // Emplacement visé
      if (ombre && qSel) {
        g.globalAlpha = 0.45;
        for (const [dr, dc] of qSel.f.cases) paquet(g, pal, GX + (ombre.c + dc) * C, GY + (ombre.r + dr) * C, C, qSel.p);
        g.globalAlpha = 1;
      } else if (qSel && choisi >= 0 && parClavier) {
        g.strokeStyle = teinte(pal.accent, 0.8);
        g.lineWidth = 2;
        g.setLineDash([5, 4]);
        for (const [dr, dc] of qSel.f.cases) g.strokeRect(GX + (curseur.c + dc) * C + 3, GY + (curseur.r + dr) * C + 3, C - 6, C - 6);
        g.setLineDash([]);
      }
      g.restore();
      // Paquets qui s'envolent
      for (const e of eclats) {
        const a = 1 - e.t / 0.9;
        g.save();
        g.globalAlpha = Math.max(0, a);
        g.translate(GX + e.c * C + C / 2 + e.vx * e.t, GY + e.r * C + C / 2 + e.vy * e.t * 0.5);
        g.rotate(e.vx * e.t * 0.02);
        g.scale(0.6 + 0.4 * a, 0.6 + 0.4 * a);
        paquet(g, pal, -C / 2, -C / 2, C, e.p);
        g.restore();
      }
      // Le bac des trois paquets
      boite(g, pal, 10, BAC_Y, L - 20, BAC_H, "rgba(255, 248, 236, 0.1)", { r: 16, ombre: 0, trait: 0 });
      FENTES.forEach((fxk, k) => {
        const q = bac[k];
        if (!q) {
          g.strokeStyle = "rgba(255,255,255,0.14)";
          g.setLineDash([4, 5]);
          g.lineWidth = 1.5;
          g.beginPath();
          g.roundRect(fxk - 50, BAC_Y + 8, 100, BAC_H - 16, 12);
          g.stroke();
          g.setLineDash([]);
          return;
        }
        if (t && prise?.k === k) return;
        const libre = peutPoser(q.f);
        const s = Math.min(C * ECHELLE, 94 / q.f.w, 86 / q.f.h);
        const glisse = q.arrivee > 0 ? (1 - q.arrivee / 0.28) ** 2 * (50 + 40 * k) : 0;
        const x0 = fxk - (q.f.w * s) / 2 + glisse;
        const y0 = BAC_Y + BAC_H / 2 - (q.f.h * s) / 2;
        if (k === choisi) {
          g.fillStyle = "rgba(255, 220, 120, 0.18)";
          g.beginPath();
          g.roundRect(fxk - 52, BAC_Y + 6, 104, BAC_H - 12, 12);
          g.fill();
        }
        g.globalAlpha = libre ? 1 : 0.35;
        for (const [dr, dc] of q.f.cases) paquet(g, pal, x0 + dc * s, y0 + dr * s, s, q.p);
        g.globalAlpha = 1;
      });
      // Pièce tenue sous le doigt, à taille réelle
      if (t) {
        const x0 = t.cx - (t.q.f.w * C) / 2;
        const y0 = t.cy - (t.q.f.h * C) / 2;
        g.fillStyle = "rgba(0, 0, 0, 0.3)";
        for (const [dr, dc] of t.q.f.cases) {
          g.beginPath();
          g.roundRect(x0 + dc * C + 6, y0 + dr * C + 8, C - 4, C - 4, 6);
          g.fill();
        }
        for (const [dr, dc] of t.q.f.cases) paquet(g, pal, x0 + dc * C, y0 + dr * C, C, t.q.p);
      }
      fx.dessiner(g, pal);
      g.restore();
      bandeau(g, pal, L, `${score} pts`, `${Math.ceil(DUREE - temps)} s`);
      if (messageT > 0) pastille(g, pal, message, L / 2, GY + (N * C) / 2, 14);
      fx.voile(g, L, H);
    },
    saisie(e: Saisie) {
      if (jeu.fini) return;
      if (e.type === "down") {
        if (depart > 0) return;
        if (e.y >= BAC_Y - 8) {
          const k = FENTES.findIndex((x) => Math.abs(e.x - x) < 60);
          if (k >= 0 && bac[k]) {
            prise = { k, x: e.x, y: e.y, x0: e.x, y0: e.y, bouge: false };
            return;
          }
        }
        // Pièce choisie d'un toucher : un second toucher dans le traîneau la pose là
        const q = choisi >= 0 ? bac[choisi] : null;
        if (q && e.y < BAC_Y - 8) {
          const v = visee(q.f, e.x, e.y);
          if (v && poser(choisi, v.r, v.c)) choisi = -1;
        }
      } else if (e.type === "move" && prise) {
        if (e.appui === false) return;
        prise.x = e.x;
        prise.y = e.y;
        if (Math.hypot(e.x - prise.x0, e.y - prise.y0) > 10) prise.bouge = true;
      } else if (e.type === "up" && prise) {
        prise.x = e.x;
        prise.y = e.y;
        if (prise.bouge) {
          lacher();
          choisi = -1;
        } else {
          choisi = choisi === prise.k ? -1 : prise.k;
          parClavier = false;
          if (choisi >= 0) {
            message = "Touche le traîneau pour l'y poser";
            messageT = 1.6;
          }
        }
        prise = null;
      } else if (e.type === "keydown") {
        if (["1", "2", "3"].includes(e.key)) {
          const k = Number(e.key) - 1;
          if (bac[k]) {
            choisi = k;
            parClavier = true;
            const f = bac[k]!.f;
            curseur = { r: borne(curseur.r, 0, N - f.h), c: borne(curseur.c, 0, N - f.w) };
          }
          return;
        }
        const q = choisi >= 0 ? bac[choisi] : null;
        if (!q) return;
        if (e.key === "ArrowUp") curseur.r = Math.max(0, curseur.r - 1);
        else if (e.key === "ArrowDown") curseur.r = Math.min(N - q.f.h, curseur.r + 1);
        else if (e.key === "ArrowLeft") curseur.c = Math.max(0, curseur.c - 1);
        else if (e.key === "ArrowRight") curseur.c = Math.min(N - q.f.w, curseur.c + 1);
        else if (e.key === " " || e.key === "Enter") {
          if (poser(choisi, curseur.r, curseur.c)) choisi = bac.findIndex((b) => b);
        } else if (e.key === "Escape") choisi = -1;
      }
    },
  };
  return jeu;
};
