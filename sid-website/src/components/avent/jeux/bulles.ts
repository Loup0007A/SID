import { bandeau, bille, borne, boite, cadeau, Effets, etoile, lutin, mmss, note, pastille, pentatonique, teinte, type CreerJeu, type Saisie } from "./moteur";

/**
 * Les Boules du sapin (case 17) : un lance-boules au pied du sapin.
 * Vise (pose le doigt et glisse, puis lâche ; souris ; ou ← → et espace) et
 * accroche les boules par couleur : 3 ou plus de la même couleur se
 * décrochent (10 points chacune) ; celles qui ne tiennent plus au sapin
 * tombent (25 points chacune, +100 si 5 ou plus). Toucher la chaussette
 * échange la boule à tirer avec la suivante. Une rangée descend
 * régulièrement, et aussitôt après 5 tirs ratés d'affilée (puis 4, puis 3).
 * Sapin vidé : +1 000. Une boule sous la ligne de neige : fin de partie.
 * La partie dure au plus 3 minutes.
 */
const L = 360;
const H = 540;
const DUREE = 180;
const R = 15.6;
const D = R * 2;
const RH = D * 0.866;
const COLS = 11;
const MUR = (L - COLS * D) / 2;
const X0 = MUR + R;
const Y0 = 64;
const NEIGE = 440;
const TIR = { x: L / 2, y: 494 };
const CHAUSSETTE = { x: 92, y: 500 };
const VITESSE = 1150;
const PAS = 1 / 240;
const ANGLE_MIN = -Math.PI + 0.18;
const ANGLE_MAX = -0.18;

/** Couleurs fixes (pas celles du thème) pour rester bien distinctes, chacune avec son symbole. */
const COULEURS = ["rgb(222, 52, 70)", "rgb(245, 186, 40)", "rgb(36, 158, 88)", "rgb(58, 128, 232)", "rgb(150, 82, 214)", "rgb(226, 232, 244)"];

type Tombe = { x: number; y: number; vx: number; vy: number; c: number; rot: number; vr: number };

export const bulles: CreerJeu = ({ pal, rng }) => {
  const fx = new Effets(rng);
  const lumieres = Array.from({ length: 26 }, () => ({ x: rng() * L, y: 40 + rng() * 380, r: 8 + rng() * 22, c: ["rgb(255, 200, 110)", "rgb(255, 120, 120)", "rgb(150, 210, 255)", "rgb(255, 240, 200)"][Math.floor(rng() * 4)], ph: rng() * 6 }));
  let lignes: number[][] = [];
  let decal = 0;
  let glisse = 0;
  let nbCouleurs = 4;
  let actuelle = 0;
  let suivante = 0;
  let angle = -Math.PI / 2;
  let visee = false;
  let gauche = false;
  let droite = false;
  let tir: { x: number; y: number; vx: number; vy: number; c: number } | null = null;
  const tombes: Tombe[] = [];
  let score = 0;
  let temps = 0;
  let reste = 0;
  let rates = 0;
  let prochaine = 16;
  let joie = 0;
  let alerte = 0;
  let message = "Glisse le doigt pour viser, lâche pour tirer";
  let messageT = 3.2;

  const decale = (r: number) => ((r + decal) & 1) === 1;
  const largeur = (r: number) => (decale(r) ? COLS - 1 : COLS);
  const px = (r: number, c: number) => X0 + c * D + (decale(r) ? R : 0);
  const py = (r: number) => Y0 + r * RH + glisse;
  const get = (r: number, c: number) => (r >= 0 && r < lignes.length && c >= 0 && c < lignes[r].length ? lignes[r][c] : -1);
  const ratesMax = () => (temps < 60 ? 5 : temps < 120 ? 4 : 3);
  const intervalle = () => Math.max(6, 16 - temps * 0.06);

  function voisins(r: number, c: number): [number, number][] {
    const v: [number, number][] = [
      [r, c - 1],
      [r, c + 1],
    ];
    const d = decale(r);
    for (const rr of [r - 1, r + 1]) {
      if (d) v.push([rr, c], [rr, c + 1]);
      else v.push([rr, c - 1], [rr, c]);
    }
    return v.filter(([a, b]) => a >= 0 && b >= 0 && b < largeur(a));
  }

  function rangee(r: number, voisine?: number[]) {
    const n = largeur(r);
    const l: number[] = [];
    for (let c = 0; c < n; c++) {
      let col = Math.floor(rng() * nbCouleurs);
      if (c > 0 && rng() < 0.42) col = l[c - 1];
      else if (voisine && rng() < 0.33) col = voisine[Math.min(voisine.length - 1, c)] ?? col;
      l.push(col);
    }
    return l;
  }

  function presentes() {
    const s = new Set<number>();
    for (const l of lignes) for (const c of l) if (c >= 0) s.add(c);
    return [...s];
  }
  function piocher() {
    const p = presentes();
    return p.length ? p[Math.floor(rng() * p.length)] : Math.floor(rng() * nbCouleurs);
  }
  function remettreAJour() {
    const p = presentes();
    if (p.length && !p.includes(actuelle)) actuelle = piocher();
    if (p.length && !p.includes(suivante)) suivante = piocher();
  }

  function remplir(n: number) {
    decal = 0;
    glisse = 0;
    lignes = [];
    for (let r = 0; r < n; r++) lignes.push(rangee(r, lignes[r - 1]));
  }
  remplir(6);
  actuelle = piocher();
  suivante = piocher();

  const derniere = () => {
    for (let r = lignes.length - 1; r >= 0; r--) if (lignes[r].some((c) => c >= 0)) return r;
    return -1;
  };

  function verifierFin() {
    const r = derniere();
    if (r >= 0 && Y0 + r * RH + R > NEIGE) {
      jeu.fini = true;
      message = "Le sapin croule sous les boules !";
      messageT = 99;
      fx.secouer(8);
      note(130, 0.7, 0.14);
    }
  }

  function ajouterRangee() {
    decal ^= 1;
    lignes.unshift(rangee(0, lignes[0]));
    glisse -= RH;
    prochaine = intervalle();
    note(196, 0.25, 0.07);
    verifierFin();
  }

  function tirer() {
    if (tir || jeu.fini) return;
    const a = borne(angle, ANGLE_MIN, ANGLE_MAX);
    tir = { x: TIR.x, y: TIR.y, vx: Math.cos(a) * VITESSE, vy: Math.sin(a) * VITESSE, c: actuelle };
    actuelle = suivante;
    suivante = piocher();
    note(pentatonique(2), 0.12, 0.05);
  }

  function echanger() {
    if (jeu.fini) return;
    [actuelle, suivante] = [suivante, actuelle];
    note(pentatonique(6), 0.12, 0.05);
  }

  function viser(x: number, y: number) {
    if (y > TIR.y - 18) return;
    angle = borne(Math.atan2(y - TIR.y, x - TIR.x), ANGLE_MIN, ANGLE_MAX);
  }

  function accrocher(touche: [number, number] | null) {
    const t = tir!;
    tir = null;
    const attachee = (a: number, b: number) => a === 0 || voisins(a, b).some(([x, y]) => get(x, y) >= 0);
    const libre = (a: number, b: number) => b >= 0 && b < largeur(a) && get(a, b) < 0;
    const r0 = Math.max(0, Math.round((t.y - Y0 - glisse) / RH));
    const c0 = Math.round((t.x - X0 - (decale(r0) ? R : 0)) / D);
    const cand: [number, number][] = [[r0, borne(c0, 0, largeur(r0) - 1)], ...voisins(r0, borne(c0, 0, largeur(r0) - 1))];
    if (touche) cand.push(...voisins(touche[0], touche[1]));
    let choix: [number, number] | null = null;
    let best = Infinity;
    for (const [a, b] of cand) {
      if (!libre(a, b) || !attachee(a, b)) continue;
      const d = Math.hypot(px(a, b) - t.x, py(a) - t.y);
      if (d < best) {
        best = d;
        choix = [a, b];
      }
    }
    if (!choix)
      for (let a = 0; a <= lignes.length; a++)
        for (let b = 0; b < largeur(a); b++) {
          if (!libre(a, b) || !attachee(a, b)) continue;
          const d = Math.hypot(px(a, b) - t.x, py(a) - t.y);
          if (d < best) {
            best = d;
            choix = [a, b];
          }
        }
    if (!choix) return;
    const [a, b] = choix;
    while (lignes.length <= a) lignes.push(new Array(largeur(lignes.length)).fill(-1));
    lignes[a][b] = t.c;

    // Grappe de la même couleur
    const vus = new Set<string>([`${a},${b}`]);
    const grappe: [number, number][] = [[a, b]];
    for (let i = 0; i < grappe.length; i++)
      for (const [x, y] of voisins(grappe[i][0], grappe[i][1]))
        if (!vus.has(`${x},${y}`) && get(x, y) === t.c) {
          vus.add(`${x},${y}`);
          grappe.push([x, y]);
        }
    if (grappe.length >= 3) {
      let pts = 10 * grappe.length;
      for (const [x, y] of grappe) {
        fx.gerbe(px(x, y), py(x), [COULEURS[get(x, y)], "rgb(255,255,255)", pal.accent2], 7, 170, { taille: 3, vie: 0.6 });
        lignes[x][y] = -1;
      }
      // Ce qui ne tient plus au sapin tombe
      const tient = new Set<string>();
      const pile: [number, number][] = [];
      if (lignes[0])
        lignes[0].forEach((c, j) => {
          if (c >= 0) {
            tient.add(`0,${j}`);
            pile.push([0, j]);
          }
        });
      while (pile.length) {
        const [x, y] = pile.pop()!;
        for (const [u, v] of voisins(x, y))
          if (!tient.has(`${u},${v}`) && get(u, v) >= 0) {
            tient.add(`${u},${v}`);
            pile.push([u, v]);
          }
      }
      let chutes = 0;
      lignes.forEach((l, x) =>
        l.forEach((c, y) => {
          if (c >= 0 && !tient.has(`${x},${y}`)) {
            tombes.push({ x: px(x, y), y: py(x), vx: (fx.decor() - 0.5) * 90, vy: -60 - fx.decor() * 80, c, rot: 0, vr: (fx.decor() - 0.5) * 8 });
            lignes[x][y] = -1;
            chutes++;
          }
        }),
      );
      pts += 25 * chutes + (chutes >= 5 ? 100 : 0);
      score += pts;
      joie = 0.8;
      rates = 0;
      fx.flotte(px(a, b), py(a) - 10, chutes ? `+${pts} (${chutes} tombent)` : `+${pts}`, pal.accent2, chutes >= 5 ? 22 : 17);
      note(pentatonique(5 + Math.min(grappe.length, 8)), 0.45, 0.12);
      if (chutes) note(pentatonique(9 + Math.min(chutes, 6)), 0.6, 0.08);
      if (chutes >= 5) fx.secouer(5);
      while (lignes.length && lignes[lignes.length - 1].every((c) => c < 0)) lignes.pop();
      if (!presentes().length) {
        score += 1000;
        fx.flotte(L / 2, 220, "Sapin vidé ! +1 000", pal.accent2, 26);
        fx.flash(pal.accent2, 0.3);
        for (let k = 0; k < 4; k++) note(pentatonique(8 + k * 2), 0.8, 0.09);
        nbCouleurs = Math.min(6, nbCouleurs + 1);
        remplir(6);
        prochaine = intervalle();
      }
      remettreAJour();
    } else {
      note(pentatonique(1), 0.2, 0.06);
      rates++;
      if (rates >= ratesMax()) {
        rates = 0;
        ajouterRangee();
      }
    }
    verifierFin();
  }

  function avancer(h: number) {
    if (!tir) return;
    tir.x += tir.vx * h;
    tir.y += tir.vy * h;
    if (tir.x < MUR + R) {
      tir.x = MUR + R;
      tir.vx = Math.abs(tir.vx);
    } else if (tir.x > L - MUR - R) {
      tir.x = L - MUR - R;
      tir.vx = -Math.abs(tir.vx);
    }
    if (tir.y <= py(0)) return accrocher(null);
    for (let r = 0; r < lignes.length; r++) {
      const y = py(r);
      if (Math.abs(y - tir.y) > D) continue;
      for (let c = 0; c < lignes[r].length; c++)
        if (lignes[r][c] >= 0 && Math.hypot(px(r, c) - tir.x, y - tir.y) < D * 0.84) return accrocher([r, c]);
    }
  }

  /** Trajet de visée : jusqu'au premier rebond, puis un bout. */
  function trajet() {
    const pts: [number, number][] = [];
    let x = TIR.x;
    let y = TIR.y;
    let vx = Math.cos(angle);
    let vy = Math.sin(angle);
    let rebonds = 0;
    for (let s = 0; s < 330 && y > Y0; s += 3) {
      x += vx * 3;
      y += vy * 3;
      if (x < MUR + R || x > L - MUR - R) {
        vx = -vx;
        x = borne(x, MUR + R, L - MUR - R);
        if (++rebonds > 1) break;
      }
      pts.push([x, y]);
    }
    return pts;
  }

  function dessinerBoule(g: CanvasRenderingContext2D, x: number, y: number, c: number, s = 1, eteinte = false) {
    const coul = eteinte ? "rgb(120, 128, 140)" : COULEURS[c];
    const r = R * s * 0.94;
    // Attache dorée
    boite(g, pal, x - r * 0.28, y - r * 1.12, r * 0.56, r * 0.32, "rgb(214, 172, 74)", { r: 1.5, ombre: 0, trait: 1.4 });
    bille(g, pal, x, y, r, coul, 1.5);
    // Symbole de la couleur (lisible sans distinguer les couleurs)
    g.save();
    g.translate(x, y + r * 0.08);
    g.fillStyle = c === 5 ? "rgba(40, 44, 80, 0.55)" : "rgba(255, 255, 255, 0.82)";
    g.strokeStyle = g.fillStyle;
    const k = r * 0.38;
    if (c === 0) etoile(g, 0, 0, k, k * 0.45, g.fillStyle as string, null);
    else if (c === 1) {
      g.beginPath();
      g.moveTo(0, k * 0.9);
      g.bezierCurveTo(-k * 1.4, -k * 0.1, -k * 0.5, -k * 1.1, 0, -k * 0.35);
      g.bezierCurveTo(k * 0.5, -k * 1.1, k * 1.4, -k * 0.1, 0, k * 0.9);
      g.fill();
    } else if (c === 2) {
      g.lineWidth = Math.max(1.2, r * 0.1);
      g.lineCap = "round";
      for (let i = 0; i < 3; i++) {
        g.beginPath();
        const a = (i * Math.PI) / 3;
        g.moveTo(Math.cos(a) * k, Math.sin(a) * k);
        g.lineTo(-Math.cos(a) * k, -Math.sin(a) * k);
        g.stroke();
      }
      g.lineCap = "butt";
    } else if (c === 3) {
      g.beginPath();
      g.moveTo(0, -k);
      g.lineTo(k * 0.8, 0);
      g.lineTo(0, k);
      g.lineTo(-k * 0.8, 0);
      g.fill();
    } else if (c === 4) {
      g.beginPath();
      g.arc(0, 0, k, 0.6, Math.PI * 2 - 0.6);
      g.arc(k * 0.45, 0, k * 0.72, Math.PI * 2 - 0.9, 0.9, true);
      g.fill();
    } else {
      g.beginPath();
      g.moveTo(0, -k);
      g.lineTo(k * 0.85, k * 0.75);
      g.lineTo(-k * 0.85, k * 0.75);
      g.fill();
    }
    g.restore();
  }

  const jeu = {
    largeur: L,
    hauteur: H,
    score: 0,
    fini: false,
    maj(dt: number) {
      fx.maj(dt);
      messageT -= dt;
      joie = Math.max(0, joie - dt);
      for (const t of tombes) {
        t.vy += 900 * dt;
        t.x += t.vx * dt;
        t.y += t.vy * dt;
        t.rot += t.vr * dt;
      }
      for (let i = tombes.length - 1; i >= 0; i--) if (tombes[i].y > H + 30) tombes.splice(i, 1);
      if (glisse < 0) glisse = Math.min(0, glisse + RH * dt * 5);
      if (jeu.fini) return;
      temps += dt;
      if (temps >= DUREE) {
        temps = DUREE;
        jeu.fini = true;
        tir = null;
        message = "Temps écoulé : le sapin est paré !";
        messageT = 99;
        note(pentatonique(9), 0.7, 0.1);
        return;
      }
      nbCouleurs = Math.max(nbCouleurs, temps < 45 ? 4 : temps < 110 ? 5 : 6);
      if (gauche) angle = borne(angle - 1.5 * dt, ANGLE_MIN, ANGLE_MAX);
      if (droite) angle = borne(angle + 1.5 * dt, ANGLE_MIN, ANGLE_MAX);
      prochaine -= dt;
      if (prochaine <= 0) ajouterRangee();
      reste += dt;
      while (reste >= PAS) {
        reste -= PAS;
        avancer(PAS);
        if (jeu.fini) break;
      }
      const r = derniere();
      alerte = r >= 0 ? borne((Y0 + r * RH + R - (NEIGE - 2.5 * RH)) / (2.5 * RH), 0, 1) : 0;
      jeu.score = score;
    },
    dessiner(g: CanvasRenderingContext2D) {
      // L'intérieur du sapin, lumières floues
      const d = g.createLinearGradient(0, 0, 0, H);
      d.addColorStop(0, "rgb(7, 30, 24)");
      d.addColorStop(0.55, "rgb(12, 54, 38)");
      d.addColorStop(1, "rgb(22, 34, 48)");
      g.fillStyle = d;
      g.fillRect(0, 0, L, H);
      for (const [i, l] of lumieres.entries()) {
        const a = 0.07 + 0.05 * Math.sin(temps * 1.3 + l.ph + i);
        const rg = g.createRadialGradient(l.x, l.y, 0, l.x, l.y, l.r);
        rg.addColorStop(0, teinte(l.c, a * 1.6));
        rg.addColorStop(1, teinte(l.c, 0));
        g.fillStyle = rg;
        g.fillRect(l.x - l.r, l.y - l.r, l.r * 2, l.r * 2);
      }
      g.strokeStyle = "rgba(60, 130, 80, 0.18)";
      g.lineWidth = 2;
      for (let k = 0; k < 14; k++) {
        const y = 70 + k * 28;
        g.beginPath();
        g.moveTo(k % 2 ? L : 0, y);
        g.quadraticCurveTo(L / 2, y + 30, k % 2 ? 0 : L, y + 10);
        g.stroke();
      }
      g.save();
      fx.decaler(g);
      // Guirlande d'où pendent les boules
      g.fillStyle = "rgb(92, 58, 32)";
      g.fillRect(0, Y0 - R - 14, L, 9);
      g.strokeStyle = "rgb(230, 190, 90)";
      g.lineWidth = 3;
      g.beginPath();
      for (let x = 0; x <= L; x += 30) g.quadraticCurveTo(x - 15, Y0 - R - 2, x, Y0 - R - 9);
      g.stroke();
      for (let x = 15; x < L; x += 30) {
        const c = ["rgb(255, 90, 90)", "rgb(255, 214, 90)", "rgb(120, 200, 255)"][(x / 30) % 3 | 0];
        g.fillStyle = teinte(c, 0.35 + 0.35 * Math.sin(temps * 3 + x));
        g.beginPath();
        g.arc(x, Y0 - R - 4, 6, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = c;
        g.beginPath();
        g.arc(x, Y0 - R - 4, 2.6, 0, Math.PI * 2);
        g.fill();
      }
      // Prochaine rangée : la guirlande se tend
      const p = jeu.fini ? 0 : borne(1 - prochaine / intervalle(), 0, 1);
      g.fillStyle = "rgba(0,0,0,0.35)";
      g.fillRect(MUR, Y0 - R - 20, L - 2 * MUR, 4);
      g.fillStyle = p > 0.8 ? pal.accent : "rgb(230, 190, 90)";
      g.fillRect(MUR, Y0 - R - 20, (L - 2 * MUR) * p, 4);
      // Boules accrochées
      lignes.forEach((l, r) => l.forEach((c, k) => c >= 0 && dessinerBoule(g, px(r, k), py(r), c, 1, jeu.fini)));
      // Ligne de neige
      g.setLineDash([8, 7]);
      g.lineWidth = 2.5;
      g.strokeStyle = alerte > 0 ? teinte(pal.accent, 0.5 + 0.5 * Math.abs(Math.sin(temps * 8)) * alerte) : "rgba(255,255,255,0.35)";
      g.beginPath();
      g.moveTo(0, NEIGE);
      g.lineTo(L, NEIGE);
      g.stroke();
      g.setLineDash([]);
      // Plancher, cadeaux, lutin
      const pl = g.createLinearGradient(0, NEIGE + 8, 0, H);
      pl.addColorStop(0, "rgb(120, 74, 42)");
      pl.addColorStop(1, "rgb(74, 44, 26)");
      g.fillStyle = pl;
      g.fillRect(0, NEIGE + 14, L, H);
      g.strokeStyle = "rgba(0,0,0,0.25)";
      g.lineWidth = 1;
      for (let y = NEIGE + 30; y < H; y += 18) {
        g.beginPath();
        g.moveTo(0, y);
        g.lineTo(L, y);
        g.stroke();
      }
      cadeau(g, pal, 8, H - 58, 40, 34, "rgb(58, 128, 232)", pal.accent2, 3, true);
      cadeau(g, pal, 302, H - 52, 46, 30, "rgb(222, 52, 70)", "rgb(245, 220, 120)", 3, true);
      lutin(g, pal, 262, H - 40 - joie * 14 * Math.abs(Math.sin(joie * 10)), 24, pal.accent);
      // Visée
      if (!jeu.fini && !tir) {
        const pts = trajet();
        g.fillStyle = "rgba(255,255,255,0.75)";
        pts.forEach(([x, y], i) => {
          if (i % 5) return;
          g.globalAlpha = 1 - i / pts.length;
          g.beginPath();
          g.arc(x, y, 2.4, 0, Math.PI * 2);
          g.fill();
        });
        g.globalAlpha = 1;
      }
      // Lanceur en sucre d'orge
      g.save();
      g.translate(TIR.x, TIR.y);
      g.rotate(angle + Math.PI / 2);
      boite(g, pal, -9, -48, 18, 44, "rgb(250, 246, 240)", { r: 5, ombre: 0, trait: 2.5 });
      g.save();
      g.beginPath();
      g.roundRect(-9, -48, 18, 44, 5);
      g.clip();
      g.fillStyle = "rgb(214, 40, 56)";
      for (let k = -60; k < 10; k += 12) {
        g.beginPath();
        g.moveTo(-10, k);
        g.lineTo(10, k - 9);
        g.lineTo(10, k - 3);
        g.lineTo(-10, k + 6);
        g.fill();
      }
      g.restore();
      g.restore();
      boite(g, pal, TIR.x - 26, TIR.y + 4, 52, 20, "rgb(120, 74, 42)", { r: 8, ombre: 3 });
      if (!jeu.fini) dessinerBoule(g, TIR.x, TIR.y, actuelle, 1.05);
      // Chaussette avec la boule suivante
      g.save();
      g.translate(CHAUSSETTE.x, CHAUSSETTE.y);
      g.fillStyle = "rgb(200, 36, 52)";
      g.strokeStyle = pal.encre;
      g.lineWidth = 2.5;
      g.beginPath();
      g.moveTo(-14, -18);
      g.lineTo(10, -18);
      g.lineTo(10, 8);
      g.quadraticCurveTo(10, 24, -6, 24);
      g.lineTo(-24, 24);
      g.quadraticCurveTo(-34, 24, -34, 14);
      g.quadraticCurveTo(-34, 6, -22, 4);
      g.lineTo(-14, 2);
      g.closePath();
      g.fill();
      g.stroke();
      boite(g, pal, -18, -26, 32, 11, pal.neige, { r: 5, ombre: 0, trait: 2 });
      g.restore();
      if (!jeu.fini) dessinerBoule(g, CHAUSSETTE.x - 2, CHAUSSETTE.y - 34, suivante, 0.72);
      // Flèches d'échange (dessinées : pas de glyphe hors de la police)
      g.strokeStyle = teinte(pal.neige, 0.75);
      g.lineWidth = 1.8;
      g.lineCap = "round";
      g.beginPath();
      for (const [y0, sens] of [[-37, 1], [-31, -1]] as const) {
        const ax = CHAUSSETTE.x + 22;
        const ay = CHAUSSETTE.y + y0;
        g.moveTo(ax - 6 * sens, ay);
        g.lineTo(ax + 6 * sens, ay);
        g.moveTo(ax + 3 * sens, ay - 3);
        g.lineTo(ax + 6 * sens, ay);
        g.lineTo(ax + 3 * sens, ay + 3);
      }
      g.stroke();
      g.lineCap = "butt";
      // Tirs ratés avant la prochaine rangée
      const max = ratesMax();
      for (let k = 0; k < max; k++) {
        g.fillStyle = k < rates ? pal.accent : "rgba(255,255,255,0.3)";
        g.beginPath();
        g.arc(306 + (k - (max - 1) / 2) * 11, H - 66, 3.6, 0, Math.PI * 2);
        g.fill();
      }
      // Boule en vol et boules qui tombent
      if (tir) {
        fx.trace(tir.x, tir.y, teinte(COULEURS[tir.c], 0.5), R * 0.6, 0.12);
        dessinerBoule(g, tir.x, tir.y, tir.c);
      }
      for (const t of tombes) {
        g.save();
        g.translate(t.x, t.y);
        g.rotate(t.rot);
        dessinerBoule(g, 0, 0, t.c);
        g.restore();
      }
      fx.dessiner(g, pal);
      g.restore();
      bandeau(g, pal, L, `${score} pts`, jeu.fini ? "" : `${mmss(DUREE - temps)} · rangée ${Math.ceil(prochaine)} s`);
      if (messageT > 0) pastille(g, pal, message, L / 2, 300, 14);
      fx.voile(g, L, H);
    },
    saisie(e: Saisie) {
      if (jeu.fini) return;
      if (e.type === "down") {
        if (Math.hypot(e.x - CHAUSSETTE.x, e.y - (CHAUSSETTE.y - 14)) < 36) return echanger();
        visee = true;
        viser(e.x, e.y);
      } else if (e.type === "move") {
        if (visee || e.appui === false) viser(e.x, e.y);
      } else if (e.type === "up") {
        if (!visee) return;
        visee = false;
        viser(e.x, e.y);
        if (e.y < TIR.y - 18) tirer();
      } else if (e.type === "keydown" || e.type === "keyup") {
        const on = e.type === "keydown";
        if (e.key === "ArrowLeft" || e.key === "q" || e.key === "a") gauche = on;
        else if (e.key === "ArrowRight" || e.key === "d") droite = on;
        else if (on && (e.key === " " || e.key === "ArrowUp" || e.key === "Enter")) tirer();
        else if (on && (e.key === "x" || e.key === "Shift" || e.key === "ArrowDown")) echanger();
      }
    },
  };
  return jeu;
};
