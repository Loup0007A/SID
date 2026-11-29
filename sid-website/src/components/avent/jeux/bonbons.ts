import { bandeau, boite, ciel, Effets, etoile, flocons, note, pentatonique, rond, teinte, texte, type CreerJeu, type Saisie } from "./moteur";

/**
 * Les Friandises de Noël : 90 secondes. Échange deux friandises voisines
 * (glisser, ou toucher l'une puis l'autre ; clavier : flèches pour le
 * curseur, espace puis une flèche pour échanger) afin d'en aligner 3 ou
 * plus. 10 points par friandise, +20 par friandise au-delà de 3 dans un
 * alignement, le tout multiplié par la cascade (×2, ×3… quand les chutes
 * créent de nouveaux alignements).
 */
const L = 360;
const H = 540;
const COLS = 7;
const RANGS = 8;
const C = 46;
const GX = (L - COLS * C) / 2;
const GY = 66;
const DUREE = 90;
const TYPES = 6;

type Case = { t: number; dy: number; pop: number };
type Etat = "attente" | "echange" | "retour" | "pop" | "chute";

export const bonbons: CreerJeu = ({ pal, rng }) => {
  const fx = new Effets(rng);
  const etoiles = flocons(30, L, H, rng);
  const couleurs = [pal.accent, pal.sapin, pal.accent2, "rgb(70, 150, 220)", "rgb(150, 90, 200)", "rgb(240, 140, 60)"];
  let grille: Case[][] = [];
  let etat: Etat = "attente";
  let t = 0;
  let echange: { a: [number, number]; b: [number, number] } | null = null;
  let choix: [number, number] | null = null;
  let curseur: [number, number] = [3, 4];
  let clavierEchange = false;
  let depart: { x: number; y: number; c: [number, number] } | null = null;
  let cascade = 1;
  let reste = DUREE;
  let temps = 0;
  let score = 0;
  let melange = 0;

  const au = (c: number, r: number) => grille[c]?.[r];
  function remplir() {
    grille = [];
    for (let c = 0; c < COLS; c++) {
      grille.push([]);
      for (let r = 0; r < RANGS; r++) {
        let ty: number;
        do ty = Math.floor(rng() * TYPES);
        while ((c >= 2 && grille[c - 1][r].t === ty && grille[c - 2][r].t === ty) || (r >= 2 && grille[c][r - 1].t === ty && grille[c][r - 2].t === ty));
        grille[c].push({ t: ty, dy: -(RANGS - r) * C - 40, pop: -1 });
      }
    }
    etat = "chute";
  }
  remplir();

  function alignements() {
    const marque = new Set<string>();
    const groupes: number[] = [];
    for (let r = 0; r < RANGS; r++) {
      let n = 1;
      for (let c = 1; c <= COLS; c++) {
        if (c < COLS && au(c, r).t === au(c - 1, r).t) n++;
        else {
          if (n >= 3) {
            groupes.push(n);
            for (let k = c - n; k < c; k++) marque.add(`${k},${r}`);
          }
          n = 1;
        }
      }
    }
    for (let c = 0; c < COLS; c++) {
      let n = 1;
      for (let r = 1; r <= RANGS; r++) {
        if (r < RANGS && au(c, r).t === au(c, r - 1).t) n++;
        else {
          if (n >= 3) {
            groupes.push(n);
            for (let k = r - n; k < r; k++) marque.add(`${c},${k}`);
          }
          n = 1;
        }
      }
    }
    return { marque, groupes };
  }

  function coupPossible() {
    for (let c = 0; c < COLS; c++)
      for (let r = 0; r < RANGS; r++)
        for (const [dc, dr] of [[1, 0], [0, 1]]) {
          const c2 = c + dc;
          const r2 = r + dr;
          if (c2 >= COLS || r2 >= RANGS) continue;
          permuter([c, r], [c2, r2]);
          const ok = alignements().marque.size > 0;
          permuter([c, r], [c2, r2]);
          if (ok) return true;
        }
    return false;
  }

  function permuter(a: [number, number], b: [number, number]) {
    const x = grille[a[0]][a[1]];
    grille[a[0]][a[1]] = grille[b[0]][b[1]];
    grille[b[0]][b[1]] = x;
  }

  function essayer(a: [number, number], b: [number, number]) {
    if (etat !== "attente" || jeu.fini || reste <= 0) return;
    if (Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) !== 1) return;
    if (b[0] < 0 || b[0] >= COLS || b[1] < 0 || b[1] >= RANGS) return;
    echange = { a, b };
    etat = "echange";
    t = 0;
    choix = null;
  }

  function resoudre() {
    const { marque, groupes } = alignements();
    if (marque.size === 0) {
      cascade = 1;
      etat = "attente";
      if (!coupPossible()) {
        melange = 1;
        fx.flotte(L / 2, GY + RANGS * C / 2, "Plus de coup : on mélange", pal.creme, 18);
        remplir();
      }
      return;
    }
    let gain = 0;
    for (const n of groupes) gain += 10 * n + 20 * Math.max(0, n - 3);
    gain *= cascade;
    score += gain;
    note(pentatonique(4 + Math.min(cascade * 2, 12)), 0.45, 0.1);
    let sx = 0;
    let sy = 0;
    for (const k of marque) {
      const [c, r] = k.split(",").map(Number);
      grille[c][r].pop = 0;
      sx += GX + c * C + C / 2;
      sy += GY + r * C + C / 2;
      fx.gerbe(GX + c * C + C / 2, GY + r * C + C / 2, [couleurs[grille[c][r].t], pal.neige], 5, 130, { gravite: 300, taille: 3, vie: 0.5 });
    }
    fx.flotte(sx / marque.size, sy / marque.size, cascade > 1 ? `+${gain} (×${cascade})` : `+${gain}`, pal.accent2, 16 + Math.min(cascade, 4) * 2);
    if (cascade >= 3) fx.secouer(3 + cascade);
    etat = "pop";
    t = 0;
  }

  function faireTomber() {
    for (let c = 0; c < COLS; c++) {
      const restants = grille[c].filter((k) => k.pop < 0);
      const manque = RANGS - restants.length;
      // Chaque friandise part de son ancienne position ; les nouvelles du dessus de la grille.
      const nouvelles: Case[] = Array.from({ length: manque }, () => ({ t: Math.floor(rng() * TYPES), dy: -manque * C - 20, pop: -1 }));
      restants.forEach((k, i) => {
        k.dy = (grille[c].indexOf(k) - (manque + i)) * C;
      });
      grille[c] = [...nouvelles, ...restants];
    }
    etat = "chute";
    cascade++;
  }

  const caseSous = (x: number, y: number): [number, number] | null => {
    const c = Math.floor((x - GX) / C);
    const r = Math.floor((y - GY) / C);
    return c >= 0 && c < COLS && r >= 0 && r < RANGS ? [c, r] : null;
  };

  function dessinerFriandise(g: CanvasRenderingContext2D, ty: number, x: number, y: number, s: number) {
    const coul = couleurs[ty];
    const r = s * 0.36;
    if (ty === 0) {
      // Sucre d'orge enroulé
      rond(g, pal, x, y, r, pal.neige, { ombre: 2, trait: 2 });
      g.save();
      g.beginPath();
      g.arc(x, y, r - 1, 0, Math.PI * 2);
      g.clip();
      g.strokeStyle = coul;
      g.lineWidth = 4;
      for (let k = -3; k <= 3; k++) {
        g.beginPath();
        g.moveTo(x + k * 8 - r, y - r);
        g.lineTo(x + k * 8 + r, y + r);
        g.stroke();
      }
      g.restore();
      g.lineWidth = 2;
      g.strokeStyle = pal.encre;
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.stroke();
    } else if (ty === 1) {
      // Sapin
      g.fillStyle = coul;
      g.strokeStyle = pal.encre;
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(x, y - r * 1.1);
      g.lineTo(x + r, y + r * 0.7);
      g.lineTo(x - r, y + r * 0.7);
      g.closePath();
      g.fill();
      g.stroke();
      boite(g, pal, x - 3, y + r * 0.7, 6, 5, "rgb(120, 70, 40)", { r: 1, ombre: 0, trait: 1.5 });
      rond(g, pal, x - 3, y, 2, pal.accent, { ombre: 0, trait: 0 });
      rond(g, pal, x + 4, y + 5, 2, pal.accent2, { ombre: 0, trait: 0 });
    } else if (ty === 2) etoile(g, x, y, r * 1.15, r * 0.5, coul, pal.encre, 0);
    else if (ty === 3) {
      // Boule de Noël
      rond(g, pal, x, y + 2, r * 0.95, coul, { ombre: 2, trait: 2 });
      boite(g, pal, x - 4, y - r + 1, 8, 5, pal.accent2, { r: 1, ombre: 0, trait: 1.5 });
      g.fillStyle = "rgba(255,255,255,0.65)";
      g.beginPath();
      g.ellipse(x - r * 0.35, y - r * 0.2, r * 0.25, r * 0.14, -0.6, 0, Math.PI * 2);
      g.fill();
    } else if (ty === 4) {
      // Cloche
      g.fillStyle = coul;
      g.strokeStyle = pal.encre;
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(x - r * 0.45, y - r * 0.7);
      g.quadraticCurveTo(x - r * 0.55, y + r * 0.3, x - r, y + r * 0.6);
      g.lineTo(x + r, y + r * 0.6);
      g.quadraticCurveTo(x + r * 0.55, y + r * 0.3, x + r * 0.45, y - r * 0.7);
      g.closePath();
      g.fill();
      g.stroke();
      rond(g, pal, x, y + r * 0.7, 3, pal.accent2, { ombre: 0, trait: 1.5 });
    } else {
      // Pain d'épices (cœur)
      g.fillStyle = coul;
      g.strokeStyle = pal.encre;
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(x, y + r);
      g.bezierCurveTo(x - r * 1.5, y - r * 0.1, x - r * 0.6, y - r * 1.2, x, y - r * 0.4);
      g.bezierCurveTo(x + r * 0.6, y - r * 1.2, x + r * 1.5, y - r * 0.1, x, y + r);
      g.fill();
      g.stroke();
      g.strokeStyle = pal.neige;
      g.lineWidth = 1.5;
      g.setLineDash([2, 3]);
      g.beginPath();
      g.moveTo(x - r * 0.6, y - r * 0.1);
      g.quadraticCurveTo(x, y + r * 0.6, x + r * 0.6, y - r * 0.1);
      g.stroke();
      g.setLineDash([]);
    }
  }

  const jeu = {
    largeur: L,
    hauteur: H,
    score: 0,
    fini: false,
    maj(dt: number) {
      fx.maj(dt);
      temps += dt;
      melange = Math.max(0, melange - dt);
      if (jeu.fini) return;
      reste -= dt;
      if (reste <= 0 && etat === "attente") {
        reste = 0;
        jeu.fini = true;
        return;
      }
      reste = Math.max(0, reste);
      t += dt;
      if (etat === "echange" && t >= 0.16 && echange) {
        permuter(echange.a, echange.b);
        if (alignements().marque.size > 0) {
          echange = null;
          resoudre();
        } else {
          etat = "retour";
          t = 0;
          note(200, 0.2, 0.06);
        }
      } else if (etat === "retour" && t >= 0.16 && echange) {
        permuter(echange.a, echange.b);
        echange = null;
        etat = "attente";
      } else if (etat === "pop") {
        for (const col of grille) for (const k of col) if (k.pop >= 0) k.pop = Math.min(1, t / 0.22);
        if (t >= 0.24) faireTomber();
      } else if (etat === "chute") {
        let fini = true;
        for (const col of grille)
          for (const k of col) {
            if (k.dy < 0) {
              k.dy = Math.min(0, k.dy + 900 * dt);
              if (k.dy < 0) fini = false;
            }
          }
        if (fini) resoudre();
      }
      jeu.score = score;
    },
    dessiner(g: CanvasRenderingContext2D) {
      ciel(g, pal, L, H, etoiles, temps);
      g.save();
      fx.decaler(g);
      boite(g, pal, GX - 8, GY - 8, COLS * C + 16, RANGS * C + 16, teinte(pal.creme, 0.95), { r: 16, ombre: 5 });
      for (let c = 0; c < COLS; c++)
        for (let r = 0; r < RANGS; r++) {
          if ((c + r) % 2 === 0) {
            g.fillStyle = teinte(pal.creme2, 0.8);
            g.fillRect(GX + c * C, GY + r * C, C, C);
          }
        }
      g.save();
      g.beginPath();
      g.rect(GX - 4, GY - 4, COLS * C + 8, RANGS * C + 8);
      g.clip();
      const progres = Math.min(1, t / 0.16);
      for (let c = 0; c < COLS; c++)
        for (let r = 0; r < RANGS; r++) {
          const k = grille[c][r];
          let x = GX + c * C + C / 2;
          let y = GY + r * C + C / 2 + k.dy;
          // Glissement pendant un échange (aller ou retour)
          if (echange && (etat === "echange" || etat === "retour")) {
            const [a, b] = [echange.a, echange.b];
            const p = etat === "echange" ? progres : 1 - progres;
            const enA = c === a[0] && r === a[1];
            const enB = c === b[0] && r === b[1];
            if (etat === "echange" && (enA || enB)) {
              const vers = enA ? b : a;
              x += (vers[0] - c) * C * p;
              y += (vers[1] - r) * C * p;
            } else if (etat === "retour" && (enA || enB)) {
              const vers = enA ? b : a;
              x += (vers[0] - c) * C * p;
              y += (vers[1] - r) * C * p;
            }
          }
          const echelle = k.pop >= 0 ? 1 - k.pop : 1;
          if (echelle <= 0.02) continue;
          g.save();
          g.translate(x, y);
          g.scale(echelle, echelle);
          dessinerFriandise(g, k.t, 0, 0, C);
          g.restore();
        }
      g.restore();
      const sel = choix ?? (clavierEchange ? curseur : null);
      if (sel) {
        g.strokeStyle = pal.accent2;
        g.lineWidth = 4;
        g.beginPath();
        g.roundRect(GX + sel[0] * C + 2, GY + sel[1] * C + 2, C - 4, C - 4, 10);
        g.stroke();
      }
      g.strokeStyle = teinte(pal.encre, 0.5);
      g.lineWidth = 2;
      g.setLineDash([4, 4]);
      g.beginPath();
      g.roundRect(GX + curseur[0] * C + 4, GY + curseur[1] * C + 4, C - 8, C - 8, 8);
      g.stroke();
      g.setLineDash([]);
      fx.dessiner(g, pal);
      g.restore();
      bandeau(g, pal, L, `${score} pts${cascade > 2 ? ` · cascade ×${cascade - 1}` : ""}`, `${Math.ceil(reste)} s`);
      // Barre de temps
      const yb = GY + RANGS * C + 22;
      boite(g, pal, 20, yb, L - 40, 14, pal.creme2, { r: 7, ombre: 2, trait: 2 });
      boite(g, pal, 20, yb, Math.max(14, (L - 40) * (reste / DUREE)), 14, reste < 15 ? pal.accent : pal.accent2, { r: 7, ombre: 0, trait: 2 });
      if (melange > 0) texte(g, pal, "Mélange…", L / 2, GY + (RANGS * C) / 2, { taille: 22, couleur: pal.creme, contour: true });
      fx.voile(g, L, H);
    },
    saisie(e: Saisie) {
      if (jeu.fini) return;
      if (e.type === "down") {
        const k = caseSous(e.x, e.y);
        if (!k) return;
        curseur = k;
        if (choix && Math.abs(choix[0] - k[0]) + Math.abs(choix[1] - k[1]) === 1) {
          essayer(choix, k);
          depart = null;
          return;
        }
        choix = k;
        depart = { x: e.x, y: e.y, c: k };
      } else if (e.type === "move" && depart && e.appui !== false) {
        const dx = e.x - depart.x;
        const dy = e.y - depart.y;
        if (Math.max(Math.abs(dx), Math.abs(dy)) > 18) {
          const b: [number, number] = Math.abs(dx) > Math.abs(dy) ? [depart.c[0] + Math.sign(dx), depart.c[1]] : [depart.c[0], depart.c[1] + Math.sign(dy)];
          essayer(depart.c, b);
          depart = null;
        }
      } else if (e.type === "up") depart = null;
      else if (e.type === "keydown") {
        const d = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, [number, number]>)[e.key];
        if (e.key === " " || e.key === "Enter") clavierEchange = !clavierEchange;
        else if (d) {
          const n: [number, number] = [Math.max(0, Math.min(COLS - 1, curseur[0] + d[0])), Math.max(0, Math.min(RANGS - 1, curseur[1] + d[1]))];
          if (clavierEchange) {
            essayer(curseur, n);
            clavierEchange = false;
          }
          curseur = n;
        }
      }
    },
  };
  return jeu;
};
