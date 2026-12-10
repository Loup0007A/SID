import { assombrir, bandeau, boite, cadeau, ciel, eclaircir, Effets, etoile, flocons, note, pentatonique, rond, teinte, texte, type CreerJeu, type Saisie } from "./moteur";

/**
 * Livraison par la cheminée : 60 secondes. Le traîneau survole les toits,
 * qui défilent de plus en plus vite. Toucher (ou espace) lâche un cadeau ;
 * l'ombre sur les toits montre où il tomberait.
 * - Dans une cheminée : 50 points + 10 par livraison réussie d'affilée
 *   (série de 10 au plus), +25 en plein centre.
 * - Maison illuminée (guirlande) : points doublés.
 * - Cheminée qui fume (feu allumé) : −30 et la série repart de zéro.
 * - Sur un toit ou contre une cheminée : −10 et la série repart de zéro.
 */
const L = 360;
const H = 540;
const SOL = H - 30;
const DUREE = 60;
const TX = 96;
const TY = 108;
const G = 900; // gravité des cadeaux
const V0 = 60; // vitesse verticale au lâcher

type Maison = {
  x: number;
  w: number;
  h: number;
  cx: number;
  cw: number;
  feu: boolean;
  doree: boolean;
  livree: boolean;
  couleur: string;
  fenetres: boolean[];
  couronne: boolean;
};
type Paquet = { x: number; y: number; vy: number; rot: number; couleur: string; ruban: string };
type Silhouette = { x: number; w: number; h: number };

export const cheminees: CreerJeu = ({ pal, rng }) => {
  const fx = new Effets(rng);
  const etoiles = flocons(34, L, 200, rng);
  const neige = flocons(30, L, H, rng);
  const murs = ["rgb(196, 128, 74)", "rgb(176, 96, 70)", "rgb(214, 170, 120)", "rgb(150, 110, 150)", "rgb(120, 150, 170)"];
  const maisons: Maison[] = [];
  const paquets: Paquet[] = [];
  const ville: Silhouette[] = Array.from({ length: 10 }, (_, i) => ({ x: i * 46, w: 30 + rng() * 26, h: 40 + rng() * 60 }));
  let temps = 0;
  let reste = DUREE;
  let score = 0;
  let serie = 0;
  let livrees = 0;
  let recharge = 0;
  let decor = 0;
  let message = "Touche pour lâcher un cadeau : vise avec l'ombre";
  let messageT = 2.6;

  const ecoule = () => DUREE - reste;
  const vitesse = () => 125 + ecoule() * 2.6;
  const toitY = (m: Maison, x: number) => {
    const haut = SOL - m.h;
    const centre = m.x + m.w / 2;
    return haut - 42 * Math.max(0, 1 - Math.abs(x - centre) / (m.w / 2 + 8));
  };
  const bordCheminee = (m: Maison) => toitY(m, m.x + m.cx) - 26;

  function ajouter(x: number) {
    const w = 96 + rng() * 60;
    const cw = Math.max(18, 34 - ecoule() * 0.25) + rng() * 6;
    maisons.push({
      x,
      w,
      h: 80 + rng() * 110,
      cx: w * (0.2 + rng() * 0.6),
      cw,
      feu: ecoule() > 8 && rng() < 0.24,
      doree: ecoule() > 4 && rng() < 0.15,
      livree: false,
      couleur: murs[Math.floor(rng() * murs.length)],
      fenetres: Array.from({ length: 6 }, () => rng() < 0.6),
      couronne: rng() < 0.5,
    });
  }
  let x0 = 210;
  while (x0 < L + 200) {
    ajouter(x0);
    x0 += maisons[maisons.length - 1].w + 40 + rng() * 70;
  }

  // Où tomberait un cadeau lâché maintenant : on suit sa chute pendant que
  // les toits défilent (vitesse supposée constante).
  function prevision() {
    const v = vitesse();
    let yPrec = TY + 16;
    for (let t = 0.01; t < 2.5; t += 0.01) {
      const y = TY + 16 + V0 * t + 0.5 * G * t * t;
      const xMaisons = TX + 4 + v * t; // point des toits (position actuelle) sous le cadeau à l'instant t
      const m = maisons.find((k) => xMaisons > k.x - 6 && xMaisons < k.x + k.w + 6);
      if (m) {
        const chx = m.x + m.cx;
        const bord = bordCheminee(m);
        if (Math.abs(xMaisons - chx) < m.cw / 2 - 2 && yPrec < bord && y >= bord) return { x: xMaisons, y: bord, m, cheminee: true };
        if (Math.abs(xMaisons - chx) < m.cw / 2 + 4 && y >= bord) return { x: xMaisons, y: bord, m, cheminee: false };
        const toit = toitY(m, xMaisons);
        if (y >= toit) return { x: xMaisons, y: toit, m, cheminee: false };
      } else if (y >= SOL) return { x: xMaisons, y: SOL, m: null, cheminee: false };
      yPrec = y;
    }
    return null;
  }

  function lacher() {
    if (jeu.fini || recharge > 0 || paquets.length >= 2) return;
    recharge = 0.32;
    const c = [pal.accent, pal.sapin, pal.accent2, pal.creme2][Math.floor(fx.decor() * 4)];
    paquets.push({ x: TX + 4, y: TY + 16, vy: V0, rot: 0, couleur: c, ruban: c === pal.accent2 ? pal.accent : pal.accent2 });
  }

  function rate(x: number, y: number, c: string) {
    serie = 0;
    score = Math.max(0, score - 10);
    fx.gerbe(x, y, [pal.neige, c], 10, 120, { gravite: 300 });
    fx.flotte(x, y - 14, "−10", pal.creme, 13);
  }

  const jeu = {
    largeur: L,
    hauteur: H,
    score: 0,
    fini: false,
    maj(dt: number) {
      fx.maj(dt);
      temps += dt;
      messageT -= dt;
      const v = jeu.fini ? 40 : vitesse();
      for (const f of neige) {
        f.y += f.v * dt;
        f.x -= v * 0.3 * dt;
        if (f.y > H) f.y = -4;
        if (f.x < 0) f.x += L;
      }
      for (const s of ville) {
        s.x -= v * 0.25 * dt;
        if (s.x + s.w < 0) s.x += 460;
      }
      if (jeu.fini) return;
      reste -= dt;
      if (reste <= 0) {
        reste = 0;
        jeu.fini = true;
        message = `Tournée finie : ${livrees} cadeau${livrees > 1 ? "x" : ""} livré${livrees > 1 ? "s" : ""}`;
        messageT = 99;
        return;
      }
      recharge = Math.max(0, recharge - dt);
      decor += v * dt;
      for (const m of maisons) m.x -= v * dt;
      while (maisons.length && maisons[0].x + maisons[0].w < -20) maisons.shift();
      const der = maisons[maisons.length - 1];
      if (der.x + der.w < L + 60) ajouter(der.x + der.w + 36 + rng() * 80);
      if (Math.floor(temps * 30) % 2 === 0) fx.trace(TX - 26 + fx.decor() * 6, TY + 14 + Math.sin(temps * 3) * 4, teinte(pal.accent2, 0.8), 2, 0.5);

      for (const p of [...paquets]) {
        const yAvant = p.y;
        p.vy += G * dt;
        p.y += p.vy * dt;
        p.rot += dt * 4;
        const m = maisons.find((k) => p.x > k.x - 6 && p.x < k.x + k.w + 6);
        if (!m) {
          if (p.y > SOL - 6) {
            paquets.splice(paquets.indexOf(p), 1);
            rate(p.x, SOL - 4, p.couleur);
          }
          continue;
        }
        const chx = m.x + m.cx;
        const bord = bordCheminee(m);
        const dx = Math.abs(p.x - chx);
        // Passage du bord de la cheminée entre deux images : livraison.
        if (dx < m.cw / 2 - 2 && yAvant < bord && p.y >= bord && !m.livree) {
          paquets.splice(paquets.indexOf(p), 1);
          m.livree = true;
          if (m.feu) {
            score = Math.max(0, score - 30);
            serie = 0;
            fx.gerbe(chx, bord, [pal.accent, pal.accent2, "rgb(120,120,120)"], 16, 160, { gravite: -60 });
            fx.flotte(chx, bord - 20, "−30, du feu !", pal.accent, 15);
            fx.secouer(5);
          } else {
            const centre = dx < m.cw * 0.18;
            let gain = 50 + 10 * Math.min(serie, 10) + (centre ? 25 : 0);
            if (m.doree) gain *= 2;
            serie++;
            livrees++;
            score += gain;
            note(pentatonique(5 + Math.min(serie, 10)), 0.6, 0.12);
            fx.gerbe(chx, bord, m.doree ? [pal.accent2, pal.neige] : [pal.accent2, pal.neige, pal.accent], m.doree ? 28 : 18, 180, { forme: "etoile", gravite: 120, taille: 3 });
            fx.flotte(chx, bord - 22, `${centre ? "Pile ! " : ""}+${gain}`, pal.accent2, 16 + Math.min(serie, 6));
            if (m.doree) fx.flash(pal.accent2, 0.2);
          }
          continue;
        }
        // Contre la cheminée, sur le toit, ou dans une cheminée déjà servie
        if ((dx < m.cw / 2 + 4 && p.y >= bord) || p.y >= toitY(m, p.x) - 6) {
          paquets.splice(paquets.indexOf(p), 1);
          rate(p.x, Math.min(p.y, toitY(m, p.x)), p.couleur);
        }
      }
      jeu.score = score;
    },
    dessiner(g: CanvasRenderingContext2D) {
      ciel(g, pal, L, H, etoiles, temps);
      // Lune et halo
      g.fillStyle = teinte(pal.neige, 0.12);
      g.beginPath();
      g.arc(296, 74, 40, 0, Math.PI * 2);
      g.fill();
      rond(g, pal, 296, 74, 22, pal.neige, { ombre: 0, trait: 0 });
      g.fillStyle = teinte(pal.creme2, 0.9);
      g.beginPath();
      g.arc(289, 69, 4, 0, Math.PI * 2);
      g.arc(302, 82, 3, 0, Math.PI * 2);
      g.fill();
      // Ville lointaine (parallaxe)
      g.fillStyle = assombrir(pal.fond, 0.3);
      for (const s of ville) {
        g.fillRect(s.x, SOL - 120 - s.h, s.w, s.h + 120);
        g.fillStyle = teinte(pal.accent2, 0.35);
        for (let k = 0; k < 3; k++) g.fillRect(s.x + 6 + (k % 2) * 12, SOL - 110 - s.h + k * 14, 4, 5);
        g.fillStyle = assombrir(pal.fond, 0.3);
      }
      g.save();
      fx.decaler(g);
      // Maisons
      for (const m of maisons) {
        const haut = SOL - m.h;
        boite(g, pal, m.x, haut, m.w, m.h + 10, m.couleur, { r: 2, ombre: 3 });
        // Briques discrètes
        g.strokeStyle = teinte(pal.encre, 0.08);
        g.lineWidth = 1;
        for (let y = haut + 10; y < SOL; y += 12) {
          g.beginPath();
          g.moveTo(m.x + 2, y);
          g.lineTo(m.x + m.w - 2, y);
          g.stroke();
        }
        m.fenetres.forEach((on, i) => {
          const fx0 = m.x + 14 + (i % 3) * ((m.w - 40) / 2);
          const fy0 = haut + 18 + Math.floor(i / 3) * 34;
          if (fy0 + 20 > SOL - 26) return;
          const lueur = on && Math.sin(temps * 3 + i + m.x * 0.01) > -0.9;
          if (lueur) {
            g.fillStyle = teinte(pal.accent2, 0.25);
            g.fillRect(fx0 - 4, fy0 - 4, 22, 26);
          }
          boite(g, pal, fx0, fy0, 14, 18, lueur ? pal.accent2 : assombrir(m.couleur, 0.35), { r: 2, ombre: 0, trait: 2 });
          g.strokeStyle = pal.encre;
          g.lineWidth = 1.2;
          g.beginPath();
          g.moveTo(fx0 + 7, fy0);
          g.lineTo(fx0 + 7, fy0 + 18);
          g.moveTo(fx0, fy0 + 9);
          g.lineTo(fx0 + 14, fy0 + 9);
          g.stroke();
        });
        // Porte et couronne
        const px = m.x + m.w / 2 - 10;
        boite(g, pal, px, SOL - 30, 20, 30, assombrir(m.couleur, 0.45), { r: 3, ombre: 0, trait: 2 });
        if (m.couronne) {
          g.strokeStyle = pal.sapin;
          g.lineWidth = 3.5;
          g.beginPath();
          g.arc(px + 10, SOL - 20, 5, 0, Math.PI * 2);
          g.stroke();
          rond(g, pal, px + 10, SOL - 14, 2, pal.accent, { ombre: 0, trait: 0 });
        }
        // Toit enneigé
        g.fillStyle = assombrir(pal.accentCarte, 0.1);
        g.beginPath();
        g.moveTo(m.x - 8, haut + 2);
        g.lineTo(m.x + m.w / 2, haut - 42);
        g.lineTo(m.x + m.w + 8, haut + 2);
        g.closePath();
        g.fill();
        g.lineWidth = 3;
        g.strokeStyle = pal.encre;
        g.stroke();
        g.fillStyle = pal.neige;
        g.beginPath();
        g.moveTo(m.x - 8, haut + 2);
        g.lineTo(m.x + m.w / 2, haut - 42);
        g.lineTo(m.x + m.w + 8, haut + 2);
        g.lineTo(m.x + m.w + 2, haut + 2);
        g.lineTo(m.x + m.w / 2, haut - 34);
        g.lineTo(m.x - 2, haut + 2);
        g.closePath();
        g.fill();
        // Guirlande des maisons illuminées
        if (m.doree) {
          for (let k = 0; k <= 8; k++) {
            const t = k / 8;
            const gx = m.x - 4 + t * (m.w + 8);
            const gy = toitY(m, gx) + 6;
            const allume = Math.sin(temps * 6 + k) > 0;
            rond(g, pal, gx, gy, 3, allume ? [pal.accent2, pal.accent, pal.sapin][k % 3] : assombrir(pal.accent2, 0.4), { ombre: 0, trait: 1.2 });
          }
          etoile(g, m.x + m.w / 2, haut - 50, 9, 4, pal.accent2, pal.encre, 0);
        }
        // Cheminée
        const chx = m.x + m.cx;
        const top = bordCheminee(m);
        boite(g, pal, chx - m.cw / 2, top, m.cw, toitY(m, chx) - top + 10, "rgb(170, 70, 56)", { r: 2, ombre: 2, trait: 2.5 });
        boite(g, pal, chx - m.cw / 2 - 4, top - 4, m.cw + 8, 8, m.livree && !m.feu ? pal.accent2 : pal.neige, { r: 2, ombre: 0, trait: 2 });
        g.fillStyle = pal.encre;
        g.fillRect(chx - m.cw / 2 + 4, top - 1, m.cw - 8, 3);
        if (m.feu) {
          for (let k = 0; k < 3; k++) {
            const a = (temps * 1.5 + k / 3) % 1;
            g.fillStyle = `rgba(200, 200, 210, ${0.6 * (1 - a)})`;
            g.beginPath();
            g.arc(chx + Math.sin(a * 6 + k) * 6, top - 8 - a * 40, 6 + a * 10, 0, Math.PI * 2);
            g.fill();
          }
          g.fillStyle = teinte(pal.accent, 0.85);
          g.beginPath();
          g.arc(chx, top - 2, 5 + Math.sin(temps * 20) * 1.5, Math.PI, 0);
          g.fill();
        }
      }
      // Sol enneigé
      g.fillStyle = pal.neige;
      g.fillRect(0, SOL, L, H - SOL);
      g.strokeStyle = pal.encre;
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(0, SOL);
      g.lineTo(L, SOL);
      g.stroke();
      // Visée : l'ombre du cadeau sur les toits
      if (!jeu.fini) {
        const p = prevision();
        if (p) {
          const bon = p.cheminee && p.m && !p.m.livree && !p.m.feu;
          const coul = bon ? pal.accent2 : p.cheminee && p.m?.feu ? pal.accent : pal.neige;
          g.strokeStyle = teinte(coul, 0.55);
          g.lineWidth = 2;
          g.setLineDash([4, 6]);
          g.beginPath();
          g.moveTo(p.x, p.y - 4);
          g.lineTo(p.x, p.y - 40);
          g.stroke();
          g.setLineDash([]);
          g.fillStyle = teinte(coul, bon ? 0.7 : 0.45);
          g.beginPath();
          g.ellipse(p.x, p.y - 2, 9, 3.5, 0, 0, Math.PI * 2);
          g.fill();
        }
      }
      for (const f of neige) {
        g.fillStyle = "rgba(255,255,255,0.6)";
        g.beginPath();
        g.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        g.fill();
      }
      for (const p of paquets) {
        g.save();
        g.translate(p.x, p.y);
        g.rotate(Math.sin(p.rot) * 0.3);
        cadeau(g, pal, -8, -8, 16, 16, p.couleur, p.ruban, 2, true);
        g.restore();
      }
      // Traîneau, Père Noël et deux rennes
      const by = TY + Math.sin(temps * 3) * 4;
      for (let k = 0; k < 2; k++) {
        const rx = TX + 70 + k * 34;
        const ry = by - 4 + Math.sin(temps * 6 + k) * 3;
        const pattes = Math.sin(temps * 12 + k) * 3;
        g.strokeStyle = "rgb(110, 72, 44)";
        g.lineWidth = 2.5;
        g.beginPath();
        g.moveTo(rx - 5, ry + 7);
        g.lineTo(rx - 7 - pattes, ry + 15);
        g.moveTo(rx + 5, ry + 7);
        g.lineTo(rx + 7 + pattes, ry + 15);
        g.stroke();
        rond(g, pal, rx, ry, 10, "rgb(150, 98, 60)", { ombre: 2, trait: 2 });
        rond(g, pal, rx + 10, ry - 8, 6, "rgb(150, 98, 60)", { ombre: 0, trait: 2 });
        rond(g, pal, rx + 15, ry - 7, 2.4, k === 1 ? pal.accent : pal.encre, { ombre: 0, trait: 0 });
        if (k === 1) {
          g.fillStyle = teinte(pal.accent, 0.3 + 0.2 * Math.sin(temps * 9));
          g.beginPath();
          g.arc(rx + 15, ry - 7, 6, 0, Math.PI * 2);
          g.fill();
        }
        g.strokeStyle = "rgb(110, 72, 44)";
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(rx + 8, ry - 13);
        g.lineTo(rx + 5, ry - 21);
        g.lineTo(rx + 1, ry - 22);
        g.moveTo(rx + 12, ry - 13);
        g.lineTo(rx + 15, ry - 21);
        g.lineTo(rx + 19, ry - 22);
        g.stroke();
      }
      g.strokeStyle = "rgb(110, 72, 44)";
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(TX + 22, by);
      g.lineTo(TX + 62, by - 2);
      g.lineTo(TX + 96, by - 4);
      g.stroke();
      rond(g, pal, TX + 2, by - 16, 8, "rgb(255, 214, 178)", { ombre: 0, trait: 2 });
      g.fillStyle = pal.accent;
      g.beginPath();
      g.moveTo(TX - 7, by - 20);
      g.lineTo(TX + 9, by - 20);
      g.lineTo(TX + 8, by - 32);
      g.closePath();
      g.fill();
      g.strokeStyle = pal.encre;
      g.lineWidth = 1.5;
      g.stroke();
      rond(g, pal, TX + 8, by - 32, 2.5, pal.neige, { ombre: 0, trait: 1 });
      g.fillStyle = pal.neige;
      g.beginPath();
      g.arc(TX + 2, by - 12, 5.5, 0, Math.PI);
      g.fill();
      // Hotte qui déborde
      cadeau(g, pal, TX - 20, by - 22, 13, 13, pal.sapin, pal.accent2, 0);
      cadeau(g, pal, TX - 10, by - 18, 10, 10, pal.accent2, pal.accent, 0);
      boite(g, pal, TX - 22, by - 8, 46, 18, pal.accent, { r: 7, ombre: 3, trait: 2.5 });
      g.fillStyle = eclaircir(pal.accent, 0.3);
      g.fillRect(TX - 18, by - 5, 38, 3);
      g.strokeStyle = pal.accent2;
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(TX - 22, by + 16);
      g.lineTo(TX + 20, by + 16);
      g.quadraticCurveTo(TX + 32, by + 16, TX + 28, by + 6);
      g.stroke();
      // Recharge
      if (recharge > 0) {
        g.strokeStyle = pal.accent2;
        g.lineWidth = 3;
        g.beginPath();
        g.arc(TX, by + 30, 7, -Math.PI / 2, -Math.PI / 2 + (1 - recharge / 0.32) * Math.PI * 2);
        g.stroke();
      }
      fx.dessiner(g, pal);
      g.restore();
      bandeau(g, pal, L, `${score} pts`, `${Math.ceil(reste)} s`);
      // Série
      if (serie > 1) {
        boite(g, pal, L / 2 - 38, 42, 76, 22, pal.accent2, { r: 11, ombre: 2, trait: 2 });
        texte(g, pal, `série ×${serie}`, L / 2, 53, { taille: 12, mono: true });
      }
      if (messageT > 0) {
        g.font = `800 15px "Archivo", system-ui, sans-serif`;
        const w = (g.measureText?.(message)?.width ?? 200) + 30;
        boite(g, pal, L / 2 - w / 2, 220, w, 34, pal.encre, { r: 17, ombre: 3, trait: 0 });
        texte(g, pal, message, L / 2, 237, { taille: 15, couleur: pal.creme });
      }
      fx.voile(g, L, H);
    },
    saisie(e: Saisie) {
      if (e.type === "down" || (e.type === "keydown" && (e.key === " " || e.key === "ArrowDown" || e.key === "Enter"))) lacher();
    },
  };
  return jeu;
};
