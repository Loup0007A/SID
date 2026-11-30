import { Champ } from "./champ";
import {
  arbre,
  brume,
  choisir,
  ciel,
  plafonner,
  collines,
  crete,
  entre,
  etoiles,
  facettes,
  montagnes,
  formeCoeur,
  formeFeuille,
  formeFlocon,
  formePetale,
  grain,
  halo,
  hauteurA,
  mix,
  nappe,
  point,
  relief,
  rgba,
  sapin,
  sprite,
  spriteFlou,
  vignette,
  type G,
  type Rng,
} from "./outils";

/** Ce que reçoit une scène : taille en px CSS, appareil, hasard à graine. */
export type Ctx = { w: number; h: number; mobile: boolean; r: Rng; u: number };
/** Une scène : un fond fixe (redessiné au redimensionnement) et une image animée. */
export type Scene = { fond(g: G): void; image?(g: G, dt: number, t: number): void };
export type CreerScene = (c: Ctx) => Scene;

/** Nombre de particules selon l'écran. */
export const nb = (c: Ctx, n: number) => Math.round(n * (c.mobile ? 0.45 : 1) * Math.min(1.4, Math.max(0.6, (c.w * c.h) / (1440 * 900))));

/* ======================================================================
   Noël : crépuscule d'hiver. Le ciel rougeoie derrière les sommets
   enneigés (alpenglow) ; au creux du vallon, un village s'allume autour de
   son église et de son grand sapin illuminé, un étang gelé reflète les
   lumières. L'étoile du berger, des étoiles qui scintillent, parfois une
   étoile filante ; la neige tombe en trois profondeurs et scintille au sol.
   ====================================================================== */
type Lumiere = { x: number; y: number; c: string; ph: number; f: number };

function maison(g: G, x: number, y: number, L: number, H: number, u: number, r: Rng, lumieres: Lumiere[], cheminees: [number, number][]) {
  const toit = L * entre(r, 0.42, 0.56);
  const mur = "#2b1024";
  g.fillStyle = mur;
  g.fillRect(x - L / 2, y - H, L, H);
  g.beginPath();
  g.moveTo(x - L / 2 - 4 * u, y - H);
  g.lineTo(x, y - H - toit);
  g.lineTo(x + L / 2 + 4 * u, y - H);
  g.fill();
  // Cheminée, puis neige épaisse sur le toit (bourrelet qui déborde)
  const cx = x + L * entre(r, 0.12, 0.3);
  g.fillRect(cx - 2.5 * u, y - H - toit * 0.85, 5 * u, toit * 0.55);
  cheminees.push([cx, y - H - toit * 0.88]);
  g.fillStyle = "#f6e6ee";
  g.beginPath();
  g.moveTo(x - L / 2 - 5 * u, y - H + 1 * u);
  g.lineTo(x, y - H - toit - 2 * u);
  g.lineTo(x + L / 2 + 5 * u, y - H + 1 * u);
  g.quadraticCurveTo(x + L / 2 + 6 * u, y - H + 5 * u, x + L / 2 + 1 * u, y - H + 4 * u);
  g.lineTo(x, y - H - toit + 6 * u);
  g.lineTo(x - L / 2 - 1 * u, y - H + 4 * u);
  g.quadraticCurveTo(x - L / 2 - 6 * u, y - H + 5 * u, x - L / 2 - 5 * u, y - H + 1 * u);
  g.fill();
  g.fillRect(cx - 3.5 * u, y - H - toit * 0.88, 7 * u, 2.5 * u);
  // Fenêtres : chaudes, à croisillons ; certaines éteintes
  const etages = H > L * 0.75 ? 2 : 1;
  for (let e = 0; e < etages; e++) {
    for (const fx of [-0.24, 0.24]) {
      const wx = x + fx * L;
      const wy = y - H * (etages === 2 ? (e ? 0.75 : 0.35) : 0.5);
      const ws = Math.max(4, L * 0.17);
      if (r() < 0.2) {
        g.fillStyle = "#4a2238";
        g.fillRect(wx - ws / 2, wy - ws / 2, ws, ws);
        continue;
      }
      halo(g, wx, wy, ws * 2.6, "#ffb44a", 0.45);
      g.fillStyle = "#ffd77a";
      g.fillRect(wx - ws / 2, wy - ws / 2, ws, ws);
      g.fillStyle = mur;
      g.fillRect(wx - 0.6, wy - ws / 2, 1.2, ws);
      g.fillRect(wx - ws / 2, wy - 0.6, ws, 1.2);
      lumieres.push({ x: wx, y: wy, c: "#ffc25a", ph: r() * 6, f: r() < 0.3 ? entre(r, 6, 11) : 0 });
    }
  }
  // Porte et lumière répandue sur la neige
  g.fillStyle = "#1c0818";
  g.fillRect(x - L * 0.08, y - H * 0.42, L * 0.16, H * 0.42);
  halo(g, x, y + 3 * u, L * 0.7, "#ffb066", 0.16);
}

function eglise(g: G, x: number, y: number, u: number, lumieres: Lumiere[]) {
  const mur = "#2a0f22";
  g.fillStyle = mur;
  // Nef
  g.fillRect(x - 34 * u, y - 30 * u, 52 * u, 30 * u);
  g.beginPath();
  g.moveTo(x - 38 * u, y - 30 * u);
  g.lineTo(x - 8 * u, y - 50 * u);
  g.lineTo(x + 22 * u, y - 30 * u);
  g.fill();
  // Clocher et flèche
  g.fillRect(x + 14 * u, y - 70 * u, 20 * u, 70 * u);
  g.beginPath();
  g.moveTo(x + 11 * u, y - 70 * u);
  g.lineTo(x + 24 * u, y - 112 * u);
  g.lineTo(x + 37 * u, y - 70 * u);
  g.fill();
  g.fillRect(x + 23.2 * u, y - 122 * u, 1.6 * u, 12 * u);
  g.fillRect(x + 20 * u, y - 118 * u, 8 * u, 1.6 * u);
  // Neige sur les toits
  g.fillStyle = "#f6e6ee";
  g.beginPath();
  g.moveTo(x - 38 * u, y - 29 * u);
  g.lineTo(x - 8 * u, y - 51 * u);
  g.lineTo(x + 14 * u, y - 35 * u);
  g.lineTo(x - 8 * u, y - 46 * u);
  g.closePath();
  g.fill();
  g.beginPath();
  g.moveTo(x + 11 * u, y - 69 * u);
  g.lineTo(x + 24 * u, y - 112 * u);
  g.lineTo(x + 20 * u, y - 82 * u);
  g.closePath();
  g.fill();
  // Rosace et vitraux allumés, abat-son du clocher
  halo(g, x - 8 * u, y - 38 * u, 22 * u, "#ffcf6a", 0.45);
  g.fillStyle = "#ffd98a";
  g.beginPath();
  g.arc(x - 8 * u, y - 38 * u, 4.5 * u, 0, Math.PI * 2);
  g.fill();
  for (const vx of [-24, -8, 8]) {
    g.fillStyle = "#ffc86a";
    g.beginPath();
    g.moveTo(x + vx * u - 3 * u, y - 6 * u);
    g.lineTo(x + vx * u - 3 * u, y - 18 * u);
    g.arc(x + vx * u, y - 18 * u, 3 * u, Math.PI, 0);
    g.lineTo(x + vx * u + 3 * u, y - 6 * u);
    g.fill();
    lumieres.push({ x: x + vx * u, y: y - 13 * u, c: "#ffc86a", ph: vx, f: 0 });
  }
  halo(g, x + 24 * u, y - 56 * u, 14 * u, "#ffc86a", 0.4);
  g.fillStyle = "#ffcf7a";
  g.fillRect(x + 21 * u, y - 62 * u, 6 * u, 10 * u);
  g.fillStyle = mur;
  for (let k = 0; k < 3; k++) g.fillRect(x + 21 * u, y - 60 * u + k * 3 * u, 6 * u, 1 * u);
}

export const noel: CreerScene = (c) => {
  const { w, h, r, u } = c;
  // Le village est un peu plus grand que le reste : c'est le cœur de la scène.
  const uv = u * (c.mobile ? 1.15 : 1.35);
  const cheminees: [number, number][] = [];
  const fenetres: Lumiere[] = [];
  const ampoules: Lumiere[] = [];
  const reflets: Lumiere[] = [];
  const scintillent: { x: number; y: number; ph: number; f: number; s: number }[] = [];
  const paillettes: { x: number; y: number; ph: number; f: number }[] = [];
  const berger = { x: w * (c.mobile ? 0.2 : 0.17), y: h * 0.17 };
  let sapinTete = { x: 0, y: 0 };
  let etang = { x: 0, y: 0, rx: 0, ry: 0 };
  let filante: { x: number; y: number; vx: number; vy: number; vie: number } | null = null;
  let prochaineFilante = entre(r, 6, 12);
  const neige = new Champ(
    {
      n: nb(c, 210),
      sens: 1,
      vitesse: [38, 85],
      echelle: [0.22, 1],
      alpha: [0.45, 0.85],
      vent: 34,
      balance: 14,
      rotation: 0.6,
      sprite: (z, rr) =>
        z > 0.86 ? point("#ffffff", 11, 0.05) : z > 0.55 && rr() < 0.35 ? sprite(13, (g, s) => ((g.fillStyle = "#ffffff"), formeFlocon(g, s))) : point("#ffffff", 4.5, 0.45),
    },
    w,
    h,
    r,
  );
  const fumee: { x: number; y: number; v: number; a: number; s: number; age: number; ox: number }[] = [];
  let prochaineFumee = 0;
  const etincelle = point("#ffffff", 5, 0.2);

  return {
    fond(g) {
      ciel(g, w, h, [
        [0, "#16030d"],
        [0.28, "#3e0819"],
        [0.5, "#7e1a31"],
        [0.66, "#c44a57"],
        [0.77, "#f09a7c"],
        [0.86, "#ffd6b0"],
      ]);
      etoiles(g, w, h * 0.5, Math.round((w * h) / 7000), r, "#ffe9ef");
      for (let i = 0; i < (c.mobile ? 18 : 40); i++) scintillent.push({ x: r() * w, y: Math.pow(r(), 1.6) * h * 0.42, ph: r() * 6, f: entre(r, 1.5, 4), s: entre(r, 0.8, 1.6) });
      // Fins nuages effilés éclairés par en dessous
      for (let i = 0; i < 5; i++) {
        const y = h * entre(r, 0.38, 0.58);
        nappe(g, r() * w, y, w * entre(r, 0.18, 0.35), h * entre(r, 0.006, 0.014), "#ffb59a", entre(r, 0.25, 0.45));
      }
      // Dernière lueur du soleil couché, derrière les sommets
      halo(g, w * 0.68, h * 0.78, Math.max(w, h) * 0.45, "#ffc48a", 0.5);
      // Chaîne lointaine, pâle, puis sommets rosis par le couchant (faces à l'ombre bleutées)
      const tresLoin = montagnes(w, h * 0.7, h * 0.22, r, c.mobile ? 4 : 7);
      relief(g, tresLoin.pts, h, "#eab7b6", "#c48aa0", false);
      facettes(g, tresLoin, h * 0.8, "rgba(150,110,160,0.32)", "rgba(255,240,240,0.2)", true, r);
      brume(g, w, h * 0.7, h * 0.06, "#f6c6b8", 0.35);
      const loin = montagnes(w, h * 0.76, h * 0.2, r, c.mobile ? 3 : 5);
      relief(g, loin.pts, h, "#f8c9bd", "#b97c93", false);
      facettes(g, loin, h * 0.86, "rgba(108,78,138,0.5)", "rgba(255,248,246,0.4)", true, r);
      brume(g, w, h * 0.74, h * 0.05, "#ffd2c4", 0.35);

      // Vallon enneigé : forêt en lisière, clairière pour le village
      const mil = collines(w, h * 0.82, h * 0.03, r);
      relief(g, mil, h, "#e7cdd8", "#a98aa8");
      const centre = w * (c.mobile ? 0.52 : 0.6);
      const largeurVillage = (c.mobile ? 0.42 : 0.32) * w;
      const autreVillage = c.mobile ? -1 : w * 0.2;
      const dansVillage = (x: number) => Math.abs(x - centre) < largeurVillage / 2 || (autreVillage > 0 && Math.abs(x - autreVillage) < w * 0.07);
      for (let x = -20; x < w + 20; x += entre(r, 8, 18) * u) {
        if (r() < 0.2 || dansVillage(x)) continue;
        sapin(g, x, hauteurA(mil, x) + 4, entre(r, 26, 58) * u, "#3a1830", r, "#e9d3df");
      }
      // Église, maisons serrées autour, grand sapin sur la place, réverbères
      const ye = hauteurA(mil, centre) + 6 * u;
      eglise(g, centre, ye, uv, fenetres);
      const places = c.mobile ? [-0.45, -0.28, 0.32, 0.46] : [-0.46, -0.33, -0.2, 0.3, 0.42];
      for (const p of places) {
        const x = centre + p * largeurVillage;
        const L = entre(r, 24, 36) * uv;
        maison(g, x, hauteurA(mil, x) + 7 * uv, L, L * entre(r, 0.6, 0.95), uv, r, fenetres, cheminees);
      }
      if (autreVillage > 0)
        for (const p of [-0.05, 0.04]) {
          const x = autreVillage + p * w;
          const L = entre(r, 20, 28) * u;
          maison(g, x, hauteurA(mil, x) + 7 * u, L, L * 0.65, u, r, fenetres, cheminees);
        }
      // Grand sapin de la place, décoré
      const sx = centre - largeurVillage * 0.08;
      const sy = hauteurA(mil, sx) + 8 * uv;
      const sh = 64 * uv;
      halo(g, sx, sy - sh * 0.4, sh * 0.9, "#ffcf7a", 0.22);
      sapin(g, sx, sy, sh, "#1f4a2a", r, "#e9e2ea");
      sapinTete = { x: sx, y: sy - sh * 0.98 };
      for (let k = 0; k < (c.mobile ? 18 : 26); k++) {
        const f = Math.pow(r(), 0.8);
        const yy = sy - sh * 0.12 - (1 - f) * sh * 0.78;
        const larg = sh * 0.36 * f * 0.9;
        ampoules.push({ x: sx + entre(r, -1, 1) * larg, y: yy, c: choisir(r, ["#ff5a5a", "#ffd25a", "#7ab8ff", "#ffffff", "#ff9ad0"]), ph: r() * 6, f: entre(r, 1.2, 3.5) });
      }
      for (const lx of [centre - largeurVillage * 0.25, centre + largeurVillage * 0.18]) {
        const ly = hauteurA(mil, lx) + 8 * u;
        g.fillStyle = "#24101e";
        g.fillRect(lx - 1 * u, ly - 22 * u, 2 * u, 22 * u);
        halo(g, lx, ly - 23 * u, 26 * u, "#ffc878", 0.4);
        g.fillStyle = "#ffe2a8";
        g.fillRect(lx - 2.5 * u, ly - 26 * u, 5 * u, 5 * u);
        halo(g, lx, ly + 2 * u, 22 * u, "#ffbe78", 0.18);
      }

      // Étang gelé au pied du village : glace qui reflète le ciel et les lumières
      etang = { x: centre - largeurVillage * 0.05, y: h * 0.885, rx: Math.max(largeurVillage * 0.5, 120 * u), ry: h * 0.02 };
      g.save();
      g.beginPath();
      g.ellipse(etang.x, etang.y, etang.rx, etang.ry, 0, 0, Math.PI * 2);
      g.clip();
      const gl = g.createLinearGradient(0, etang.y - etang.ry, 0, etang.y + etang.ry);
      gl.addColorStop(0, "#f2b4a0");
      gl.addColorStop(0.5, "#c48aa6");
      gl.addColorStop(1, "#8e6a94");
      g.fillStyle = gl;
      g.fillRect(etang.x - etang.rx, etang.y - etang.ry, etang.rx * 2, etang.ry * 2);
      g.strokeStyle = "rgba(255,255,255,0.35)";
      g.lineWidth = 1;
      for (let k = 0; k < 9; k++) {
        const yy = etang.y + entre(r, -0.8, 0.8) * etang.ry;
        g.beginPath();
        g.moveTo(etang.x + entre(r, -1, 0) * etang.rx, yy);
        g.lineTo(etang.x + entre(r, 0, 1) * etang.rx, yy + entre(r, -1.5, 1.5));
        g.stroke();
      }
      // Ombre de la berge sur la glace
      const bord = g.createLinearGradient(0, etang.y - etang.ry, 0, etang.y - etang.ry * 0.2);
      bord.addColorStop(0, "rgba(90,50,90,0.45)");
      bord.addColorStop(1, "rgba(90,50,90,0)");
      g.fillStyle = bord;
      g.fillRect(etang.x - etang.rx, etang.y - etang.ry, etang.rx * 2, etang.ry);
      g.restore();
      g.strokeStyle = "rgba(255,245,250,0.8)";
      g.lineWidth = 2 * u;
      g.beginPath();
      g.ellipse(etang.x, etang.y, etang.rx, etang.ry, 0, Math.PI * 1.02, Math.PI * 1.98);
      g.stroke();
      for (const l of [...fenetres, { x: sx, y: sy - sh * 0.5, c: "#ffd25a", ph: 0, f: 0 }])
        if (Math.abs(l.x - etang.x) < etang.rx * 0.85) reflets.push({ ...l, y: etang.y - etang.ry * 0.4 + (etang.y - l.y) * 0.02 });

      // Premier plan : congère et grands sapins chargés de neige
      const pres = collines(w, h * 0.95, h * 0.03, r);
      relief(g, pres, h, "#fff5f3", "#dcc6d6");
      for (let i = 0; i < (c.mobile ? 40 : 90); i++) {
        const x = r() * w;
        paillettes.push({ x, y: hauteurA(pres, x) + Math.pow(r(), 1.5) * h * 0.06, ph: r() * 6, f: entre(r, 0.4, 1.2) });
      }
      // Grands sapins du premier plan (plus discrets sur téléphone)
      const k = c.mobile ? 0.55 : 1;
      for (const [x, hh] of c.mobile
        ? ([
            [-w * 0.04, 0.42],
            [w * 1.03, 0.46],
          ] as const)
        : ([
            [w * 0.02, 0.42],
            [w * 0.09, 0.3],
            [w * 0.95, 0.46],
            [w * 0.885, 0.28],
          ] as const))
        sapin(g, x, h * 1.01, h * hh * k, "#1e0815", r, "#f7eaf0");
      vignette(g, w, h, "#12020a", 0.55);
      grain(g, w, h, 0.06);
    },
    image(g, dt, t) {
      g.globalCompositeOperation = "lighter";
      // Étoiles qui scintillent
      for (const e of scintillent) {
        const a = Math.max(0, Math.sin(t * e.f + e.ph)) * 0.7;
        if (a > 0.05) halo(g, e.x, e.y, 5 * e.s, "#fff2f6", a);
      }
      // L'étoile du berger : éclat à quatre branches qui respire
      const eb = 0.75 + 0.25 * Math.sin(t * 1.3);
      halo(g, berger.x, berger.y, 26 * u, "#fff4e6", 0.35 * eb);
      g.strokeStyle = `rgba(255,246,236,${0.55 * eb})`;
      g.lineWidth = 1.2;
      g.beginPath();
      g.moveTo(berger.x - 16 * u * eb, berger.y);
      g.lineTo(berger.x + 16 * u * eb, berger.y);
      g.moveTo(berger.x, berger.y - 22 * u * eb);
      g.lineTo(berger.x, berger.y + 22 * u * eb);
      g.stroke();
      halo(g, berger.x, berger.y, 4 * u, "#ffffff", 1);
      // Étoile filante de temps en temps
      prochaineFilante -= dt;
      if (!filante && prochaineFilante <= 0) {
        const vers = r() < 0.5 ? 1 : -1;
        filante = { x: w * entre(r, 0.2, 0.8), y: h * entre(r, 0.05, 0.25), vx: vers * entre(r, 500, 750) * u, vy: entre(r, 160, 260) * u, vie: 0 };
      }
      if (filante) {
        filante.vie += dt;
        filante.x += filante.vx * dt;
        filante.y += filante.vy * dt;
        const a = Math.sin(Math.min(1, filante.vie / 0.9) * Math.PI);
        const d = g.createLinearGradient(filante.x, filante.y, filante.x - filante.vx * 0.18, filante.y - filante.vy * 0.18);
        d.addColorStop(0, `rgba(255,248,240,${0.9 * a})`);
        d.addColorStop(1, "rgba(255,248,240,0)");
        g.strokeStyle = d;
        g.lineWidth = 1.8 * u;
        g.beginPath();
        g.moveTo(filante.x, filante.y);
        g.lineTo(filante.x - filante.vx * 0.18, filante.y - filante.vy * 0.18);
        g.stroke();
        if (filante.vie > 0.9) {
          filante = null;
          prochaineFilante = entre(r, 14, 28);
        }
      }
      // Guirlandes du grand sapin et son étoile
      for (const b of ampoules) {
        const a = 0.45 + 0.55 * Math.max(0, Math.sin(t * b.f + b.ph));
        halo(g, b.x, b.y, 6 * u, b.c, 0.55 * a);
        g.fillStyle = rgba(b.c, a);
        g.fillRect(b.x - 1.2 * u, b.y - 1.2 * u, 2.4 * u, 2.4 * u);
      }
      const ps = 0.8 + 0.2 * Math.sin(t * 2.1);
      halo(g, sapinTete.x, sapinTete.y, 22 * u * ps, "#ffd76a", 0.6);
      g.fillStyle = "#fff0b0";
      g.beginPath();
      for (let k = 0; k < 10; k++) {
        const ang = -Math.PI / 2 + (k * Math.PI) / 5;
        const rr = (k % 2 ? 2.4 : 6) * u;
        g.lineTo(sapinTete.x + Math.cos(ang) * rr, sapinTete.y + Math.sin(ang) * rr);
      }
      g.fill();
      // Fenêtres : un feu de cheminée qui danse derrière certaines
      for (const f of fenetres)
        if (f.f) halo(g, f.x, f.y, 9 * u, "#ff9a3a", 0.18 * (0.5 + 0.5 * Math.sin(t * f.f + f.ph) * Math.sin(t * f.f * 0.7)));
      // Reflets étirés et tremblants sur la glace
      for (const l of reflets) {
        const a = 0.25 + 0.12 * Math.sin(t * 2 + l.ph);
        g.fillStyle = rgba(l.c, a);
        for (let k = 0; k < 4; k++) g.fillRect(l.x - (2 + Math.sin(t * 3 + k + l.ph) * 1.2) * u, l.y + k * 3.2 * u, (4 + Math.sin(t * 2.4 + k) * 2) * u, 1.4 * u);
      }
      // La neige du premier plan accroche la lumière
      for (const p of paillettes) {
        const a = Math.pow(Math.max(0, Math.sin(t * p.f + p.ph)), 12);
        if (a > 0.05) {
          g.globalAlpha = a;
          g.drawImage(etincelle.c, p.x - etincelle.t / 2, p.y - etincelle.t / 2);
          g.globalAlpha = 1;
        }
      }
      g.globalCompositeOperation = "source-over";
      // Fumée des cheminées : volutes qui montent et se défont
      prochaineFumee -= dt;
      if (prochaineFumee <= 0 && cheminees.length) {
        prochaineFumee = 0.3;
        const [x, y] = choisir(r, cheminees);
        fumee.push({ x, y, v: entre(r, 10, 16), a: 0.2, s: 3 * u, age: 0, ox: x });
      }
      for (let i = fumee.length - 1; i >= 0; i--) {
        const f = fumee[i];
        f.age += dt;
        f.y -= f.v * dt;
        f.x = f.ox + Math.sin(f.age * 0.9) * 4 * u + f.age * 5 * u * Champ.vent(t);
        f.s += 3.2 * u * dt;
        const a = f.a * Math.max(0, 1 - f.age / 6);
        if (a <= 0.005) fumee.splice(i, 1);
        else halo(g, f.x, f.y, f.s * 2.2, "#e8d6de", a);
      }
      neige.image(g, dt, t);
    },
  };
};

/* ======================================================================
   Halloween : lune des moissons, brume qui rampe, manoir et cimetière ;
   des feuilles mortes tourbillonnent, les citrouilles vacillent.
   ====================================================================== */
export const halloween: CreerScene = (c) => {
  const { w, h, r, u } = c;
  const lune = { x: w * (c.mobile ? 0.72 : 0.8), y: h * 0.27, r: Math.min(w, h) * (c.mobile ? 0.16 : 0.12) };
  const citrouilles: [number, number, number][] = [];
  const feuilles = new Champ(
    {
      n: nb(c, 55),
      sens: 1,
      vitesse: [28, 70],
      echelle: [0.3, 1],
      alpha: [0.55, 0.95],
      vent: 60,
      balance: 30,
      rotation: 2.2,
      flip: true,
      sprite: (z, rr) => {
        const col = choisir(rr, ["#c8541c", "#e07b22", "#8e3414", "#b8862a", "#6b2a12"]);
        return z > 0.88 ? spriteFlou(22, formeFeuille, 5, col) : sprite(22, (g, s) => ((g.fillStyle = col), formeFeuille(g, s)));
      },
    },
    w,
    h,
    r,
  );
  // Nuages fins qui passent devant la lune
  const nuages = Array.from({ length: 4 }, (_, i) => ({ x: r() * w, y: lune.y + entre(r, -1.2, 1.4) * lune.r, l: entre(r, 1.6, 3) * lune.r, v: entre(r, 6, 14) * (i % 2 ? 1 : 0.7) }));
  const brumes = Array.from({ length: 3 }, (_, i) => ({ y: h * (0.8 + i * 0.07), dec: r() * w, v: (8 + i * 6) * (i % 2 ? -1 : 1) }));

  return {
    fond(g) {
      ciel(g, w, h, [
        [0, "#0d0418"],
        [0.35, "#2a0c34"],
        [0.6, "#5c1d3a"],
        [0.76, "#a7451f"],
        [0.86, "#f08a2c"],
      ]);
      etoiles(g, w, h * 0.55, Math.round((w * h) / 6000), r, "#fff1dd");
      halo(g, lune.x, lune.y, lune.r * 4.5, "#ffb15a", 0.35);
      halo(g, lune.x, lune.y, lune.r * 1.8, "#ffd9a0", 0.5);
      const d = g.createRadialGradient(lune.x - lune.r * 0.3, lune.y - lune.r * 0.3, lune.r * 0.1, lune.x, lune.y, lune.r);
      d.addColorStop(0, "#fff0c9");
      d.addColorStop(0.7, "#ffcf86");
      d.addColorStop(1, "#f3a556");
      g.fillStyle = d;
      g.beginPath();
      g.arc(lune.x, lune.y, lune.r, 0, Math.PI * 2);
      g.fill();
      // Mers et cratères
      g.save();
      g.clip();
      for (let i = 0; i < 9; i++) {
        const a = r() * Math.PI * 2;
        const dd = r() * lune.r * 0.75;
        g.fillStyle = rgba("#c97a3a", entre(r, 0.12, 0.28));
        g.beginPath();
        g.ellipse(lune.x + Math.cos(a) * dd, lune.y + Math.sin(a) * dd, lune.r * entre(r, 0.08, 0.3), lune.r * entre(r, 0.06, 0.22), r() * 3, 0, Math.PI * 2);
        g.fill();
      }
      g.restore();
      // Collines lointaines, arbres morts
      const loin = collines(w, h * 0.74, h * 0.05, r);
      relief(g, loin, h, "#3b1534", "#26081e");
      for (let x = 0; x < w; x += entre(r, 60, 140) * u) arbre(g, x, hauteurA(loin, x) + 3, entre(r, 50, 90) * u, "#2a0b24", r, true);
      // Manoir sur la colline
      const mx = w * (c.mobile ? 0.25 : 0.2);
      const my = hauteurA(loin, mx) + 4;
      const s = u * (c.mobile ? 0.8 : 1);
      g.fillStyle = "#1c0619";
      g.fillRect(mx - 70 * s, my - 60 * s, 140 * s, 60 * s);
      g.fillRect(mx - 95 * s, my - 95 * s, 30 * s, 95 * s);
      g.fillRect(mx + 50 * s, my - 120 * s, 26 * s, 120 * s);
      for (const [tx, th, tl] of [
        [mx - 80, 95, 34],
        [mx + 63, 120, 32],
        [mx, 60, 150],
      ] as const) {
        g.beginPath();
        g.moveTo(mx + (tx - mx) * s - (tl / 2) * s, my - th * s);
        g.lineTo(mx + (tx - mx) * s, my - th * s - tl * 0.9 * s);
        g.lineTo(mx + (tx - mx) * s + (tl / 2) * s, my - th * s);
        g.fill();
      }
      for (const [fx, fy] of [
        [-30, -38],
        [22, -38],
        [-82, -70],
        [60, -95],
      ] as const) {
        const allume = r() < 0.55;
        if (allume) halo(g, mx + fx * s, my + fy * s, 16 * s, "#ffbf3a", 0.6);
        g.fillStyle = allume ? "#ffd45c" : "#3a1430";
        g.fillRect(mx + fx * s - 4 * s, my + fy * s - 6 * s, 8 * s, 12 * s);
      }
      // Cimetière au premier plan
      const sol = collines(w, h * 0.93, h * 0.025, r);
      relief(g, sol, h, "#1a0716", "#0b0209");
      for (let i = 0; i < (c.mobile ? 6 : 12); i++) {
        const x = r() * w;
        const y = hauteurA(sol, x) + 6 * u;
        const tw = entre(r, 14, 24) * u;
        const th = tw * entre(r, 1.1, 1.6);
        g.fillStyle = "#12040f";
        g.save();
        g.translate(x, y);
        g.rotate(entre(r, -0.12, 0.12));
        if (r() < 0.35) {
          g.fillRect(-2.5 * u, -th * 1.3, 5 * u, th * 1.3);
          g.fillRect(-tw * 0.45, -th * 1.05, tw * 0.9, 5 * u);
        } else {
          g.beginPath();
          g.moveTo(-tw / 2, 0);
          g.lineTo(-tw / 2, -th + tw / 2);
          g.arc(0, -th + tw / 2, tw / 2, Math.PI, 0);
          g.lineTo(tw / 2, 0);
          g.fill();
        }
        g.restore();
      }
      for (let i = 0; i < (c.mobile ? 3 : 5); i++) {
        const x = (i % 2 ? w * entre(r, 0.78, 0.97) : w * entre(r, 0.03, 0.22)) + 0;
        citrouilles.push([x, hauteurA(sol, x) + 10 * u, entre(r, 13, 22) * u]);
      }
      for (const [x, y, s2] of citrouilles) {
        g.fillStyle = "#d8661c";
        for (const k of [-0.55, 0.55, 0]) {
          g.beginPath();
          g.ellipse(x + k * s2 * 0.6, y, s2 * 0.62, s2 * 0.8, 0, 0, Math.PI * 2);
          g.fill();
        }
        g.fillStyle = "rgba(90,30,0,0.35)";
        g.fillRect(x - 1 * u, y - s2 * 0.8, 2 * u, s2 * 1.6);
        g.fillStyle = "#3b2a10";
        g.fillRect(x - 1.5 * u, y - s2 * 1.05, 3 * u, s2 * 0.3);
      }
      vignette(g, w, h, "#05010a", 0.6);
      grain(g, w, h, 0.07);
    },
    image(g, dt, t) {
      for (const n of nuages) {
        n.x += n.v * dt;
        if (n.x - n.l > w) n.x = -n.l * 1.2;
        nappe(g, n.x, n.y, n.l, n.l * 0.08, "#2a1030", 0.7);
        nappe(g, n.x + n.l * 0.3, n.y - n.l * 0.04, n.l * 0.6, n.l * 0.05, "#3c1a40", 0.45);
      }
      // Citrouilles : bougie qui vacille derrière les yeux
      for (const [x, y, s] of citrouilles) {
        const f = 0.65 + 0.25 * Math.sin(t * 11 + x) * Math.sin(t * 7.3 + y);
        halo(g, x, y, s * 2.6, "#ff9a2a", 0.32 * f);
        g.fillStyle = rgba("#ffd25a", 0.85 * f + 0.15);
        g.beginPath();
        g.moveTo(x - s * 0.45, y - s * 0.2);
        g.lineTo(x - s * 0.2, y - s * 0.38);
        g.lineTo(x - s * 0.15, y - s * 0.1);
        g.moveTo(x + s * 0.45, y - s * 0.2);
        g.lineTo(x + s * 0.2, y - s * 0.38);
        g.lineTo(x + s * 0.15, y - s * 0.1);
        g.fill();
        g.beginPath();
        g.moveTo(x - s * 0.45, y + s * 0.2);
        for (let k = 0; k <= 6; k++) g.lineTo(x - s * 0.45 + (k * s * 0.9) / 6, y + s * (k % 2 ? 0.28 : 0.42));
        g.lineTo(x + s * 0.45, y + s * 0.2);
        g.quadraticCurveTo(x, y + s * 0.62, x - s * 0.45, y + s * 0.2);
        g.fill();
      }
      // Brume qui rampe entre les tombes
      for (const b of brumes) {
        b.dec += b.v * dt;
        for (let k = -1; k <= 1; k++) {
          const x = (((b.dec % w) + w) % w) + k * w;
          nappe(g, x + w * 0.25, b.y, w * 0.3, h * 0.05, "#7a5a86", 0.22);
          nappe(g, x + w * 0.72, b.y + h * 0.012, w * 0.22, h * 0.04, "#8a6a96", 0.18);
        }
      }
      feuilles.image(g, dt, t);
    },
  };
};

/* ======================================================================
   Saint-Valentin : roseraie au soir, lumières floues comme sur une photo
   prise à pleine ouverture, pétales de rose qui tombent en tournoyant.
   ====================================================================== */
export const saintValentin: CreerScene = (c) => {
  const { w, h, r, u } = c;
  const bokeh = Array.from({ length: c.mobile ? 9 : 18 }, () => ({
    x: r() < 0.5 ? entre(r, 0, 0.22) * w : entre(r, 0.78, 1) * w,
    y: entre(r, 0.35, 0.9) * h,
    r: entre(r, 14, 46) * u,
    c: choisir(r, ["#ffc2d4", "#ffd9a6", "#ff8fb1", "#ffe8f0"]),
    ph: r() * 6,
    v: entre(r, -4, 4),
  }));
  const petales = new Champ(
    {
      n: nb(c, 70),
      sens: 1,
      vitesse: [26, 60],
      echelle: [0.3, 1],
      alpha: [0.6, 0.95],
      vent: 40,
      balance: 26,
      rotation: 1.6,
      flip: true,
      sprite: (z, rr) => {
        const col = choisir(rr, ["#c8133f", "#e0365e", "#a80d33", "#f1789a", "#ffffff"]);
        return z > 0.86 ? spriteFlou(30, formePetale, 5, col) : sprite(30, (g, s) => ((g.fillStyle = col), formePetale(g, s)));
      },
    },
    w,
    h,
    r,
  );
  const coeurs = new Champ(
    { n: nb(c, 10), sens: -1, vitesse: [12, 22], echelle: [0.5, 1.2], alpha: [0.15, 0.4], balance: 30, sprite: () => spriteFlou(30, formeCoeur, 6, "#ff9fbe") },
    w,
    h,
    r,
  );
  return {
    fond(g) {
      ciel(g, w, h, [
        [0, "#2a0619"],
        [0.4, "#6a1440"],
        [0.7, "#b8406c"],
        [0.86, "#f08aa3"],
        [1, "#ffc6c2"],
      ]);
      halo(g, w * 0.3, h * 0.88, Math.max(w, h) * 0.5, "#ffb38a", 0.35);
      // Toits lointains, très pâles (brume rose)
      const loin = crete(w, h * 0.8, h * 0.03, 0.35, r, 14);
      g.fillStyle = rgba("#9c3e66", 0.55);
      g.beginPath();
      g.moveTo(0, h);
      let x = 0;
      while (x < w) {
        const lw = entre(r, 30, 80) * u;
        const ly = hauteurA(loin, x) - entre(r, 0, 40) * u;
        g.lineTo(x, ly);
        g.lineTo(x + lw, ly);
        if (r() < 0.3) {
          g.lineTo(x + lw, ly - 14 * u);
          g.lineTo(x + lw + 6 * u, ly - 14 * u);
          g.lineTo(x + lw + 6 * u, ly);
        }
        x += lw;
      }
      g.lineTo(w, h);
      g.fill();
      brume(g, w, h * 0.82, h * 0.06, "#ffc3cf", 0.4);
      // Rosiers au premier plan, roses épanouies
      const sol = collines(w, h * 0.94, h * 0.03, r);
      relief(g, sol, h, "#3e0a24", "#1d0412");
      for (let i = 0; i < (c.mobile ? 16 : 34); i++) {
        const bx = r() * w;
        if (bx > w * 0.25 && bx < w * 0.75 && r() < 0.7) continue;
        const by = hauteurA(sol, bx);
        g.fillStyle = "#2a0618";
        g.beginPath();
        g.ellipse(bx, by, entre(r, 30, 60) * u, entre(r, 20, 40) * u, 0, Math.PI, 0);
        g.fill();
        for (let k = 0; k < 3; k++) {
          const rx = bx + entre(r, -30, 30) * u;
          const ry = by - entre(r, 8, 34) * u;
          const rs = entre(r, 5, 9) * u;
          g.fillStyle = choisir(r, ["#b0123e", "#d6315a", "#8c0b2e"]);
          g.beginPath();
          g.arc(rx, ry, rs, 0, Math.PI * 2);
          g.fill();
          g.strokeStyle = "rgba(60,0,20,0.6)";
          g.lineWidth = 1;
          g.beginPath();
          g.arc(rx, ry, rs * 0.55, 0.5, 5.5);
          g.stroke();
        }
      }
      vignette(g, w, h, "#1a0310", 0.5);
      grain(g, w, h, 0.05);
    },
    image(g, dt, t) {
      g.globalCompositeOperation = "lighter";
      for (const b of bokeh) {
        b.x += b.v * dt;
        const a = 0.1 + 0.06 * Math.sin(t * 0.6 + b.ph);
        const d = g.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r);
        d.addColorStop(0, rgba(b.c, a * 0.7));
        d.addColorStop(0.82, rgba(b.c, a));
        d.addColorStop(1, rgba(b.c, 0));
        g.fillStyle = d;
        g.fillRect(b.x - b.r, b.y - b.r, b.r * 2, b.r * 2);
      }
      g.globalCompositeOperation = "source-over";
      coeurs.image(g, dt, t);
      petales.image(g, dt, t);
    },
  };
};

/* ======================================================================
   Poisson d'avril : sous la mer. Rayons de soleil qui ondulent depuis la
   surface, algues qui se balancent, bulles, et un banc de poissons qui
   traverse de temps en temps.
   ====================================================================== */
export const poissonAvril: CreerScene = (c) => {
  const { w, h, r, u } = c;
  const algues = Array.from({ length: c.mobile ? 10 : 22 }, () => ({
    x: r() * w,
    h: entre(r, 0.12, 0.3) * h,
    ph: r() * 6,
    c: choisir(r, ["#0f5a4a", "#1d7a52", "#2c6b3a", "#0b4a44"]),
    ep: entre(r, 5, 11) * u,
  }));
  const bulles = new Champ(
    {
      n: nb(c, 70),
      sens: -1,
      vitesse: [30, 75],
      echelle: [0.25, 1],
      alpha: [0.35, 0.8],
      balance: 10,
      sprite: (z) =>
        sprite(18, (g, s) => {
          g.strokeStyle = "rgba(230,255,255,0.9)";
          g.lineWidth = 1.4;
          g.beginPath();
          g.arc(0, 0, s / 2 - 1, 0, Math.PI * 2);
          g.stroke();
          g.fillStyle = "rgba(230,255,255,0.18)";
          g.fill();
          g.fillStyle = "rgba(255,255,255,0.9)";
          g.beginPath();
          g.arc(-s * 0.18, -s * 0.18, s * 0.1 + z, 0, Math.PI * 2);
          g.fill();
        }),
    },
    w,
    h,
    r,
  );
  const plancton = new Champ({ n: nb(c, 60), sens: 0, vitesse: [0, 0], echelle: [0.3, 1], alpha: [0.2, 0.55], scintille: 0.5, sprite: () => point("#dffcff", 2.5, 0.4) }, w, h, r);
  let banc: { x: number; y: number; v: number; poissons: [number, number, number][] } | null = null;
  let prochainBanc = 4;

  return {
    fond(g) {
      ciel(g, w, h, [
        [0, "#2fb3c3"],
        [0.25, "#11808f"],
        [0.55, "#0a5868"],
        [0.8, "#063b4a"],
        [1, "#03222c"],
      ]);
      // Surface vue d'en dessous : lignes de lumière ondulées
      g.globalCompositeOperation = "lighter";
      for (let i = 0; i < 26; i++) {
        const y = Math.pow(r(), 2.2) * h * 0.22;
        const x0 = r() * w;
        const l = entre(r, 60, 200) * u;
        g.strokeStyle = rgba("#c8fbff", 0.08 * (1 - y / (h * 0.22)) + 0.02);
        g.lineWidth = entre(r, 1, 2.5);
        g.beginPath();
        for (let x = 0; x <= l; x += 6) g.lineTo(x0 + x, y + Math.sin((x / l) * Math.PI * 2 + i) * 4 * u);
        g.stroke();
      }
      g.globalCompositeOperation = "source-over";
      // Rochers lointains, bleuis par l'eau
      const loin = crete(w, h * 0.82, h * 0.08, 0.6, r, 10);
      relief(g, loin, h, "#0b5262", "#063644");
      // Récif : coraux branchus (couleurs éteintes par la profondeur)
      const sol = collines(w, h * 0.93, h * 0.025, r);
      for (let i = 0; i < (c.mobile ? 5 : 10); i++) {
        const x = r() * w;
        arbre(g, x, hauteurA(sol, x) + 6, entre(r, 40, 90) * u, choisir(r, ["#a3525e", "#b0704a", "#7a4f7e", "#c17f6a"]), r, true);
      }
      relief(g, sol, h, "#c3a876", "#5e5038");
      g.fillStyle = "rgba(255,240,200,0.25)";
      for (let i = 0; i < 120; i++) {
        const x = r() * w;
        g.fillRect(x, hauteurA(sol, x) + r() * h * 0.06, 1.5, 1);
      }
      // Coquillages et étoile de mer
      for (let i = 0; i < (c.mobile ? 2 : 4); i++) {
        const x = r() * w;
        const y = hauteurA(sol, x) + entre(r, 10, 30) * u;
        g.save();
        g.translate(x, y);
        g.rotate(r() * 6);
        g.fillStyle = "#e07a4a";
        g.beginPath();
        for (let k = 0; k < 10; k++) {
          const a = (k * Math.PI) / 5;
          const rr = (k % 2 ? 4 : 11) * u;
          g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
        }
        g.fill();
        g.restore();
      }
      vignette(g, w, h, "#01141a", 0.55);
      grain(g, w, h, 0.05);
    },
    image(g, dt, t) {
      // Rayons de soleil depuis la surface
      g.globalCompositeOperation = "lighter";
      for (let i = 0; i < 7; i++) {
        const x = ((i + 0.5) / 7) * w + Math.sin(t * 0.25 + i * 1.7) * 40 * u;
        const l = (40 + 30 * Math.sin(i * 2.3)) * u;
        const a = 0.05 + 0.035 * Math.sin(t * 0.5 + i);
        const d = g.createLinearGradient(0, 0, 0, h * 0.85);
        d.addColorStop(0, rgba("#d9fdff", a));
        d.addColorStop(1, rgba("#d9fdff", 0));
        g.fillStyle = d;
        g.beginPath();
        g.moveTo(x - l * 0.4, 0);
        g.lineTo(x + l * 0.4, 0);
        g.lineTo(x + l * 1.6 + 60 * u, h * 0.85);
        g.lineTo(x - l * 0.2 + 60 * u, h * 0.85);
        g.fill();
      }
      g.globalCompositeOperation = "source-over";
      // Algues
      // Algues : rubans qui s'affinent, ondulent avec le courant
      for (const a of algues) {
        const seg = 10;
        const gauche: [number, number][] = [];
        const droite: [number, number][] = [];
        for (let k = 0; k <= seg; k++) {
          const f = k / seg;
          const x = a.x + Math.sin(t * 0.9 + a.ph + f * 2.4) * 18 * u * f + Math.sin(f * 7 + a.ph) * 3 * u;
          const y = h + 10 - a.h * f;
          const e = a.ep * (1 - f * 0.8) * (0.8 + 0.4 * Math.sin(f * 9 + a.ph));
          gauche.push([x - e, y]);
          droite.push([x + e, y]);
        }
        g.fillStyle = a.c;
        g.beginPath();
        gauche.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
        for (let i = droite.length - 1; i >= 0; i--) g.lineTo(droite[i][0], droite[i][1]);
        g.fill();
      }
      // Banc de poissons
      prochainBanc -= dt;
      if (!banc && prochainBanc <= 0) {
        const dir = r() < 0.5 ? 1 : -1;
        banc = { x: dir > 0 ? -200 * u : w + 200 * u, y: entre(r, 0.35, 0.7) * h, v: dir * entre(r, 50, 80) * u, poissons: Array.from({ length: c.mobile ? 9 : 16 }, () => [entre(r, -120, 120) * u, entre(r, -40, 40) * u, r() * 6]) };
      }
      if (banc) {
        banc.x += banc.v * dt;
        const dir = Math.sign(banc.v);
        g.fillStyle = "rgba(8,48,60,0.75)";
        for (const [px, py, ph] of banc.poissons) {
          const x = banc.x + px + Math.sin(t * 1.3 + ph) * 6 * u;
          const y = banc.y + py + Math.sin(t * 1.7 + ph) * 5 * u;
          const s = 9 * u;
          g.beginPath();
          g.ellipse(x, y, s, s * 0.38, 0, 0, Math.PI * 2);
          g.moveTo(x - dir * s * 0.8, y);
          g.lineTo(x - dir * s * 1.5, y - s * 0.45 * (1 + 0.3 * Math.sin(t * 9 + ph)));
          g.lineTo(x - dir * s * 1.5, y + s * 0.45);
          g.fill();
        }
        if ((dir > 0 && banc.x > w + 260 * u) || (dir < 0 && banc.x < -260 * u)) {
          banc = null;
          prochainBanc = entre(r, 14, 26);
        }
      }
      plancton.image(g, dt, t);
      bulles.image(g, dt, t);
    },
  };
};

/* ======================================================================
   Pâques : matin de printemps. Cumulus, clocher au loin, prairie fleurie
   où se cachent des œufs ; des pétales de cerisier volent.
   ====================================================================== */
function cumulus(g: G, x: number, y: number, l: number, r: Rng, ombre: string) {
  // Base plate ombrée, puis des bosses de tailles et hauteurs variées, éclairées par le haut à gauche
  const bosses: [number, number, number][] = [];
  const n = 12 + Math.floor(r() * 6);
  for (let k = 0; k < n; k++) {
    const f = 0.12 + 0.76 * r();
    const bx = x + (f - 0.5) * l;
    const centre = 1 - Math.abs(f - 0.5) * 1.6;
    const br = l * entre(r, 0.08, 0.16) * (0.5 + centre);
    bosses.push([bx, y - br * entre(r, 0.4, 1.1) * centre, br]);
  }
  bosses.sort((a, b2) => a[1] - b2[1]);
  g.fillStyle = rgba(ombre, 0.55);
  g.beginPath();
  g.ellipse(x, y, l * 0.48, l * 0.06, 0, 0, Math.PI * 2);
  g.fill();
  for (const [bx, by, br] of bosses) {
    const d = g.createRadialGradient(bx - br * 0.35, by - br * 0.45, br * 0.1, bx, by, br * 1.05);
    d.addColorStop(0, "rgba(255,255,255,1)");
    d.addColorStop(0.55, "rgba(246,250,255,0.97)");
    d.addColorStop(0.9, rgba(ombre, 0.9));
    d.addColorStop(1, rgba(ombre, 0));
    g.fillStyle = d;
    g.beginPath();
    g.arc(bx, by, br * 1.05, 0, Math.PI * 2);
    g.fill();
  }
}

export const paques: CreerScene = (c) => {
  const { w, h, r, u } = c;
  const petales = new Champ(
    {
      n: nb(c, 60),
      sens: 1,
      vitesse: [18, 45],
      echelle: [0.3, 1],
      alpha: [0.6, 0.95],
      vent: 55,
      balance: 30,
      rotation: 1.4,
      flip: true,
      sprite: (z, rr) => {
        const col = choisir(rr, ["#ffd1e0", "#ffffff", "#ffb7cf", "#fff0f5"]);
        return z > 0.86 ? spriteFlou(16, formePetale, 3.5, col) : sprite(16, (g, s) => ((g.fillStyle = col), formePetale(g, s)));
      },
    },
    w,
    h,
    r,
  );
  const papillons = Array.from({ length: c.mobile ? 2 : 3 }, (_, i) => ({ x: r() * w, y: entre(r, 0.55, 0.85) * h, ph: r() * 6, c: ["#ffd34d", "#ffffff", "#8fc8ff"][i % 3], v: entre(r, 18, 30) * u }));
  // Nuages pré-rendus une fois, puis déplacés lentement
  const nuages = Array.from({ length: c.mobile ? 3 : 5 }, () => {
    const l = entre(r, 140, 300) * u;
    const cv = document.createElement("canvas");
    cv.width = Math.ceil(l * 1.6);
    cv.height = Math.ceil(l * 0.7);
    const cg = cv.getContext("2d")!;
    cumulus(cg, cv.width / 2, cv.height * 0.75, l, r, "#c9dcef");
    plafonner(cg, 0.3, 0.14);
    return { x: r() * w, y: entre(r, 0.12, 0.42) * h, l, v: entre(r, 3, 7) * u, cv };
  });
  return {
    fond(g) {
      ciel(g, w, h, [
        [0, "#174f7c"],
        [0.4, "#3d83b6"],
        [0.66, "#8cc3df"],
        [0.8, "#e8f0cf"],
      ]);
      halo(g, w * 0.12, h * 0.08, Math.max(w, h) * 0.55, "#fff3c4", 0.45);
      // Collines en couches, de plus en plus nettes et vertes
      const couches = [
        { base: 0.72, amp: 0.05, haut: "#8fbf8c", bas: "#7aa877" },
        { base: 0.8, amp: 0.045, haut: "#6fa858", bas: "#4f8a3c" },
        { base: 0.9, amp: 0.035, haut: "#5c9a3a", bas: "#2f6a22" },
      ];
      couches.forEach((k, i) => {
        const pts = collines(w, h * k.base, h * k.amp, r);
        relief(g, pts, h, k.haut, k.bas);
        if (i === 0) {
          // Clocher (les cloches sont revenues de Rome)
          const cx = w * (c.mobile ? 0.72 : 0.64);
          const cy = hauteurA(pts, cx) + 3;
          g.fillStyle = "#6b8e7a";
          g.fillRect(cx - 26 * u, cy - 26 * u, 52 * u, 26 * u);
          g.fillRect(cx - 8 * u, cy - 62 * u, 16 * u, 40 * u);
          g.beginPath();
          g.moveTo(cx - 10 * u, cy - 62 * u);
          g.lineTo(cx, cy - 92 * u);
          g.lineTo(cx + 10 * u, cy - 62 * u);
          g.fill();
          for (let t = 0; t < 14; t++) {
            const x = r() * w;
            g.fillStyle = "#7fa98a";
            g.beginPath();
            g.arc(x, hauteurA(pts, x) - 6 * u, entre(r, 8, 16) * u, 0, Math.PI * 2);
            g.fill();
          }
        }
        if (i === 1)
          for (let t = 0; t < (c.mobile ? 6 : 12); t++) {
            const x = r() * w;
            arbre(g, x, hauteurA(pts, x) + 4, entre(r, 40, 70) * u, "#3f7a35", r);
          }
        if (i === 2) {
          // Fleurs des prés
          for (let f = 0; f < (c.mobile ? 160 : 380); f++) {
            const x = r() * w;
            const y = hauteurA(pts, x) + Math.pow(r(), 0.7) * (h - hauteurA(pts, x));
            const p = (y - h * 0.86) / (h * 0.14);
            g.fillStyle = choisir(r, ["#ffffff", "#ffe066", "#ff9ec4", "#c7a8ff"]);
            g.beginPath();
            g.arc(x, y, (1 + p * 2.4) * u, 0, Math.PI * 2);
            g.fill();
          }
          // Œufs cachés dans l'herbe
          for (let e = 0; e < (c.mobile ? 3 : 6); e++) {
            const x = e % 2 ? w * entre(r, 0.75, 0.97) : w * entre(r, 0.03, 0.25);
            const y = h * entre(r, 0.93, 0.98);
            const s = entre(r, 9, 14) * u;
            const col = choisir(r, ["#ff8fb8", "#7fc8ff", "#ffd24d", "#b78aff", "#7fe0a8"]);
            g.save();
            g.translate(x, y);
            g.rotate(entre(r, -0.4, 0.4));
            g.fillStyle = col;
            g.beginPath();
            g.ellipse(0, 0, s * 0.72, s, 0, 0, Math.PI * 2);
            g.fill();
            g.clip();
            g.fillStyle = "rgba(255,255,255,0.75)";
            g.fillRect(-s, -s * 0.2, s * 2, s * 0.18);
            g.fillStyle = mix(col, "#000000", 0.25);
            for (let k = -2; k <= 2; k++) {
              g.beginPath();
              g.arc(k * s * 0.35, s * 0.35, s * 0.08, 0, Math.PI * 2);
              g.fill();
            }
            g.fillStyle = "rgba(255,255,255,0.5)";
            g.beginPath();
            g.ellipse(-s * 0.25, -s * 0.45, s * 0.15, s * 0.25, -0.4, 0, Math.PI * 2);
            g.fill();
            g.restore();
          }
          // Brins d'herbe au tout premier plan
          g.strokeStyle = "#2a5e1e";
          g.lineWidth = 1.6 * u;
          for (let b = 0; b < (c.mobile ? 120 : 260); b++) {
            const x = r() * w;
            const l = entre(r, 10, 26) * u;
            g.beginPath();
            g.moveTo(x, h + 2);
            g.quadraticCurveTo(x + entre(r, -4, 4) * u, h - l * 0.6, x + entre(r, -8, 8) * u, h - l);
            g.stroke();
          }
        }
      });
      vignette(g, w, h, "#0e2a14", 0.3);
      grain(g, w, h, 0.04);
    },
    image(g, dt, t) {
      for (const n of nuages) {
        n.x += n.v * dt;
        if (n.x - n.cv.width / 2 > w) n.x = -n.cv.width / 2;
        g.drawImage(n.cv, n.x - n.cv.width / 2, n.y - n.cv.height * 0.75);
      }
      petales.image(g, dt, t);
      for (const p of papillons) {
        p.x += p.v * dt;
        if (p.x > w + 30) p.x = -30;
        const y = p.y + Math.sin(t * 1.4 + p.ph) * 22 * u;
        const b = Math.abs(Math.sin(t * 14 + p.ph));
        g.fillStyle = p.c;
        g.beginPath();
        g.ellipse(p.x - 5 * u * b, y, 6 * u * b + 1, 5 * u, -0.5, 0, Math.PI * 2);
        g.ellipse(p.x + 5 * u * b, y, 6 * u * b + 1, 5 * u, 0.5, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = "#3a2a18";
        g.fillRect(p.x - 0.8 * u, y - 4 * u, 1.6 * u, 8 * u);
      }
    },
  };
};

/* ======================================================================
   1er mai : sous-bois. Troncs dans la brume, rais de lumière, muguet au
   premier plan ; du pollen flotte dans la lumière.
   ====================================================================== */
function muguet(g: G, x: number, y: number, s: number, r: Rng) {
  // Deux grandes feuilles
  g.fillStyle = "#2f8a4c";
  for (const k of [-1, 1]) {
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + k * s * 0.55, y - s * 0.7, x + k * s * 0.12, y - s * 1.35);
    g.quadraticCurveTo(x + k * s * 0.05, y - s * 0.6, x, y);
    g.fill();
  }
  g.fillStyle = "#1f6a38";
  g.beginPath();
  g.moveTo(x, y);
  g.quadraticCurveTo(x + s * 0.3, y - s * 0.5, x + s * 0.06, y - s * 1.15);
  g.quadraticCurveTo(x + s * 0.12, y - s * 0.5, x, y);
  g.fill();
  // Hampe arquée et clochettes
  g.strokeStyle = "#4f9a52";
  g.lineWidth = Math.max(1, s * 0.03);
  const hx = x - s * 0.12;
  g.beginPath();
  g.moveTo(hx, y);
  g.quadraticCurveTo(hx - s * 0.05, y - s * 1.1, hx - s * 0.55, y - s * 0.95);
  g.stroke();
  const n = 5 + Math.floor(r() * 3);
  for (let k = 0; k < n; k++) {
    const t = 0.25 + (k / n) * 0.75;
    const bx = hx + (1 - t) * (1 - t) * 0 + 2 * (1 - t) * t * (-s * 0.05) + t * t * (-s * 0.55);
    const by = y + (1 - t) * (1 - t) * 0 + 2 * (1 - t) * t * (-s * 1.1) + t * t * (-s * 0.95);
    const cs = s * (0.07 - k * 0.004);
    g.beginPath();
    g.moveTo(bx, by);
    g.lineTo(bx, by + cs * 1.2);
    g.stroke();
    g.fillStyle = "#fbfff4";
    g.beginPath();
    g.moveTo(bx - cs, by + cs * 2.2);
    g.quadraticCurveTo(bx - cs, by + cs * 0.6, bx, by + cs * 0.6);
    g.quadraticCurveTo(bx + cs, by + cs * 0.6, bx + cs, by + cs * 2.2);
    for (let d = 0; d <= 4; d++) g.lineTo(bx + cs - (d * cs * 2) / 4, by + cs * (d % 2 ? 2.0 : 2.4));
    g.fill();
  }
}

export const premierMai: CreerScene = (c) => {
  const { w, h, r, u } = c;
  const touffes: [number, number, number][] = [];
  const pollen = new Champ(
    { n: nb(c, 80), sens: 0, vitesse: [0, 0], echelle: [0.3, 1.1], alpha: [0.25, 0.8], scintille: 0.7, fusion: "lighter", sprite: (z) => point(z > 0.85 ? "#fff6c8" : "#f6ffd0", z > 0.85 ? 8 : 3, z > 0.85 ? 0.1 : 0.4) },
    w,
    h,
    r,
  );
  const clochettes = new Champ(
    {
      n: nb(c, 14),
      sens: 1,
      vitesse: [20, 40],
      echelle: [0.5, 1],
      alpha: [0.7, 0.95],
      vent: 30,
      balance: 20,
      rotation: 1,
      sprite: () =>
        sprite(16, (g, s) => {
          g.fillStyle = "#fbfff4";
          g.beginPath();
          g.moveTo(-s * 0.35, s * 0.25);
          g.quadraticCurveTo(-s * 0.35, -s * 0.35, 0, -s * 0.35);
          g.quadraticCurveTo(s * 0.35, -s * 0.35, s * 0.35, s * 0.25);
          g.lineTo(-s * 0.35, s * 0.25);
          g.fill();
        }),
    },
    w,
    h,
    r,
  );
  return {
    fond(g) {
      ciel(g, w, h, [
        [0, "#082c19"],
        [0.35, "#14502f"],
        [0.6, "#2f7a48"],
        [0.82, "#1d5533"],
        [1, "#0a2a17"],
      ]);
      halo(g, w * 0.78, h * 0.12, Math.max(w, h) * 0.55, "#e9ffb0", 0.3);
      // Troncs en trois profondeurs (les plus loin pâlis par la brume), légèrement penchés et effilés
      for (const [n, ton, epais, a] of [
        [c.mobile ? 5 : 11, "#4f8a63", [5, 11], 0.55],
        [c.mobile ? 3 : 7, "#2a5a40", [10, 20], 0.85],
        [c.mobile ? 2 : 4, "#0e2b1c", [24, 44], 1],
      ] as const) {
        for (let i = 0; i < n; i++) {
          const x = r() * w;
          const e = entre(r, epais[0], epais[1]) * u;
          const pen = entre(r, -0.04, 0.04) * h;
          const d = g.createLinearGradient(x - e / 2, 0, x + e / 2, 0);
          d.addColorStop(0, rgba(ton, a));
          d.addColorStop(0.65, rgba(mix(ton, "#d8ffb0", 0.12), a));
          d.addColorStop(1, rgba(mix(ton, "#000000", 0.25), a));
          g.fillStyle = d;
          g.beginPath();
          g.moveTo(x - e * 0.62, h);
          g.quadraticCurveTo(x - e * 0.45, h * 0.6, x + pen - e * 0.3, 0);
          g.lineTo(x + pen + e * 0.3, 0);
          g.quadraticCurveTo(x + e * 0.45, h * 0.6, x + e * 0.62, h);
          g.fill();
          // Une branche de temps en temps
          if (r() < 0.5) {
            const by = h * entre(r, 0.15, 0.45);
            const cote = r() < 0.5 ? -1 : 1;
            g.strokeStyle = rgba(ton, a);
            g.lineWidth = e * 0.22;
            g.beginPath();
            g.moveTo(x + pen * (1 - by / h), by);
            g.quadraticCurveTo(x + cote * e * 2, by - e, x + cote * e * 4, by - e * 2.6);
            g.stroke();
          }
        }
        brume(g, w, h * 0.72, h * 0.22, "#a8e0b0", 0.07);
      }
      // Canopée : feuillage sombre qui ferme le haut
      for (let i = 0; i < (c.mobile ? 14 : 30); i++) nappe(g, r() * w, entre(r, -0.05, 0.12) * h, entre(r, 80, 180) * u, entre(r, 40, 90) * u, "#05200f", 0.85);
      // Quelques rais de lumière obliques, doux
      g.globalCompositeOperation = "lighter";
      for (let i = 0; i < 3; i++) {
        const x = w * (0.45 + i * 0.18) + entre(r, -40, 40) * u;
        const l = entre(r, 40, 110) * u;
        const d = g.createLinearGradient(x, 0, x - h * 0.5, h);
        d.addColorStop(0, "rgba(240,255,190,0.1)");
        d.addColorStop(0.7, "rgba(240,255,190,0.04)");
        d.addColorStop(1, "rgba(240,255,190,0)");
        g.fillStyle = d;
        g.beginPath();
        g.moveTo(x, 0);
        g.lineTo(x + l, 0);
        g.lineTo(x + l * 2 - h * 0.55, h);
        g.lineTo(x - h * 0.55, h);
        g.fill();
      }
      g.globalCompositeOperation = "source-over";
      // Sol de mousse et de fougères
      const sol = collines(w, h * 0.9, h * 0.025, r);
      relief(g, sol, h, "#1f5a32", "#0b2a16");
      for (let f = 0; f < (c.mobile ? 10 : 22); f++) {
        const x = r() * w;
        const y = hauteurA(sol, x) + 8 * u;
        g.strokeStyle = "#174a2a";
        g.lineWidth = 2 * u;
        for (let k = -3; k <= 3; k++) {
          const a = -Math.PI / 2 + k * 0.35;
          const l = entre(r, 30, 55) * u;
          g.beginPath();
          g.moveTo(x, y);
          g.quadraticCurveTo(x + Math.cos(a) * l * 0.6, y + Math.sin(a) * l * 0.9, x + Math.cos(a) * l, y + Math.sin(a) * l * 0.7);
          g.stroke();
        }
      }
      for (let i = 0; i < (c.mobile ? 4 : 9); i++) {
        const x = i % 2 ? w * entre(r, 0.72, 0.99) : w * entre(r, 0.01, 0.28);
        touffes.push([x, h + 4, entre(r, 60, 100) * u]);
      }
      for (const [x, y, s] of touffes) muguet(g, x, y, s, r);
      vignette(g, w, h, "#031a0c", 0.55);
      grain(g, w, h, 0.05);
    },
    image(g, dt, t) {
      pollen.image(g, dt, t);
      clochettes.image(g, dt, t);
    },
  };
};

