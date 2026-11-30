import { Champ } from "./champ";
import { nb, type CreerScene } from "./scenes1";
import { arbre, brume, nappe, choisir, ciel, collines, crete, entre, etoiles, formePetale, grain, halo, hauteurA, point, relief, rgba, sprite, spriteFlou, vignette, type G, type Rng } from "./outils";

/* ======================================================================
   Fête de la musique : concert de nuit. Faisceaux des projecteurs qui
   balaient la fumée de scène, la foule aux bras levés, des notes montent.
   ====================================================================== */
function foule(g: G, w: number, h: number, base: number, u: number, r: Rng, couleur: string, n: number, bras = 0.25) {
  g.fillStyle = couleur;
  g.strokeStyle = couleur;
  g.lineCap = "round";
  for (let i = 0; i < n; i++) {
    const x = (i / n) * w + entre(r, -8, 8) * u;
    const y = base + entre(r, -6, 10) * u;
    const t = entre(r, 13, 17) * u;
    g.beginPath();
    g.arc(x, y - t * 1.2, t * 0.55, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.ellipse(x, y + t * 0.6, t * 1.05, t * 1.3, 0, Math.PI, 0);
    g.lineTo(x + t * 1.05, h);
    g.lineTo(x - t * 1.05, h);
    g.fill();
    if (r() < bras) {
      const cote = r() < 0.5 ? -1 : 1;
      g.lineWidth = t * 0.42;
      g.beginPath();
      g.moveTo(x + cote * t * 0.7, y - t * 0.1);
      g.lineTo(x + cote * t * entre(r, 0.9, 1.6), y - t * entre(r, 2.4, 3.2));
      g.stroke();
    }
  }
  g.lineCap = "butt";
}

export const feteMusique: CreerScene = (c) => {
  const { w, h, r, u } = c;
  const sceneY = h * 0.8;
  const couleurs = ["#ff4fa3", "#ffd84a", "#4fe3ff", "#a66bff", "#ffffff"];
  const nProjos = c.mobile ? 4 : 7;
  const projos = Array.from({ length: nProjos }, (_, i) => ({
    x: w * (0.15 + (0.7 * i) / (nProjos - 1)),
    c: couleurs[i % couleurs.length],
    ph: r() * 6,
    f: entre(r, 0.25, 0.5),
  }));
  const telephones = Array.from({ length: c.mobile ? 5 : 12 }, () => ({ x: r() * w, y: h * entre(r, 0.86, 0.93), ph: r() * 6 }));
  const notes = new Champ(
    {
      n: nb(c, 26),
      sens: -1,
      vitesse: [16, 34],
      echelle: [0.4, 1],
      alpha: [0.25, 0.7],
      balance: 24,
      rotation: 0.4,
      sprite: (z, rr) => {
        const col = choisir(rr, ["#ffd84a", "#ff8fc8", "#bfa2ff", "#ffffff"]);
        const glyphe = choisir(rr, ["♪", "♫", "♩", "♬"]);
        const dessin = (g: G, s: number) => {
          g.font = `${s}px serif`;
          g.textAlign = "center";
          g.textBaseline = "middle";
          g.fillText(glyphe, 0, 0);
        };
        return z > 0.85 ? spriteFlou(30, dessin, 4, col) : sprite(30, (g, s) => ((g.fillStyle = col), dessin(g, s)));
      },
    },
    w,
    h,
    r,
  );
  const poussiere = new Champ({ n: nb(c, 50), sens: 0, vitesse: [0, 0], echelle: [0.3, 1], alpha: [0.15, 0.5], scintille: 0.6, fusion: "lighter", zone: [0.2, 0.8], sprite: () => point("#fff2ff", 2.5, 0.4) }, w, h, r);
  return {
    fond(g) {
      ciel(g, w, h, [
        [0, "#090216"],
        [0.4, "#1e0848"],
        [0.7, "#3c1478"],
        [0.85, "#5a1f8e"],
      ]);
      etoiles(g, w, h * 0.35, Math.round((w * h) / 12000), r, "#efe4ff");
      // Immeubles de la ville, fenêtres allumées
      let x = 0;
      while (x < w) {
        const lw = entre(r, 50, 120) * u;
        const lh = entre(r, 0.12, 0.3) * h;
        const centre = x + lw / 2 > w * 0.3 && x + lw / 2 < w * 0.7;
        const hh = centre ? lh * 0.45 : lh;
        g.fillStyle = "#170733";
        g.fillRect(x, sceneY - hh, lw - 2 * u, hh + h * 0.2);
        for (let fy = sceneY - hh + 10 * u; fy < sceneY - 8 * u; fy += 14 * u)
          for (let fx = x + 7 * u; fx < x + lw - 12 * u; fx += 12 * u)
            if (r() < 0.22) {
              g.fillStyle = choisir(r, ["#ffcf7a", "#ffe9b0", "#a8c8ff"]);
              g.fillRect(fx, fy, 5 * u, 7 * u);
            }
        x += lw;
      }
      // Scène : structure, enceintes, lueur
      halo(g, w / 2, sceneY, Math.max(w, h) * 0.45, "#c04bff", 0.45);
      const sl = Math.min(w * 0.6, 760 * u);
      g.fillStyle = "#0c0320";
      g.fillRect(w / 2 - sl / 2, sceneY - 8 * u, sl, h);
      g.strokeStyle = "#2a1450";
      g.lineWidth = 3 * u;
      const haut = sceneY - h * 0.28;
      g.strokeRect(w / 2 - sl / 2, haut, sl, sceneY - haut);
      for (let k = 0; k <= 12; k++) {
        const xx = w / 2 - sl / 2 + (k * sl) / 12;
        g.beginPath();
        g.moveTo(xx, haut);
        g.lineTo(xx + sl / 24, haut + 10 * u);
        g.stroke();
      }
      for (const cote of [-1, 1]) {
        const ex = w / 2 + (cote * sl) / 2 - (cote > 0 ? 50 : 0) * u;
        for (let k = 0; k < 4; k++) {
          g.fillStyle = "#08021a";
          g.fillRect(ex, sceneY - (k + 1) * 34 * u, 50 * u, 32 * u);
          g.fillStyle = "#1a0a38";
          g.beginPath();
          g.arc(ex + 25 * u, sceneY - (k + 0.5) * 34 * u, 11 * u, 0, Math.PI * 2);
          g.fill();
        }
      }
      brume(g, w, sceneY - h * 0.06, h * 0.12, "#8b4cd6", 0.22);
      // La foule
      foule(g, w, h, h * 0.9, u, r, "#0f0424", c.mobile ? 18 : 40, 0.15);
      foule(g, w, h, h * 0.97, u * 1.3, r, "#05010e", c.mobile ? 12 : 26, 0.35);
      vignette(g, w, h, "#030008", 0.5);
      grain(g, w, h, 0.06);
    },
    image(g, dt, t) {
      // Faisceaux : cônes qui balaient, le battement fait pulser leur éclat
      const battement = 0.75 + 0.25 * Math.pow(Math.max(0, Math.sin(t * Math.PI * 2 * 1.05)), 8);
      g.globalCompositeOperation = "lighter";
      const haut = sceneY - h * 0.28;
      for (const p of projos) {
        const a = -Math.PI / 2 + Math.sin(t * p.f + p.ph) * 0.6;
        const l = h * 1.2;
        const ouv = 0.09;
        const d = g.createLinearGradient(p.x, haut, p.x + Math.cos(a) * l, haut + Math.sin(a) * l);
        d.addColorStop(0, rgba(p.c, 0.3 * battement));
        d.addColorStop(1, rgba(p.c, 0));
        g.fillStyle = d;
        g.beginPath();
        g.moveTo(p.x, haut);
        g.lineTo(p.x + Math.cos(a - ouv) * l, haut + Math.sin(a - ouv) * l);
        g.lineTo(p.x + Math.cos(a + ouv) * l, haut + Math.sin(a + ouv) * l);
        g.fill();
        halo(g, p.x, haut, 18 * u, p.c, 0.8 * battement);
      }
      g.globalCompositeOperation = "source-over";
      for (const p of telephones) {
        const a = 0.55 + 0.45 * Math.sin(t * 0.8 + p.ph);
        halo(g, p.x, p.y, 10 * u, "#e8f0ff", 0.5 * a);
        g.fillStyle = rgba("#f4f8ff", 0.9 * a);
        g.fillRect(p.x - 2 * u, p.y - 3 * u, 4 * u, 6 * u);
      }
      poussiere.image(g, dt, t);
      notes.image(g, dt, t);
    },
  };
};

/* ======================================================================
   14 juillet : feu d'artifice sur Paris. Toits en zinc, tour Eiffel
   illuminée, la Seine reflète les gerbes ; vraies trajectoires (gravité,
   frottement, traînées), fumée qui reste en suspens.
   ====================================================================== */
type Etincelle = { x: number; y: number; vx: number; vy: number; vie: number; max: number; c: string; trace: number; scintille: boolean };
type Fusee = { x: number; y: number; vy: number; cible: number; type: number };

function tourEiffel(g: G, x: number, y: number, hh: number, couleur: string) {
  const l = hh * 0.36;
  g.fillStyle = couleur;
  g.beginPath();
  g.moveTo(x - l / 2, y);
  g.quadraticCurveTo(x - l * 0.2, y - hh * 0.25, x - l * 0.16, y - hh * 0.35);
  g.lineTo(x - l * 0.08, y - hh * 0.62);
  g.lineTo(x - l * 0.02, y - hh * 0.95);
  g.lineTo(x, y - hh);
  g.lineTo(x + l * 0.02, y - hh * 0.95);
  g.lineTo(x + l * 0.08, y - hh * 0.62);
  g.lineTo(x + l * 0.16, y - hh * 0.35);
  g.quadraticCurveTo(x + l * 0.2, y - hh * 0.25, x + l / 2, y);
  g.lineTo(x + l * 0.3, y);
  g.quadraticCurveTo(x, y - hh * 0.2, x - l * 0.3, y);
  g.closePath();
  g.fill();
  g.fillRect(x - l * 0.2, y - hh * 0.37, l * 0.4, hh * 0.025);
  g.fillRect(x - l * 0.11, y - hh * 0.63, l * 0.22, hh * 0.02);
}

export const quatorzeJuillet: CreerScene = (c) => {
  const { w, h, r, u } = c;
  const seine = h * 0.88;
  const tour = { x: w * (c.mobile ? 0.72 : 0.7), y: seine - h * 0.03, h: Math.min(h * 0.45, 380 * u) };
  const etincelles: Etincelle[] = [];
  const fusees: Fusee[] = [];
  const fumees: { x: number; y: number; s: number; a: number }[] = [];
  const eclairs: { x: number; y: number; c: string; a: number }[] = [];
  let prochaine = 0.5;
  const COULEURS = ["#3d6bff", "#ffffff", "#ff3b4a", "#ffd166", "#9fd0ff"];
  const max = c.mobile ? 500 : 1300;
  const spEt: Record<string, ReturnType<typeof point>> = {};
  for (const col of [...COULEURS, "#ffcf6a"]) spEt[col] = point(col, 4.5, 0.3);

  function eclater(f: Fusee) {
    const n = Math.round((c.mobile ? 50 : 90) * entre(r, 0.8, 1.3));
    const tricolore = r() < 0.35;
    const coul = choisir(r, COULEURS);
    const vit = entre(r, 170, 290) * u * (c.mobile ? 0.75 : 1);
    const saule = f.type === 2;
    for (let i = 0; i < n && etincelles.length < max; i++) {
      const a = (i / n) * Math.PI * 2 + r() * 0.1;
      const v = f.type === 1 ? vit : vit * Math.pow(r(), 0.35);
      etincelles.push({
        x: f.x,
        y: f.y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        vie: 0,
        max: saule ? entre(r, 2.6, 3.4) : entre(r, 1.2, 2),
        c: tricolore ? ["#3d6bff", "#ffffff", "#ff3b4a"][Math.floor((a / (Math.PI * 2)) * 3) % 3] : saule ? "#ffcf6a" : r() < 0.15 ? "#ffffff" : coul,
        trace: saule ? 0.7 : 0.35,
        scintille: r() < 0.3,
      });
    }
    eclairs.push({ x: f.x, y: f.y, c: coul, a: 1 });
    fumees.push({ x: f.x, y: f.y, s: 40 * u, a: 0.09 });
  }

  return {
    fond(g) {
      ciel(g, w, h, [
        [0, "#03061a"],
        [0.45, "#0a1442"],
        [0.75, "#1a2c78"],
        [0.88, "#3a3f8a"],
      ]);
      etoiles(g, w, h * 0.6, Math.round((w * h) / 9000), r, "#e8eeff");
      halo(g, w * 0.5, seine, Math.max(w, h) * 0.5, "#ff9a5a", 0.18);
      // Toits de Paris (mansardes en zinc, souches de cheminée)
      const toits = (base: number, couleur: string, haut: [number, number], s: number) => {
        g.fillStyle = couleur;
        let x = -10;
        g.beginPath();
        g.moveTo(-10, h);
        while (x < w + 20) {
          const lw = entre(r, 60, 130) * u * s;
          const y = base - entre(r, haut[0], haut[1]) * u * s;
          g.lineTo(x, y + 14 * u * s);
          g.lineTo(x + 10 * u * s, y);
          for (let k = 0; k < 2; k++) {
            const cx = x + entre(r, 0.25, 0.75) * lw;
            g.lineTo(cx - 5 * u * s, y);
            g.lineTo(cx - 5 * u * s, y - 12 * u * s);
            g.lineTo(cx + 5 * u * s, y - 12 * u * s);
            g.lineTo(cx + 5 * u * s, y);
          }
          g.lineTo(x + lw - 10 * u * s, y);
          g.lineTo(x + lw, y + 14 * u * s);
          x += lw;
        }
        g.lineTo(w + 20, h);
        g.fill();
      };
      toits(seine - h * 0.05, "#141c4a", [30, 80], 0.8);
      tourEiffel(g, tour.x, tour.y, tour.h, "#1b1d3a");
      halo(g, tour.x, tour.y - tour.h * 0.4, tour.h * 0.45, "#ffc061", 0.22);
      // Illuminations dorées de la tour
      g.fillStyle = "rgba(255,200,110,0.55)";
      for (let i = 0; i < 260; i++) {
        const t = Math.pow(r(), 0.8);
        const yy = tour.y - t * tour.h * 0.95;
        const largeur = tour.h * 0.36 * (t < 0.35 ? 0.5 - t * 0.95 : t < 0.62 ? 0.16 - (t - 0.35) * 0.3 : 0.08 - (t - 0.62) * 0.18);
        g.fillRect(tour.x + entre(r, -1, 1) * Math.max(1, largeur), yy, 1.2, 1.2);
      }
      toits(seine + h * 0.01, "#0a0f2c", [10, 50], 1.1);
      // La Seine et ses quais
      const d = g.createLinearGradient(0, seine, 0, h);
      d.addColorStop(0, "#101a4a");
      d.addColorStop(1, "#03061a");
      g.fillStyle = d;
      g.fillRect(0, seine + h * 0.02, w, h);
      g.fillStyle = "#070b24";
      g.fillRect(0, seine + h * 0.015, w, 4 * u);
      // Reflets des réverbères sur l'eau
      for (let i = 0; i < (c.mobile ? 8 : 18); i++) {
        const x = r() * w;
        halo(g, x, seine + h * 0.012, 8 * u, "#ffd28a", 0.7);
        g.fillStyle = "rgba(255,210,138,0.25)";
        for (let k = 0; k < 6; k++) g.fillRect(x - entre(r, 2, 8) * u, seine + h * 0.03 + k * 7 * u, entre(r, 4, 16) * u, 2 * u);
      }
      vignette(g, w, h, "#01020a", 0.5);
      grain(g, w, h, 0.05);
    },
    image(g, dt, t) {
      prochaine -= dt;
      if (prochaine <= 0) {
        prochaine = entre(r, 0.5, 1.6) * (c.mobile ? 1.5 : 1);
        const x = w * entre(r, 0.08, 0.92);
        fusees.push({ x, y: seine, vy: -entre(r, 380, 520) * (h / 900), cible: h * entre(r, 0.12, 0.42), type: Math.floor(r() * 3) });
        if (r() < 0.25) prochaine *= 0.3;
      }
      g.globalCompositeOperation = "lighter";
      // Lueur de l'explosion sur le ciel
      for (let i = eclairs.length - 1; i >= 0; i--) {
        const e = eclairs[i];
        halo(g, e.x, e.y, 260 * u, e.c, 0.22 * e.a);
        e.a -= dt * 2.2;
        if (e.a <= 0) eclairs.splice(i, 1);
      }
      for (let i = fusees.length - 1; i >= 0; i--) {
        const f = fusees[i];
        f.y += f.vy * dt;
        f.vy *= 1 - 0.6 * dt;
        f.x += Math.sin(t * 9 + i) * 0.3;
        halo(g, f.x, f.y, 4 * u, "#ffd9a0", 0.7);
        const tr = g.createLinearGradient(0, f.y, 0, f.y + 40 * u);
        tr.addColorStop(0, "rgba(255,200,140,0.45)");
        tr.addColorStop(1, "rgba(255,200,140,0)");
        g.fillStyle = tr;
        g.fillRect(f.x - 0.8, f.y, 1.6, 40 * u);
        if (f.y <= f.cible || f.vy > -60) {
          fusees.splice(i, 1);
          eclater(f);
        }
      }
      const grav = 70 * (h / 900);
      for (let i = etincelles.length - 1; i >= 0; i--) {
        const p = etincelles[i];
        p.vie += dt;
        if (p.vie >= p.max) {
          etincelles.splice(i, 1);
          continue;
        }
        const frott = Math.pow(0.25, dt);
        p.vx *= frott;
        p.vy = p.vy * frott + grav * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        const k = 1 - p.vie / p.max;
        const a = Math.pow(k, 1.3) * (p.scintille ? 0.5 + 0.5 * Math.sin(p.vie * 40 + i) : 1);
        g.strokeStyle = rgba(p.c, a * 0.8);
        g.lineWidth = 2 * u;
        g.beginPath();
        g.moveTo(p.x - p.vx * p.trace * 0.18, p.y - p.vy * p.trace * 0.18);
        g.lineTo(p.x, p.y);
        g.stroke();
        g.globalAlpha = a;
        g.fillStyle = p.c;
        g.fillRect(p.x - 1.2 * u, p.y - 1.2 * u, 2.4 * u, 2.4 * u);
        const sp = spEt[p.c] ?? spEt["#ffffff"];
        g.drawImage(sp.c, p.x - sp.t * 0.6 * u, p.y - sp.t * 0.6 * u, sp.t * 1.2 * u, sp.t * 1.2 * u);
        g.globalAlpha = 1;
        // Reflet dans la Seine
        if (p.y < seine) {
          const ry = seine + (seine - p.y) * 0.18 + h * 0.03;
          if (ry < h) {
            g.fillStyle = rgba(p.c, a * 0.18);
            g.fillRect(p.x - 1.5, ry, 3, 6 * u);
          }
        }
      }
      // Phare de la tour qui tourne
      const ph = Math.sin(t * 0.9);
      const tx = tour.x;
      const ty = tour.y - tour.h;
      const d = g.createLinearGradient(tx, ty, tx + ph * w * 0.6, ty + 20 * u);
      d.addColorStop(0, "rgba(255,240,200,0.13)");
      d.addColorStop(1, "rgba(255,240,200,0)");
      g.fillStyle = d;
      g.beginPath();
      g.moveTo(tx, ty);
      g.lineTo(tx + ph * w * 0.6, ty - 30 * u * Math.abs(ph) - 6 * u);
      g.lineTo(tx + ph * w * 0.6, ty + 34 * u * Math.abs(ph) + 6 * u);
      g.fill();
      g.globalCompositeOperation = "source-over";
      // Fumée qui reste en suspens et dérive
      for (let i = fumees.length - 1; i >= 0; i--) {
        const f = fumees[i];
        f.s += 14 * u * dt;
        f.x += 6 * u * dt;
        f.a -= dt * 0.012;
        if (f.a <= 0) fumees.splice(i, 1);
        else halo(g, f.x, f.y, f.s * 2, "#9aa3c8", f.a);
      }
    },
  };
};

/* ======================================================================
   11 novembre : sobre. Ciel couvert, rangée de peupliers, un monument
   au loin ; le champ de coquelicots et de bleuets. Quelques pétales.
   ====================================================================== */
export const armistice: CreerScene = (c) => {
  const { w, h, r, u } = c;
  const petales = new Champ(
    {
      n: nb(c, 22),
      sens: 1,
      vitesse: [14, 28],
      echelle: [0.4, 1],
      alpha: [0.5, 0.9],
      vent: 26,
      balance: 22,
      rotation: 1,
      flip: true,
      sprite: (z, rr) => {
        const col = rr() < 0.5 ? "#c8102e" : "#5b7fd1";
        return z > 0.88 ? spriteFlou(18, formePetale, 3.5, col) : sprite(18, (g, s) => ((g.fillStyle = col), formePetale(g, s)));
      },
    },
    w,
    h,
    r,
  );
  return {
    fond(g) {
      ciel(g, w, h, [
        [0, "#232a20"],
        [0.4, "#4a5541"],
        [0.68, "#8a917a"],
        [0.8, "#b9bba6"],
      ]);
      // Strates de nuages
      for (let i = 0; i < 9; i++) {
        const y = h * entre(r, 0.08, 0.6);
        nappe(g, r() * w, y, w * entre(r, 0.3, 0.6), h * entre(r, 0.03, 0.07), i % 2 ? "#d4d6c4" : "#2f3829", entre(r, 0.12, 0.22));
      }
      const loin = collines(w, h * 0.78, h * 0.02, r);
      relief(g, loin, h, "#7d846c", "#6a7059");
      // Peupliers
      for (let x = 0; x < w; x += entre(r, 16, 30) * u) {
        if (r() < 0.3) continue;
        const y = hauteurA(loin, x) + 2;
        const ph = entre(r, 40, 80) * u;
        g.fillStyle = "#5d6650";
        g.beginPath();
        g.ellipse(x, y - ph / 2, ph * 0.13, ph / 2, 0, 0, Math.PI * 2);
        g.fill();
      }
      // Monument au loin
      const mx = w * (c.mobile ? 0.7 : 0.62);
      const my = hauteurA(loin, mx) + 2;
      g.fillStyle = "#545c48";
      g.fillRect(mx - 22 * u, my - 12 * u, 44 * u, 12 * u);
      g.beginPath();
      g.moveTo(mx - 7 * u, my - 12 * u);
      g.lineTo(mx - 4 * u, my - 78 * u);
      g.lineTo(mx, my - 86 * u);
      g.lineTo(mx + 4 * u, my - 78 * u);
      g.lineTo(mx + 7 * u, my - 12 * u);
      g.fill();
      brume(g, w, h * 0.79, h * 0.04, "#d8d9c8", 0.35);
      // Champ en trois profondeurs
      [0.84, 0.9, 0.97].forEach((base, i) => {
        const pts = collines(w, h * base, h * 0.015, r);
        relief(g, pts, h, ["#6f7a52", "#59653d", "#3f4a2a"][i], ["#5d6845", "#475330", "#262e18"][i]);
        const n = [c.mobile ? 120 : 300, c.mobile ? 60 : 140, c.mobile ? 26 : 60][i];
        const taille = [1.6, 3.6, 10][i] * u;
        for (let k = 0; k < n; k++) {
          const x = r() * w;
          const y = hauteurA(pts, x) + r() * (h - hauteurA(pts, x)) * (i === 2 ? 0.6 : 0.4);
          if (i === 2) {
            g.strokeStyle = "#33401f";
            g.lineWidth = 1.4 * u;
            g.beginPath();
            g.moveTo(x, h);
            g.quadraticCurveTo(x + entre(r, -6, 6) * u, (y + h) / 2, x, y);
            g.stroke();
          }
          const bleuet = r() < 0.3;
          if (bleuet) {
            g.fillStyle = "#5b7fd1";
            for (let p = 0; p < 7; p++) {
              const a = (p / 7) * Math.PI * 2;
              g.beginPath();
              g.ellipse(x + Math.cos(a) * taille * 0.6, y + Math.sin(a) * taille * 0.6, taille * 0.45, taille * 0.2, a, 0, Math.PI * 2);
              g.fill();
            }
            g.fillStyle = "#2a3d7a";
          } else {
            g.fillStyle = "#c8102e";
            g.beginPath();
            g.arc(x - taille * 0.25, y, taille * 0.62, 0, Math.PI * 2);
            g.arc(x + taille * 0.25, y, taille * 0.62, 0, Math.PI * 2);
            g.arc(x, y - taille * 0.3, taille * 0.6, 0, Math.PI * 2);
            g.fill();
            g.fillStyle = "#1a0d0d";
          }
          g.beginPath();
          g.arc(x, y, taille * 0.2, 0, Math.PI * 2);
          g.fill();
        }
      });
      vignette(g, w, h, "#141810", 0.45);
      grain(g, w, h, 0.06);
    },
    image(g, dt, t) {
      petales.image(g, dt, t);
    },
  };
};

/* ======================================================================
   La Grande Chasse : terres brûlées au pied d'un volcan. Fumée lourde,
   fissures de lave, braises qui montent en tourbillonnant.
   ====================================================================== */
export const grandeChasse: CreerScene = (c) => {
  const { w, h, r, u } = c;
  const fissures: [number, number][][] = [];
  const braises = new Champ(
    {
      n: nb(c, 120),
      sens: -1,
      vitesse: [30, 90],
      echelle: [0.25, 1],
      alpha: [0.4, 1],
      vent: 40,
      balance: 28,
      scintille: 0.6,
      fusion: "lighter",
      sprite: (z, rr) => (z > 0.88 ? point(choisir(rr, ["#ff8a2a", "#ffb347"]), 10, 0.08) : point(choisir(rr, ["#ffb347", "#ff6a1a", "#ffd27a"]), 3.2, 0.5)),
    },
    w,
    h,
    r,
  );
  const cendres = new Champ({ n: nb(c, 30), sens: 1, vitesse: [10, 26], echelle: [0.3, 0.9], alpha: [0.25, 0.55], vent: 30, balance: 20, rotation: 1, flip: true, sprite: () => sprite(8, (g, s) => ((g.fillStyle = "#6e6560"), g.fillRect(-s / 2, -s / 3, s, s * 0.66))) }, w, h, r);
  return {
    fond(g) {
      ciel(g, w, h, [
        [0, "#0e0306"],
        [0.35, "#2e0a08"],
        [0.6, "#6e1a0c"],
        [0.78, "#c2401a"],
        [0.88, "#ff8a3a"],
      ]);
      // Fumée lourde en volutes
      for (let i = 0; i < (c.mobile ? 30 : 70); i++) {
        const x = r() * w;
        const y = h * Math.pow(r(), 1.3) * 0.6;
        const s = entre(r, 60, 160) * u;
        const d = g.createRadialGradient(x, y - s * 0.3, s * 0.1, x, y, s);
        d.addColorStop(0, rgba("#3a1410", 0.35));
        d.addColorStop(1, rgba("#3a1410", 0));
        g.fillStyle = d;
        g.fillRect(x - s, y - s, s * 2, s * 2);
      }
      // Volcan et chaînes déchiquetées
      const vx = w * (c.mobile ? 0.65 : 0.72);
      halo(g, vx, h * 0.5, h * 0.4, "#ff5a1a", 0.35);
      const loin = crete(w, h * 0.7, h * 0.18, 0.62, r, 5);
      relief(g, loin, h, "#2a0b08", "#1a0605", false);
      g.fillStyle = "#200806";
      g.beginPath();
      g.moveTo(vx - w * 0.38, h * 0.86);
      for (let k = 0; k <= 20; k++) {
        const f = k / 20;
        g.lineTo(vx - w * 0.38 + f * (w * 0.38 - 40 * u), h * 0.86 - (h * 0.36) * Math.pow(f, 1.7) + entre(r, -4, 4) * u);
      }
      g.lineTo(vx - 20 * u, h * 0.505);
      g.lineTo(vx + 20 * u, h * 0.51);
      for (let k = 0; k <= 20; k++) {
        const f = 1 - k / 20;
        g.lineTo(vx + 40 * u + (1 - f) * (w * 0.38 - 40 * u), h * 0.86 - (h * 0.36) * Math.pow(f, 1.7) + entre(r, -4, 4) * u);
      }
      g.fill();
      // Coulées de lave sur les flancs
      for (let k = 0; k < 5; k++) {
        const pts: [number, number][] = [[vx + entre(r, -30, 30) * u, h * 0.5]];
        for (let s = 0; s < 14; s++) {
          const [px, py] = pts[pts.length - 1];
          pts.push([px + entre(r, -12, 12) * u + (k - 2) * 4 * u, py + entre(r, 10, 22) * u]);
        }
        fissures.push(pts);
      }
      g.lineCap = "round";
      for (const pts of fissures) {
        for (const [ep, col] of [
          [6, "rgba(255,90,20,0.2)"],
          [1.8, "rgba(255,122,42,0.85)"],
          [0.7, "#ffd27a"],
        ] as const) {
          g.strokeStyle = col;
          g.lineWidth = ep * u;
          g.beginPath();
          pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
          g.stroke();
        }
      }
      g.lineCap = "butt";
      brume(g, w, h * 0.8, h * 0.06, "#ff7a3a", 0.18);
      // Forêt calcinée
      const mil = collines(w, h * 0.86, h * 0.03, r);
      relief(g, mil, h, "#160504", "#0a0202");
      for (let x = 0; x < w; x += entre(r, 25, 70) * u) arbre(g, x, hauteurA(mil, x) + 3, entre(r, 40, 100) * u, "#0e0302", r, true);
      const sol = collines(w, h * 0.96, h * 0.02, r);
      relief(g, sol, h, "#0b0202", "#000000");
      vignette(g, w, h, "#050000", 0.55);
      grain(g, w, h, 0.07);
    },
    image(g, dt, t) {
      // La lave palpite
      g.globalCompositeOperation = "lighter";
      const p = 0.5 + 0.5 * Math.sin(t * 1.3);
      for (const pts of fissures) {
        const [x, y] = pts[Math.floor(pts.length * 0.6)];
        halo(g, x, y, 60 * u, "#ff6a1a", 0.12 + 0.1 * p);
      }
      halo(g, w * (c.mobile ? 0.65 : 0.72), h * 0.5, 120 * u, "#ffb347", 0.12 + 0.08 * p);
      g.globalCompositeOperation = "source-over";
      cendres.image(g, dt, t);
      braises.image(g, dt, t);
    },
  };
};

/* ======================================================================
   Élection : salle d'apparat. Rideaux de velours, colonnes, lustre ;
   la poursuite balaie la salle et les confettis tombent en virevoltant.
   Par la force : salle plongée dans le rouge, gyrophares, cendres.
   ====================================================================== */
/** Rideau de velours, plis en dégradé, retenu par une embrasse. `cote` : 1 à gauche, -1 à droite. */
function rideau(g: G, w: number, l: number, h: number, couleur: string, fonce: string, plis: number, cote: 1 | -1) {
  g.save();
  if (cote < 0) {
    g.translate(w, 0);
    g.scale(-1, 1);
  }
  const d = g.createLinearGradient(0, 0, l, 0);
  for (let i = 0; i <= plis * 2; i++) d.addColorStop(i / (plis * 2), i % 2 ? couleur : fonce);
  g.fillStyle = d;
  g.beginPath();
  g.moveTo(0, 0);
  g.lineTo(l, 0);
  g.quadraticCurveTo(l * 0.95, h * 0.35, l * 0.5, h * 0.58);
  g.quadraticCurveTo(l * 0.62, h * 0.82, l * 0.8, h);
  g.lineTo(0, h);
  g.closePath();
  g.fill();
  // Ombre portée du rideau sur la salle
  const o = g.createLinearGradient(l * 0.5, 0, l * 1.1, 0);
  o.addColorStop(0, "rgba(0,0,0,0.35)");
  o.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = o;
  g.beginPath();
  g.moveTo(l, 0);
  g.quadraticCurveTo(l * 0.95, h * 0.35, l * 0.5, h * 0.58);
  g.quadraticCurveTo(l * 0.62, h * 0.82, l * 0.8, h);
  g.lineTo(l * 1.1, h);
  g.lineTo(l * 1.1, 0);
  g.fill();
  g.restore();
}

export const election: CreerScene = (c) => {
  const { w, h, r, u } = c;
  const confettis = new Champ(
    {
      n: nb(c, 110),
      sens: 1,
      vitesse: [30, 70],
      echelle: [0.3, 1],
      alpha: [0.55, 1],
      vent: 30,
      balance: 18,
      rotation: 3,
      flip: true,
      sprite: (z, rr) => {
        const col = choisir(rr, ["#f0c27a", "#ffe7a8", "#fff6e8", "#e2577a", "#b388ff", "#f2c94c"]);
        const forme = (g: G, s: number) => (rr() < 0.7 ? g.fillRect(-s / 2, -s / 4, s, s / 2) : (g.beginPath(), g.arc(0, 0, s / 3, 0, Math.PI * 2), g.fill()));
        return z > 0.9 ? spriteFlou(14, forme, 3, col) : sprite(14, (g, s) => ((g.fillStyle = col), forme(g, s)));
      },
    },
    w,
    h,
    r,
  );
  const paillettes = new Champ({ n: nb(c, 40), sens: 0, vitesse: [0, 0], echelle: [0.3, 1], alpha: [0.2, 0.8], scintille: 0.9, fusion: "lighter", sprite: () => point("#ffe7a8", 3, 0.3) }, w, h, r);
  return {
    fond(g) {
      ciel(g, w, h, [
        [0, "#14030b"],
        [0.4, "#3c0a20"],
        [0.75, "#6a1432"],
        [1, "#2a0612"],
      ]);
      // Colonnes dorées dans la pénombre
      const nCol = c.mobile ? 4 : 8;
      for (let i = 0; i < nCol; i++) {
        const x = ((i + 0.5) / nCol) * w;
        const l = 34 * u;
        const d = g.createLinearGradient(x - l / 2, 0, x + l / 2, 0);
        d.addColorStop(0, "rgba(90,40,30,0.5)");
        d.addColorStop(0.4, "rgba(200,150,90,0.35)");
        d.addColorStop(1, "rgba(40,10,20,0.6)");
        g.fillStyle = d;
        g.fillRect(x - l / 2, h * 0.08, l, h * 0.8);
        g.fillStyle = "rgba(200,150,90,0.3)";
        g.fillRect(x - l * 0.7, h * 0.08, l * 1.4, 10 * u);
        g.fillRect(x - l * 0.7, h * 0.86, l * 1.4, 12 * u);
      }
      // Lustre
      halo(g, w / 2, h * 0.08, Math.max(w, h) * 0.35, "#ffd28a", 0.35);
      for (let k = 0; k < 9; k++) {
        const a = (k / 8) * Math.PI;
        halo(g, w / 2 + Math.cos(a) * 70 * u, h * 0.08 + Math.sin(a) * 18 * u, 10 * u, "#fff0c0", 0.9);
      }
      // Rideaux de velours pourpre, embrasses dorées
      const lr = Math.min(w * 0.16, 240 * u);
      rideau(g, w, lr, h, "#9e1a3e", "#4a0618", 4, 1);
      rideau(g, w, lr, h, "#9e1a3e", "#4a0618", 4, -1);
      g.strokeStyle = "#d9a64a";
      g.lineWidth = 4 * u;
      for (const x of [lr * 0.5, w - lr * 0.5]) {
        g.beginPath();
        g.moveTo(x - 30 * u, h * 0.55);
        g.quadraticCurveTo(x, h * 0.6, x + 30 * u, h * 0.55);
        g.stroke();
        g.fillStyle = "#d9a64a";
        g.beginPath();
        g.moveTo(x, h * 0.585);
        g.lineTo(x - 8 * u, h * 0.65);
        g.lineTo(x + 8 * u, h * 0.65);
        g.fill();
      }
      // Lambrequin festonné tout en haut
      g.fillStyle = "#6e0f2a";
      g.beginPath();
      g.moveTo(0, 0);
      for (let x = 0; x <= w; x += 80 * u) g.quadraticCurveTo(x + 40 * u, 46 * u, x + 80 * u, 0);
      g.fill();
      g.fillStyle = "#d9a64a";
      for (let x = 40 * u; x <= w; x += 80 * u) {
        g.beginPath();
        g.arc(x, 28 * u, 3.5 * u, 0, Math.PI * 2);
        g.fill();
      }
      // Balustrade et foule
      const by = h * 0.9;
      g.fillStyle = "#2a0812";
      g.fillRect(0, by, w, h - by);
      g.fillStyle = "#b8863e";
      g.fillRect(0, by - 6 * u, w, 6 * u);
      for (let x = 10 * u; x < w; x += 22 * u) {
        g.fillStyle = "#8a5f2a";
        g.beginPath();
        g.ellipse(x, by + 16 * u, 5 * u, 11 * u, 0, 0, Math.PI * 2);
        g.fill();
      }
      g.fillStyle = "#14030a";
      for (let x = 0; x < w; x += entre(r, 18, 30) * u) {
        const t = entre(r, 10, 14) * u;
        g.beginPath();
        g.arc(x, h - t * 0.6, t * 0.6, 0, Math.PI * 2);
        g.ellipse(x, h + t * 0.5, t * 1.1, t * 1.2, 0, Math.PI, 0);
        g.fill();
      }
      vignette(g, w, h, "#0a0105", 0.55);
      grain(g, w, h, 0.05);
    },
    image(g, dt, t) {
      // La poursuite : un cercle de lumière qui glisse lentement
      g.globalCompositeOperation = "lighter";
      const px = w * (0.5 + 0.32 * Math.sin(t * 0.17));
      const py = h * (0.55 + 0.12 * Math.sin(t * 0.23 + 1));
      const d = g.createLinearGradient(w / 2, 0, px, py);
      d.addColorStop(0, "rgba(255,226,160,0.14)");
      d.addColorStop(1, "rgba(255,226,160,0.03)");
      g.fillStyle = d;
      g.beginPath();
      g.moveTo(w / 2 - 10 * u, 0);
      g.lineTo(w / 2 + 10 * u, 0);
      g.lineTo(px + 120 * u, py);
      g.lineTo(px - 120 * u, py);
      g.fill();
      g.fillStyle = "rgba(255,226,160,0.06)";
      g.beginPath();
      g.ellipse(px, py, 120 * u, 40 * u, 0, 0, Math.PI * 2);
      g.fill();
      g.globalCompositeOperation = "source-over";
      paillettes.image(g, dt, t);
      confettis.image(g, dt, t);
    },
  };
};

export const electionForce: CreerScene = (c) => {
  const { w, h, r, u } = c;
  const cendres = new Champ({ n: nb(c, 70), sens: 1, vitesse: [16, 40], echelle: [0.3, 1], alpha: [0.3, 0.7], vent: 40, balance: 20, rotation: 1.5, flip: true, sprite: () => sprite(8, (g, s) => ((g.fillStyle = "#4a3a3a"), g.fillRect(-s / 2, -s / 3, s, s * 0.66))) }, w, h, r);
  const etincelles = new Champ({ n: nb(c, 26), sens: -1, vitesse: [40, 90], echelle: [0.3, 0.9], alpha: [0.4, 0.9], scintille: 0.8, fusion: "lighter", vent: 30, sprite: () => point("#ff5a3a", 3, 0.4) }, w, h, r);
  return {
    fond(g) {
      ciel(g, w, h, [
        [0, "#0a0103"],
        [0.5, "#2a0306"],
        [0.8, "#5a070e"],
        [1, "#1a0204"],
      ]);
      for (let i = 0; i < (c.mobile ? 24 : 50); i++) {
        const x = r() * w;
        const y = h * entre(r, 0.1, 0.7);
        const s = entre(r, 80, 200) * u;
        halo(g, x, y, s, "#2a1012", 0.4);
      }
      // Incendies au loin : l'horizon rougeoie derrière la ville
      halo(g, w * 0.28, h * 0.82, h * 0.55, "#ff2a1a", 0.28);
      halo(g, w * 0.78, h * 0.8, h * 0.45, "#ff4a1a", 0.22);
      // Ville en état de siège : immeubles éteints, barricades
      const sol = h * 0.86;
      let bx = -10;
      while (bx < w) {
        const lw = entre(r, 40, 110) * u;
        const lh = entre(r, 0.08, 0.26) * h;
        g.fillStyle = "#1a0306";
        g.fillRect(bx, sol - lh, lw - 3 * u, lh + h);
        if (r() < 0.3) g.fillRect(bx + lw * 0.4, sol - lh - 18 * u, 3 * u, 18 * u);
        for (let fy = sol - lh + 10 * u; fy < sol - 8 * u; fy += 16 * u)
          for (let fx = bx + 8 * u; fx < bx + lw - 14 * u; fx += 13 * u)
            if (r() < 0.07) {
              g.fillStyle = r() < 0.6 ? "#ff3a2a" : "#ffb070";
              g.fillRect(fx, fy, 5 * u, 7 * u);
            }
        bx += lw;
      }
      const by = h * 0.93;
      g.fillStyle = "#070102";
      g.beginPath();
      g.moveTo(0, h);
      for (let x = 0; x <= w; x += 30 * u) g.lineTo(x, by - (Math.floor(x / (30 * u)) % 3 === 0 ? 26 : entre(r, 6, 18)) * u);
      g.lineTo(w, h);
      g.fill();
      vignette(g, w, h, "#000000", 0.65);
      grain(g, w, h, 0.08);
    },
    image(g, dt, t) {
      g.globalCompositeOperation = "lighter";
      // Projecteurs de recherche
      for (const [x0, ph] of [
        [w * 0.15, 0],
        [w * 0.85, 2.1],
      ] as const) {
        const a = -Math.PI / 2 + Math.sin(t * 0.35 + ph) * 0.7;
        const l = h * 1.3;
        const d = g.createLinearGradient(x0, h, x0 + Math.cos(a) * l, h + Math.sin(a) * l);
        d.addColorStop(0, "rgba(255,230,220,0.18)");
        d.addColorStop(1, "rgba(255,230,220,0)");
        g.fillStyle = d;
        g.beginPath();
        g.moveTo(x0, h);
        g.lineTo(x0 + Math.cos(a - 0.06) * l, h + Math.sin(a - 0.06) * l);
        g.lineTo(x0 + Math.cos(a + 0.06) * l, h + Math.sin(a + 0.06) * l);
        g.fill();
      }
      // Gyrophares sur les bords
      const gyro = Math.max(0, Math.sin(t * 5));
      halo(g, 0, h * 0.35, h * 0.5, "#ff1a1a", 0.22 * gyro);
      halo(g, w, h * 0.65, h * 0.5, "#ff1a1a", 0.22 * Math.max(0, Math.sin(t * 5 + Math.PI)));
      g.globalCompositeOperation = "source-over";
      cendres.image(g, dt, t);
      etincelles.image(g, dt, t);
    },
  };
};

