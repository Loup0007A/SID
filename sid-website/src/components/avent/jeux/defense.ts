import { assombrir, bandeau, boite, borne, ciel, Effets, flocons, note, pastille, pentatonique, teinte, texte, type CreerJeu, type Saisie } from "./moteur";

/**
 * La Défense du village (case 23) : du charbon tombe sur le village des
 * lutins. Touche le ciel : le fort de neige le plus proche y lance une
 * boule qui éclate en nuage de neige ; tout ce qui le traverse est arrêté.
 * - Charbon : 25 points ; charbon double (il se divise) et comète : 50 ;
 *   corbeau : 100. Un charbon arrêté par l'éclat d'un autre rapporte plus.
 * - Chaque fort a 10 boules par vague. Fin de vague : 100 points par
 *   maison debout, 5 par boule restante. Une maison rebâtie toutes les deux
 *   vagues.
 * Les vagues grossissent et accélèrent. Plus de maison : fin de partie ;
 * l'aube se lève après la dixième vague.
 */
const L = 360;
const H = 540;
const SOL = 500;
const FORTS = [28, 180, 332];
const MAISONS = [72, 110, 148, 212, 250, 288];
const BOULES = 10;
const R_ECLAT = 34;
/** Maisons : largeur, hauteur du toit, murs, bordure du toit, côté de la cheminée. */
const STYLES = [
  { w: 27, h: 15, mur: "rgb(150, 86, 52)", toit: "rgb(200, 60, 60)", cheminee: -1 },
  { w: 30, h: 19, mur: "rgb(176, 58, 58)", toit: "rgb(60, 130, 90)", cheminee: 1 },
  { w: 25, h: 14, mur: "rgb(196, 150, 70)", toit: "rgb(200, 60, 60)", cheminee: 1 },
  { w: 29, h: 17, mur: "rgb(70, 120, 90)", toit: "rgb(240, 196, 80)", cheminee: -1 },
  { w: 31, h: 20, mur: "rgb(140, 90, 60)", toit: "rgb(60, 110, 190)", cheminee: 1 },
  { w: 26, h: 15, mur: "rgb(90, 100, 160)", toit: "rgb(240, 196, 80)", cheminee: -1 },
];
/** Sapins à l'horizon : position et hauteur. */
const FORET: [number, number][] = [[8, 26], [22, 34], [40, 22], [56, 30], [126, 24], [168, 36], [186, 28], [198, 22], [232, 26], [306, 30], [322, 24], [340, 34], [354, 26]];
/** Au lever du jour (après cette vague), la partie s'arrête. */
const VAGUES = 10;

type Menace = { x0: number; y0: number; x: number; y: number; tx: number; ty: number; v: number; sorte: "charbon" | "double" | "comete"; divY: number };
type Tir = { x0: number; y0: number; x: number; y: number; tx: number; ty: number; v: number };
type Eclat = { x: number; y: number; t: number; R: number; gen: number };
type Corbeau = { x: number; y: number; v: number; largues: number; prochain: number };

export const defense: CreerJeu = ({ pal, rng }) => {
  const fx = new Effets(rng);
  const etoiles = flocons(50, L, 380, rng);
  const maisons = MAISONS.map((x) => ({ x, debout: true, feu: 0 }));
  const forts = FORTS.map((x) => ({ x, boules: BOULES, debout: true }));
  let menaces: Menace[] = [];
  let tirs: Tir[] = [];
  let eclats: Eclat[] = [];
  let corbeaux: Corbeau[] = [];
  let vague = 0;
  let aLancer = 0;
  let prochain = 0;
  let entreVagues = 1.6;
  let bilan: string[] = [];
  let score = 0;
  let temps = 0;
  let message = "Le charbon arrive…";
  let messageT = 1.6;

  function nouvelleVague() {
    vague++;
    aLancer = Math.min(40, 7 + 3 * (vague - 1));
    prochain = 0.6;
    for (const f of forts) {
      f.boules = BOULES;
      f.debout = true;
    }
    if (vague >= 3) corbeaux.push({ x: rng() < 0.5 ? -30 : L + 30, y: 90 + rng() * 70, v: 0, largues: 2, prochain: 1 + rng() });
    for (const c of corbeaux) if (c.v === 0) c.v = (c.x < 0 ? 1 : -1) * (55 + vague * 4);
    message = vague === 1 ? "Touche le ciel pour lancer une boule" : `Vague ${vague}`;
    messageT = vague === 1 ? 2.6 : 1.4;
    note(pentatonique(5), 0.5, 0.08);
  }

  function cible() {
    const vivantes = [...maisons.filter((m) => m.debout).map((m) => m.x), ...forts.filter((f) => f.debout).map((f) => f.x)];
    return vivantes.length ? vivantes[Math.floor(rng() * vivantes.length)] : L / 2;
  }

  function lancerMenace(x0: number, y0: number, sorte?: Menace["sorte"]) {
    const r = rng();
    const s: Menace["sorte"] = sorte ?? (vague >= 2 && r < Math.min(0.32, 0.06 * (vague - 1)) ? "double" : vague >= 3 && r > 1 - Math.min(0.25, 0.05 * (vague - 2)) ? "comete" : "charbon");
    const v = Math.min(160, 52 + vague * 9 + rng() * 14) * (s === "comete" ? 1.6 : 1);
    menaces.push({ x0, y0, x: x0, y: y0, tx: cible() + (rng() - 0.5) * 10, ty: SOL - 6, v, sorte: s, divY: 150 + rng() * 120 });
  }

  function avancerTirs(dt: number) {
    for (const t of [...tirs]) {
      const dx = t.tx - t.x;
      const dy = t.ty - t.y;
      const d = Math.hypot(dx, dy);
      const p = t.v * dt;
      if (d <= p) {
        tirs.splice(tirs.indexOf(t), 1);
        eclats.push({ x: t.tx, y: t.ty, t: 0, R: R_ECLAT, gen: 0 });
        note(pentatonique(8), 0.2, 0.06);
        continue;
      }
      t.x += (dx / d) * p;
      t.y += (dy / d) * p;
      fx.trace(t.x, t.y, "rgba(255,255,255,0.6)", 3, 0.25);
    }
  }

  function tirer(x: number, y: number) {
    if (jeu.fini || entreVagues > 0 || y > SOL - 36) return;
    let best = -1;
    let d = Infinity;
    forts.forEach((f, i) => {
      if (!f.debout || f.boules <= 0) return;
      const dd = Math.abs(f.x - x) + (i === 1 ? -6 : 0);
      if (dd < d) {
        d = dd;
        best = i;
      }
    });
    if (best < 0) {
      message = "Plus de boules de neige !";
      messageT = 1.2;
      note(150, 0.2, 0.06);
      return;
    }
    const f = forts[best];
    f.boules--;
    tirs.push({ x0: f.x, y0: SOL - 26, x: f.x, y: SOL - 26, tx: x, ty: y, v: best === 1 ? 720 : 540 });
    note(pentatonique(3 + best), 0.12, 0.05);
  }

  function detruire(m: Menace, gen: number) {
    const base = m.sorte === "charbon" ? 25 : 50;
    const pts = Math.round(base * (1 + 0.5 * gen));
    score += pts;
    eclats.push({ x: m.x, y: m.y, t: 0, R: 22, gen: gen + 1 });
    fx.gerbe(m.x, m.y, ["rgb(40, 40, 50)", "rgb(255, 120, 40)", pal.neige], 8, 120, { taille: 2.6, vie: 0.5 });
    fx.flotte(m.x, m.y - 12, `+${pts}`, gen > 0 ? pal.accent2 : pal.creme, gen > 0 ? 17 : 14);
    note(pentatonique(6 + Math.min(gen * 2, 8)), 0.25, 0.08);
  }

  function impact(m: Menace) {
    fx.gerbe(m.x, SOL - 4, ["rgb(40, 40, 50)", "rgb(255, 120, 40)", "rgb(255, 210, 120)"], 16, 160, { taille: 3, vie: 0.6 });
    fx.secouer(6);
    note(90, 0.4, 0.12);
    for (const k of maisons)
      if (k.debout && Math.abs(k.x - m.x) < 20) {
        k.debout = false;
        k.feu = 1;
        fx.flotte(k.x, SOL - 40, "Maison touchée", pal.accent, 13);
      }
    for (const f of forts)
      if (f.debout && Math.abs(f.x - m.x) < 20) {
        f.debout = false;
        f.boules = 0;
      }
    if (!maisons.some((k) => k.debout)) {
      jeu.fini = true;
      message = `Village enseveli à la vague ${vague}`;
      messageT = 99;
    }
  }

  function finDeVague() {
    const debout = maisons.filter((m) => m.debout).length;
    const restes = forts.reduce((s, f) => s + f.boules, 0);
    const b = debout * 100 + restes * 5;
    score += b;
    bilan = [`Vague ${vague} repoussée`, `${debout} maison${debout > 1 ? "s" : ""} × 100 · ${restes} boules × 5`, `+${b}`];
    if (vague % 2 === 0) {
      const ruine = maisons.find((m) => !m.debout);
      if (ruine) {
        ruine.debout = true;
        bilan.push("Une maison rebâtie");
      }
    }
    entreVagues = 2.4;
    for (let k = 0; k < 3; k++) note(pentatonique(7 + k * 2), 0.6, 0.08);
    if (vague >= VAGUES) {
      jeu.fini = true;
      message = "L'aube se lève : le village est sauvé !";
      messageT = 99;
    }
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
      for (const k of maisons) k.feu = Math.max(0, k.feu - dt * 0.15);
      for (const e of eclats) e.t += dt;
      eclats = eclats.filter((e) => e.t < 0.9);
      if (jeu.fini) return;
      if (entreVagues > 0) {
        avancerTirs(dt);
        entreVagues -= dt;
        if (entreVagues <= 0) {
          bilan = [];
          nouvelleVague();
        }
        jeu.score = score;
        return;
      }
      // Arrivée du charbon
      if (aLancer > 0) {
        prochain -= dt;
        if (prochain <= 0) {
          aLancer--;
          lancerMenace(20 + rng() * (L - 40), -10);
          prochain = Math.max(0.3, 1.3 - vague * 0.1) * (0.5 + rng());
        }
      }
      for (const c of corbeaux) {
        c.x += c.v * dt;
        c.prochain -= dt;
        if (c.largues > 0 && c.prochain <= 0 && c.x > 30 && c.x < L - 30) {
          c.largues--;
          c.prochain = 1.2 + rng();
          lancerMenace(c.x, c.y + 10);
        }
      }
      corbeaux = corbeaux.filter((c) => c.x > -60 && c.x < L + 60);
      for (const m of [...menaces]) {
        const dx = m.tx - m.x;
        const dy = m.ty - m.y;
        const d = Math.hypot(dx, dy);
        const pasM = m.v * dt;
        if (d <= pasM) {
          menaces.splice(menaces.indexOf(m), 1);
          impact(m);
          if (jeu.fini) return;
          continue;
        }
        m.x += (dx / d) * pasM;
        m.y += (dy / d) * pasM;
        if (m.sorte === "double" && m.y > m.divY) {
          menaces.splice(menaces.indexOf(m), 1);
          for (let k = 0; k < (vague >= 7 ? 3 : 2); k++) {
            lancerMenace(m.x, m.y, "charbon");
            menaces[menaces.length - 1].v = m.v;
          }
          fx.gerbe(m.x, m.y, ["rgb(255, 120, 40)"], 6, 80, { taille: 2 });
        }
      }
      avancerTirs(dt);
      // Ce qui traverse un éclat est arrêté
      for (const e of eclats) {
        const r = rayon(e);
        for (const m of [...menaces])
          if (Math.hypot(m.x - e.x, m.y - e.y) < r + 5) {
            menaces.splice(menaces.indexOf(m), 1);
            detruire(m, e.gen);
          }
        for (const c of [...corbeaux])
          if (Math.hypot(c.x - e.x, c.y - e.y) < r + 12) {
            corbeaux.splice(corbeaux.indexOf(c), 1);
            score += 100;
            fx.flotte(c.x, c.y - 14, "+100 corbeau", pal.accent2, 16);
            fx.gerbe(c.x, c.y, ["rgb(30, 30, 40)", pal.neige], 14, 140, { forme: "carre", taille: 3 });
          }
      }
      if (aLancer === 0 && !menaces.length && !corbeaux.some((c) => c.largues > 0)) {
        corbeaux = [];
        finDeVague();
      }
      jeu.score = score;
    },
    dessiner(g: CanvasRenderingContext2D) {
      ciel(g, pal, L, H, etoiles, temps);
      // Lune, collines, forêt à l'horizon
      g.fillStyle = teinte(pal.neige, 0.14);
      g.beginPath();
      g.arc(296, 92, 36, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "rgb(246, 246, 236)";
      g.beginPath();
      g.arc(296, 92, 20, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "rgba(200, 200, 190, 0.5)";
      for (const [cx2, cy2, cr] of [[290, 86, 4], [302, 99, 3], [301, 84, 2]]) {
        g.beginPath();
        g.arc(cx2, cy2, cr, 0, Math.PI * 2);
        g.fill();
      }
      g.fillStyle = "rgba(255,255,255,0.12)";
      g.beginPath();
      g.moveTo(0, SOL - 40);
      g.quadraticCurveTo(90, SOL - 92, 180, SOL - 52);
      g.quadraticCurveTo(270, SOL - 102, L, SOL - 46);
      g.lineTo(L, SOL);
      g.lineTo(0, SOL);
      g.fill();
      g.fillStyle = teinte(assombrir(pal.sapin, 0.6), 0.75);
      for (const [fx2, fh] of FORET) {
        g.beginPath();
        g.moveTo(fx2 - fh * 0.32, SOL - 4);
        g.lineTo(fx2, SOL - 4 - fh);
        g.lineTo(fx2 + fh * 0.32, SOL - 4);
        g.fill();
      }
      g.save();
      fx.decaler(g);
      // Traînées de fumée du charbon
      g.lineCap = "round";
      for (const m of menaces) {
        const d = g.createLinearGradient(m.x0, m.y0, m.x, m.y);
        d.addColorStop(0, "rgba(70, 64, 80, 0)");
        d.addColorStop(0.75, m.sorte === "comete" ? "rgba(255, 150, 60, 0.35)" : "rgba(120, 112, 130, 0.4)");
        d.addColorStop(1, m.sorte === "comete" ? "rgba(255, 190, 90, 0.9)" : "rgba(255, 140, 60, 0.75)");
        g.strokeStyle = d;
        g.lineWidth = m.sorte === "comete" ? 4 : 3;
        g.beginPath();
        g.moveTo(m.x0, m.y0);
        g.lineTo(m.x, m.y);
        g.stroke();
      }
      g.lineCap = "butt";
      for (const m of menaces) {
        const gros = m.sorte === "double" ? 1.3 : 1;
        const lueur = g.createRadialGradient(m.x, m.y, 2, m.x, m.y, 14 * gros);
        lueur.addColorStop(0, teinte("rgb(255, 150, 50)", 0.55 + 0.2 * Math.sin(temps * 18 + m.x)));
        lueur.addColorStop(1, "rgba(255, 120, 40, 0)");
        g.fillStyle = lueur;
        g.beginPath();
        g.arc(m.x, m.y, 14 * gros, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = "rgb(40, 36, 46)";
        g.strokeStyle = pal.encre;
        g.lineWidth = 1.5;
        g.beginPath();
        const rr = 6.5 * gros;
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * Math.PI * 2 + m.x0 * 0.1;
          const q = rr * (k % 2 ? 0.78 : 1.12);
          g.lineTo(m.x + Math.cos(a) * q, m.y + Math.sin(a) * q);
        }
        g.closePath();
        g.fill();
        g.stroke();
        g.fillStyle = "rgb(255, 150, 60)";
        g.fillRect(m.x - 2, m.y - 1, 2.5, 2.5);
        g.fillRect(m.x + 1.5, m.y + 1.5, 1.6, 1.6);
        if (m.sorte === "double") {
          g.strokeStyle = "rgba(255, 170, 80, 0.9)";
          g.lineWidth = 1.2;
          g.beginPath();
          g.moveTo(m.x - 4, m.y - 4);
          g.lineTo(m.x + 1, m.y);
          g.lineTo(m.x - 2, m.y + 5);
          g.stroke();
        }
      }
      // Corbeaux
      for (const c of corbeaux) {
        const b = Math.sin(temps * 14) * 7;
        g.fillStyle = "rgb(24, 24, 34)";
        g.strokeStyle = pal.encre;
        g.lineWidth = 1.5;
        g.beginPath();
        g.ellipse(c.x, c.y, 11, 6, 0, 0, Math.PI * 2);
        g.fill();
        g.beginPath();
        g.moveTo(c.x - 3, c.y - 2);
        g.quadraticCurveTo(c.x - 12, c.y - 10 - b, c.x - 22, c.y - 4 - b);
        g.quadraticCurveTo(c.x - 12, c.y + 1, c.x - 3, c.y + 2);
        g.moveTo(c.x + 3, c.y - 2);
        g.quadraticCurveTo(c.x + 12, c.y - 10 - b, c.x + 22, c.y - 4 - b);
        g.quadraticCurveTo(c.x + 12, c.y + 1, c.x + 3, c.y + 2);
        g.fill();
        const tete = Math.sign(c.v) * 11;
        g.beginPath();
        g.arc(c.x + tete, c.y - 2, 4.5, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = "rgb(240, 190, 60)";
        g.beginPath();
        g.moveTo(c.x + tete + Math.sign(c.v) * 4, c.y - 3);
        g.lineTo(c.x + tete + Math.sign(c.v) * 10, c.y - 1);
        g.lineTo(c.x + tete + Math.sign(c.v) * 4, c.y + 1);
        g.fill();
        if (c.largues > 0) {
          // Un sac de charbon dans les pattes
          g.fillStyle = "rgb(60, 52, 60)";
          g.beginPath();
          g.ellipse(c.x, c.y + 9, 4, 5, 0, 0, Math.PI * 2);
          g.fill();
        }
      }
      // Boules en vol, et la croix de visée
      for (const t of tirs) {
        g.strokeStyle = "rgba(255,255,255,0.7)";
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(t.tx - 6, t.ty - 6);
        g.lineTo(t.tx + 6, t.ty + 6);
        g.moveTo(t.tx + 6, t.ty - 6);
        g.lineTo(t.tx - 6, t.ty + 6);
        g.stroke();
        g.fillStyle = pal.neige;
        g.strokeStyle = pal.encre;
        g.lineWidth = 1.5;
        g.beginPath();
        g.arc(t.x, t.y, 4.5, 0, Math.PI * 2);
        g.fill();
        g.stroke();
      }
      // Éclats de neige : un petit nuage gonflé
      for (const e of eclats) {
        const r = rayon(e);
        if (r <= 0) continue;
        const a = e.t > 0.6 ? 1 - (e.t - 0.6) / 0.3 : 1;
        g.fillStyle = `rgba(200, 225, 255, ${0.35 * a})`;
        g.beginPath();
        g.arc(e.x, e.y, r, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = `rgba(255, 255, 255, ${0.85 * a})`;
        g.beginPath();
        for (let k = 0; k < 6; k++) {
          const an = (k / 6) * Math.PI * 2 + e.x * 0.05;
          g.moveTo(e.x + Math.cos(an) * r * 0.45 + r * 0.42, e.y + Math.sin(an) * r * 0.45);
          g.arc(e.x + Math.cos(an) * r * 0.45, e.y + Math.sin(an) * r * 0.45, r * 0.42, 0, Math.PI * 2);
        }
        g.moveTo(e.x + r * 0.5, e.y);
        g.arc(e.x, e.y, r * 0.5, 0, Math.PI * 2);
        g.fill();
      }
      // Le village : sol, guirlandes, maisons, forts
      const sol = g.createLinearGradient(0, SOL, 0, H);
      sol.addColorStop(0, pal.neige);
      sol.addColorStop(1, "rgb(214, 228, 248)");
      g.fillStyle = sol;
      g.fillRect(0, SOL, L, H - SOL);
      g.strokeStyle = pal.encre;
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(0, SOL);
      g.lineTo(L, SOL);
      g.stroke();
      for (const [a, b] of [[0, 2], [3, 5]]) {
        if (!maisons[a].debout || !maisons[b].debout) continue;
        const xa = maisons[a].x - 12;
        const xb = maisons[b].x + 12;
        const yy = SOL - 25;
        g.strokeStyle = "rgba(20, 22, 40, 0.7)";
        g.lineWidth = 1;
        g.beginPath();
        g.moveTo(xa, yy);
        g.quadraticCurveTo((xa + xb) / 2, yy + 9, xb, yy);
        g.stroke();
        for (let k = 1; k < 9; k++) {
          const u = k / 9;
          const bx = xa + (xb - xa) * u;
          const by = yy + 2 * 4.5 * u * (1 - u) * 2;
          g.fillStyle = teinte(["rgb(255, 90, 90)", "rgb(255, 214, 90)", "rgb(120, 200, 255)", "rgb(140, 240, 150)"][k % 4], 0.6 + 0.4 * Math.sin(temps * 3 + k * 1.7));
          g.beginPath();
          g.arc(bx, by + 1.5, 1.8, 0, Math.PI * 2);
          g.fill();
        }
      }
      maisons.forEach((k, i) => {
        const st = STYLES[i];
        const w = st.w;
        if (k.debout) {
          const toit = SOL - 24 - st.h;
          // Cheminée et fumée
          const chx = k.x + st.cheminee * (w / 2 - 6);
          boite(g, pal, chx - 3, toit - 2, 7, 12, "rgb(120, 60, 50)", { r: 1, ombre: 0, trait: 1.5 });
          for (let f = 0; f < 3; f++) {
            const u = ((temps * 0.5 + f / 3 + i * 0.13) % 1);
            g.fillStyle = `rgba(220, 226, 240, ${0.45 * (1 - u)})`;
            g.beginPath();
            g.arc(chx + 0.5 + Math.sin(u * 5 + i) * 3 + u * 6, toit - 6 - u * 26, 2.5 + u * 4, 0, Math.PI * 2);
            g.fill();
          }
          boite(g, pal, k.x - w / 2, SOL - 24, w, 24, st.mur, { r: 2, ombre: 2, trait: 2 });
          g.fillStyle = pal.neige;
          g.strokeStyle = pal.encre;
          g.lineWidth = 2;
          g.beginPath();
          g.moveTo(k.x - w / 2 - 4, SOL - 22);
          g.lineTo(k.x, toit);
          g.lineTo(k.x + w / 2 + 4, SOL - 22);
          g.closePath();
          g.fill();
          g.stroke();
          g.strokeStyle = st.toit;
          g.lineWidth = 2.5;
          g.beginPath();
          g.moveTo(k.x - w / 2 - 2, SOL - 21);
          g.lineTo(k.x + w / 2 + 2, SOL - 21);
          g.stroke();
          const lueur = g.createRadialGradient(k.x - 5, SOL - 12, 1, k.x - 5, SOL - 12, 13);
          lueur.addColorStop(0, "rgba(255, 210, 110, 0.5)");
          lueur.addColorStop(1, "rgba(255, 210, 110, 0)");
          g.fillStyle = lueur;
          g.fillRect(k.x - 18, SOL - 25, 26, 25);
          g.fillStyle = "rgb(255, 216, 120)";
          g.fillRect(k.x - 9, SOL - 16, 8, 7);
          g.fillStyle = "rgba(120, 70, 40, 0.8)";
          g.fillRect(k.x - 5.5, SOL - 16, 1, 7);
          boite(g, pal, k.x + 3, SOL - 13, 6, 13, assombrir(st.mur, 0.35), { r: 1, ombre: 0, trait: 1.2 });
        } else {
          g.fillStyle = "rgb(56, 48, 54)";
          g.beginPath();
          g.moveTo(k.x - w / 2 - 2, SOL);
          g.lineTo(k.x - 10, SOL - 10);
          g.lineTo(k.x - 2, SOL - 6);
          g.lineTo(k.x + 6, SOL - 14);
          g.lineTo(k.x + w / 2 + 2, SOL);
          g.fill();
          if (k.feu > 0) {
            g.fillStyle = teinte("rgb(255, 140, 40)", 0.5 * k.feu * (0.7 + 0.3 * Math.sin(temps * 15 + k.x)));
            g.beginPath();
            g.ellipse(k.x, SOL - 12, 7, 12, 0, 0, Math.PI * 2);
            g.fill();
          }
          for (let f = 0; f < 2; f++) {
            const u = ((temps * 0.4 + f / 2 + i * 0.2) % 1);
            g.fillStyle = `rgba(70, 66, 80, ${0.5 * (1 - u)})`;
            g.beginPath();
            g.arc(k.x + Math.sin(u * 4) * 4, SOL - 14 - u * 34, 3 + u * 6, 0, Math.PI * 2);
            g.fill();
          }
        }
      });
      forts.forEach((f, i) => {
        if (f.debout) {
          // Fort de neige crénelé, numéroté (touches 1, 2, 3)
          boite(g, pal, f.x - 21, SOL - 18, 42, 18, "rgb(240, 246, 255)", { r: 2, ombre: 2, trait: 2.2 });
          for (let k = 0; k < 4; k++) boite(g, pal, f.x - 21 + k * 11.3, SOL - 25, 7.5, 8, "rgb(240, 246, 255)", { r: 1.5, ombre: 0, trait: 2 });
          g.strokeStyle = "rgba(120, 150, 200, 0.45)";
          g.lineWidth = 1;
          g.beginPath();
          g.moveTo(f.x - 19, SOL - 9);
          g.lineTo(f.x + 19, SOL - 9);
          for (const bx of [-12, 2, 14]) {
            g.moveTo(f.x + bx, SOL - 17);
            g.lineTo(f.x + bx, SOL - 9);
          }
          for (const bx of [-6, 8]) {
            g.moveTo(f.x + bx, SOL - 9);
            g.lineTo(f.x + bx, SOL - 1);
          }
          g.stroke();
          texte(g, pal, String(i + 1), f.x, SOL - 9, { taille: 9, couleur: "rgb(90, 112, 160)" });
          g.strokeStyle = pal.encre;
          g.lineWidth = 1.5;
          g.beginPath();
          g.moveTo(f.x + 17, SOL - 25);
          g.lineTo(f.x + 17, SOL - 40);
          g.stroke();
          g.fillStyle = f.boules > 0 ? pal.accent : "rgb(150, 150, 160)";
          g.beginPath();
          const ond = Math.sin(temps * 5 + i) * 1.5;
          g.moveTo(f.x + 17, SOL - 40);
          g.lineTo(f.x + 28, SOL - 37 + ond);
          g.lineTo(f.x + 17, SOL - 33);
          g.fill();
        } else {
          g.fillStyle = "rgb(150, 156, 170)";
          g.strokeStyle = pal.encre;
          g.lineWidth = 2;
          g.beginPath();
          g.moveTo(f.x - 22, SOL);
          g.lineTo(f.x - 14, SOL - 9);
          g.lineTo(f.x - 4, SOL - 5);
          g.lineTo(f.x + 6, SOL - 12);
          g.lineTo(f.x + 22, SOL);
          g.closePath();
          g.fill();
          g.stroke();
        }
        // Réserve de boules
        for (let k = 0; k < f.boules; k++) {
          const ligne = k < 4 ? 0 : k < 7 ? 1 : k < 9 ? 2 : 3;
          const dans = k < 4 ? k : k < 7 ? k - 4 : k < 9 ? k - 7 : 0;
          const n = 4 - ligne;
          g.fillStyle = pal.neige;
          g.strokeStyle = pal.encre;
          g.lineWidth = 1;
          g.beginPath();
          g.arc(f.x - ((n - 1) * 7) / 2 + dans * 7, SOL + 29 - ligne * 6.2, 3.4, 0, Math.PI * 2);
          g.fill();
          g.stroke();
        }
      });
      fx.dessiner(g, pal);
      g.restore();
      bandeau(g, pal, L, `${score} pts`, vague ? `vague ${vague}` : "");
      if (bilan.length) {
        boite(g, pal, 40, 170, L - 80, 26 + bilan.length * 22, pal.creme, { r: 14, ombre: 5 });
        bilan.forEach((l, i) => texte(g, pal, l, L / 2, 194 + i * 22, { taille: i === 0 ? 18 : 12, gras: i !== 1, mono: i === 2 }));
      }
      if (messageT > 0) pastille(g, pal, message, L / 2, 300, 14);
      fx.voile(g, L, H);
    },
    saisie(e: Saisie) {
      if (e.type === "down") tirer(e.x, e.y);
      else if (e.type === "keydown" && ["1", "2", "3"].includes(e.key)) {
        // Clavier : tir droit au-dessus du fort choisi
        const f = FORTS[Number(e.key) - 1];
        tirer(f, 260);
      }
    },
  };
  function rayon(e: Eclat) {
    if (e.t < 0.3) return e.R * borne(e.t / 0.3, 0, 1);
    if (e.t < 0.6) return e.R;
    return e.R * Math.max(0, 1 - (e.t - 0.6) / 0.3);
  }
  return jeu;
};
