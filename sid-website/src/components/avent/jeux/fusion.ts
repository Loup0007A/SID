import { bandeau, bille, bonhomme, boite, borne, cadeau, directionTouche, Effets, etoile, glissement, note, pastille, pentatonique, sapin, teinte, texte, type CreerJeu, type Palette, type Saisie } from "./moteur";

/**
 * La Fusion des cadeaux (case 20) : 2 minutes 30. Glisse le doigt (ou les
 * flèches) pour pousser toutes les pièces ; deux pièces identiques qui se
 * touchent fusionnent en la suivante : flocon → clochette → sucre d'orge →
 * bonhomme → boule → cadeau → sapin → renne → traîneau → Père Noël →
 * étoile. Chaque fusion rapporte la valeur de la nouvelle pièce (2, 4, 8…).
 * Fin quand le temps est écoulé ou que plus rien ne bouge.
 */
const L = 360;
const H = 540;
const DUREE = 150;
const N = 4;
const T = 72;
const E = 8;
const TAILLE = N * T + (N + 1) * E;
const BX = (L - TAILLE) / 2;
const BY = 108;
const ANIM = 0.1;

const NOMS = ["", "Flocon", "Clochette", "Sucre d'orge", "Bonhomme", "Boule", "Cadeau", "Sapin", "Renne", "Traîneau", "Père Noël", "Étoile", "Comète"];
const FONDS = ["", "rgb(214, 232, 250)", "rgb(250, 226, 150)", "rgb(252, 206, 206)", "rgb(236, 241, 250)", "rgb(232, 90, 100)", "rgb(70, 170, 110)", "rgb(30, 112, 72)", "rgb(162, 104, 62)", "rgb(200, 40, 52)", "rgb(164, 28, 60)", "rgb(245, 190, 40)", "rgb(130, 80, 220)"];
const CLAIR = (n: number) => n <= 4 || n === 11;

type Piece = { id: number; n: number; r: number; c: number; dr: number; dc: number; t: number; neuve: number; fusion: number; mort: boolean; vient: boolean };

function icone(g: CanvasRenderingContext2D, pal: Palette, n: number, x: number, y: number, s: number) {
  g.save();
  g.translate(x, y);
  g.lineCap = "round";
  g.lineJoin = "round";
  switch (n) {
    case 1: {
      g.strokeStyle = "rgb(70, 130, 200)";
      g.lineWidth = s * 0.08;
      for (let i = 0; i < 3; i++) {
        const a = (i * Math.PI) / 3;
        g.beginPath();
        g.moveTo(Math.cos(a) * s * 0.42, Math.sin(a) * s * 0.42);
        g.lineTo(-Math.cos(a) * s * 0.42, -Math.sin(a) * s * 0.42);
        g.stroke();
        for (const sg of [1, -1]) {
          const bx = Math.cos(a) * s * 0.26 * sg;
          const by = Math.sin(a) * s * 0.26 * sg;
          g.beginPath();
          g.moveTo(bx + Math.cos(a + 2.4) * s * 0.1, by + Math.sin(a + 2.4) * s * 0.1);
          g.lineTo(bx, by);
          g.lineTo(bx + Math.cos(a - 2.4) * s * 0.1, by + Math.sin(a - 2.4) * s * 0.1);
          g.stroke();
        }
      }
      break;
    }
    case 2: {
      g.fillStyle = "rgb(226, 170, 40)";
      g.strokeStyle = pal.encre;
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(-s * 0.16, -s * 0.32);
      g.quadraticCurveTo(-s * 0.2, s * 0.1, -s * 0.36, s * 0.22);
      g.lineTo(s * 0.36, s * 0.22);
      g.quadraticCurveTo(s * 0.2, s * 0.1, s * 0.16, -s * 0.32);
      g.quadraticCurveTo(0, -s * 0.44, -s * 0.16, -s * 0.32);
      g.fill();
      g.stroke();
      g.fillStyle = pal.encre;
      g.beginPath();
      g.arc(0, s * 0.28, s * 0.07, 0, Math.PI * 2);
      g.fill();
      break;
    }
    case 3: {
      g.lineWidth = s * 0.16;
      g.strokeStyle = pal.encre;
      const trace = () => {
        g.beginPath();
        g.moveTo(s * 0.06, s * 0.4);
        g.lineTo(s * 0.06, -s * 0.12);
        g.arc(-s * 0.1, -s * 0.12, s * 0.16, 0, Math.PI, true);
        g.stroke();
      };
      g.lineWidth = s * 0.2;
      trace();
      g.lineWidth = s * 0.14;
      g.strokeStyle = "rgb(255, 255, 255)";
      trace();
      g.setLineDash([s * 0.07, s * 0.07]);
      g.strokeStyle = "rgb(214, 40, 56)";
      trace();
      g.setLineDash([]);
      break;
    }
    case 4:
      bonhomme(g, pal, 0, s * 0.02, s * 0.62, "rgb(214, 40, 56)");
      break;
    case 5:
      boite(g, pal, -s * 0.08, -s * 0.42, s * 0.16, s * 0.1, "rgb(214, 172, 74)", { r: 1, ombre: 0, trait: 1.4 });
      bille(g, pal, 0, -s * 0.02, s * 0.34, "rgb(250, 250, 255)", 0);
      break;
    case 6:
      cadeau(g, pal, -s * 0.32, -s * 0.22, s * 0.64, s * 0.52, "rgb(240, 248, 240)", "rgb(214, 40, 56)", 0, true);
      break;
    case 7:
      sapin(g, pal, 0, s * 0.38, s * 0.82);
      etoile(g, 0, -s * 0.44, s * 0.12, s * 0.05, "rgb(245, 200, 60)", null);
      break;
    case 8: {
      // Tête de renne
      g.strokeStyle = "rgb(240, 220, 190)";
      g.lineWidth = s * 0.07;
      for (const sg of [-1, 1]) {
        g.beginPath();
        g.moveTo(sg * s * 0.12, -s * 0.12);
        g.lineTo(sg * s * 0.3, -s * 0.42);
        g.moveTo(sg * s * 0.22, -s * 0.28);
        g.lineTo(sg * s * 0.38, -s * 0.3);
        g.stroke();
      }
      g.fillStyle = "rgb(230, 190, 150)";
      g.strokeStyle = pal.encre;
      g.lineWidth = 2;
      g.beginPath();
      g.ellipse(0, s * 0.05, s * 0.2, s * 0.26, 0, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      g.fillStyle = "rgb(230, 40, 50)";
      g.beginPath();
      g.arc(0, s * 0.26, s * 0.09, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = pal.encre;
      g.beginPath();
      g.arc(-s * 0.08, -s * 0.02, s * 0.035, 0, Math.PI * 2);
      g.arc(s * 0.08, -s * 0.02, s * 0.035, 0, Math.PI * 2);
      g.fill();
      break;
    }
    case 9: {
      g.strokeStyle = "rgb(245, 200, 80)";
      g.lineWidth = s * 0.06;
      g.beginPath();
      g.moveTo(-s * 0.4, s * 0.28);
      g.lineTo(s * 0.32, s * 0.28);
      g.quadraticCurveTo(s * 0.46, s * 0.28, s * 0.42, s * 0.14);
      g.stroke();
      boite(g, pal, -s * 0.36, -s * 0.14, s * 0.62, s * 0.34, "rgb(250, 240, 230)", { r: s * 0.08, ombre: 0, trait: 2 });
      cadeau(g, pal, -s * 0.28, -s * 0.36, s * 0.24, s * 0.22, "rgb(70, 170, 110)", "rgb(245, 200, 80)", 0);
      break;
    }
    case 10: {
      g.fillStyle = "rgb(255, 255, 255)";
      g.strokeStyle = pal.encre;
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(-s * 0.28, -s * 0.02);
      g.quadraticCurveTo(-s * 0.3, s * 0.36, 0, s * 0.44);
      g.quadraticCurveTo(s * 0.3, s * 0.36, s * 0.28, -s * 0.02);
      g.fill();
      g.stroke();
      g.fillStyle = "rgb(255, 214, 186)";
      g.beginPath();
      g.arc(0, -s * 0.04, s * 0.2, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      g.fillStyle = "rgb(255,255,255)";
      g.fillRect(-s * 0.28, -s * 0.22, s * 0.56, s * 0.1);
      g.fillStyle = "rgb(214, 40, 56)";
      g.beginPath();
      g.moveTo(-s * 0.26, -s * 0.22);
      g.quadraticCurveTo(0, -s * 0.6, s * 0.3, -s * 0.46);
      g.lineTo(s * 0.24, -s * 0.22);
      g.fill();
      g.fillStyle = pal.encre;
      g.beginPath();
      g.arc(-s * 0.07, -s * 0.06, s * 0.03, 0, Math.PI * 2);
      g.arc(s * 0.07, -s * 0.06, s * 0.03, 0, Math.PI * 2);
      g.fill();
      break;
    }
    case 11:
      etoile(g, 0, 0, s * 0.42, s * 0.18, "rgb(255, 250, 230)", pal.encre);
      break;
    default: {
      g.fillStyle = "rgba(255,255,255,0.4)";
      g.beginPath();
      g.moveTo(s * 0.3, -s * 0.3);
      g.lineTo(-s * 0.3, s * 0.1);
      g.lineTo(-s * 0.1, s * 0.3);
      g.fill();
      etoile(g, s * 0.22, -s * 0.22, s * 0.2, s * 0.08, "rgb(255, 250, 230)", pal.encre);
    }
  }
  g.restore();
}

export const fusion: CreerJeu = ({ pal, rng }) => {
  const fx = new Effets(rng);
  let pieces: Piece[] = [];
  let grille: (Piece | null)[][] = Array.from({ length: N }, () => new Array<Piece | null>(N).fill(null));
  let id = 0;
  let score = 0;
  let temps = 0;
  let anim = 0;
  let attente: "haut" | "bas" | "gauche" | "droite" | null = null;
  let depart: { x: number; y: number; fait: boolean } | null = null;
  let meilleure = 1;
  let message = "Glisse pour tout pousser d'un côté";
  let messageT = 3;
  let coups = 0;

  const cx = (c: number) => BX + E + c * (T + E);
  const cy = (r: number) => BY + E + r * (T + E);

  function poser() {
    const vides: [number, number][] = [];
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (!grille[r][c]) vides.push([r, c]);
    if (!vides.length) return;
    const [r, c] = vides[Math.floor(rng() * vides.length)];
    const p: Piece = { id: id++, n: rng() < 0.9 ? 1 : 2, r, c, dr: r, dc: c, t: 1, neuve: 0.0001, fusion: 0, mort: false, vient: false };
    grille[r][c] = p;
    pieces.push(p);
  }
  poser();
  poser();

  function peutBouger() {
    for (let r = 0; r < N; r++)
      for (let c = 0; c < N; c++) {
        const p = grille[r][c];
        if (!p) return true;
        if (c + 1 < N && grille[r][c + 1]?.n === p.n) return true;
        if (r + 1 < N && grille[r + 1][c]?.n === p.n) return true;
      }
    return false;
  }

  function bouger(dir: "haut" | "bas" | "gauche" | "droite") {
    if (jeu.fini) return;
    if (anim > 0) {
      attente = dir;
      return;
    }
    const dr = dir === "haut" ? -1 : dir === "bas" ? 1 : 0;
    const dc = dir === "gauche" ? -1 : dir === "droite" ? 1 : 0;
    const ordre = [0, 1, 2, 3];
    if (dr > 0 || dc > 0) ordre.reverse();
    const neuve: (Piece | null)[][] = Array.from({ length: N }, () => new Array<Piece | null>(N).fill(null));
    let bouge = false;
    let gain = 0;
    const fusions: Piece[] = [];
    const fusionnees = new Set<Piece>();
    for (const i of ordre)
      for (const j of ordre) {
        const r = dr !== 0 ? i : j;
        const c = dc !== 0 ? i : j;
        const p = grille[r][c];
        if (!p) continue;
        let rr = r;
        let cc = c;
        while (rr + dr >= 0 && rr + dr < N && cc + dc >= 0 && cc + dc < N && !neuve[rr + dr][cc + dc]) {
          rr += dr;
          cc += dc;
        }
        const devant = rr + dr >= 0 && rr + dr < N && cc + dc >= 0 && cc + dc < N ? neuve[rr + dr][cc + dc] : null;
        p.dr = p.r;
        p.dc = p.c;
        if (devant && devant.n === p.n && !fusionnees.has(devant)) {
          // Fusion : la pièce glisse sur l'autre et disparaît, l'autre monte d'un cran
          p.r = rr + dr;
          p.c = cc + dc;
          p.mort = true;
          devant.n++;
          devant.vient = true;
          devant.fusion = 0.0001;
          fusionnees.add(devant);
          gain += 2 ** devant.n;
          fusions.push(devant);
          bouge = true;
        } else {
          if (rr !== r || cc !== c) bouge = true;
          p.r = rr;
          p.c = cc;
          neuve[rr][cc] = p;
        }
        p.t = 0;
      }
    if (!bouge) return;
    coups++;
    for (const p of pieces) if (p.t !== 0) p.t = 1;
    grille = neuve;
    anim = ANIM;
    if (gain) {
      score += gain;
      for (const f of fusions) {
        if (f.n > meilleure) {
          meilleure = f.n;
          if (f.n >= 6) {
            fx.flotte(L / 2, BY - 20, `${NOMS[f.n]} !`, "rgb(245, 200, 60)", 22);
            note(pentatonique(6 + f.n), 0.7, 0.1);
          }
        }
      }
      note(pentatonique(3 + Math.min(10, Math.max(...fusions.map((f) => f.n)))), 0.3, 0.09);
    } else note(pentatonique(1), 0.08, 0.03);
  }

  function apresAnim() {
    for (const p of pieces) if (p.mort) {
      fx.gerbe(cx(p.c) + T / 2, cy(p.r) + T / 2, [FONDS[Math.min(12, p.n + 1)], "rgb(255,255,255)"], 6, 110, { taille: 2.5, vie: 0.45 });
    }
    pieces = pieces.filter((p) => !p.mort);
    for (const p of pieces) p.vient = false;
    poser();
    if (!peutBouger()) {
      jeu.fini = true;
      message = "Plus aucune fusion possible !";
      messageT = 99;
      note(150, 0.6, 0.1);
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
      for (const p of pieces) {
        if (p.t < 1) p.t = Math.min(1, p.t + dt / ANIM);
        if (p.neuve > 0) p.neuve = p.neuve + dt > 0.18 ? 0 : p.neuve + dt;
        if (p.fusion > 0) p.fusion = p.fusion + dt > 0.22 ? 0 : p.fusion + dt;
      }
      if (anim > 0) {
        anim -= dt;
        if (anim <= 0) {
          anim = 0;
          apresAnim();
          if (attente && !jeu.fini) {
            const d = attente;
            attente = null;
            bouger(d);
          }
        }
      }
      if (jeu.fini) return;
      temps += dt;
      if (temps >= DUREE) {
        temps = DUREE;
        jeu.fini = true;
        message = `Temps écoulé ! Plus belle pièce : ${NOMS[meilleure]}`;
        messageT = 99;
      }
      jeu.score = score;
    },
    dessiner(g: CanvasRenderingContext2D) {
      // Atelier du Père Noël : boiseries et guirlande
      const d = g.createLinearGradient(0, 0, 0, H);
      d.addColorStop(0, "rgb(60, 22, 30)");
      d.addColorStop(1, "rgb(34, 12, 20)");
      g.fillStyle = d;
      g.fillRect(0, 0, L, H);
      g.fillStyle = "rgba(255,255,255,0.035)";
      for (let k = 0; k < 9; k++) g.fillRect(k * 44 - 10, 0, 20, H);
      g.save();
      fx.decaler(g);
      // Temps : une bougie qui se consume
      const p = borne(1 - temps / DUREE, 0, 1);
      boite(g, pal, 16, 48, L - 32, 14, "rgba(0,0,0,0.35)", { r: 7, ombre: 0, trait: 0 });
      boite(g, pal, 16, 48, Math.max(14, (L - 32) * p), 14, p < 0.15 ? pal.accent : "rgb(250, 240, 225)", { r: 7, ombre: 0, trait: 2 });
      const fx0 = 16 + Math.max(14, (L - 32) * p);
      g.fillStyle = teinte("rgb(255, 190, 80)", 0.35);
      g.beginPath();
      g.arc(fx0, 55, 12 + Math.sin(temps * 14) * 1.5, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "rgb(255, 200, 70)";
      g.beginPath();
      g.ellipse(fx0 + 4, 55, 7, 4 + Math.sin(temps * 17) * 0.8, 0, 0, Math.PI * 2);
      g.fill();
      texte(g, pal, `Plus belle pièce : ${NOMS[meilleure]}`, L / 2, 84, { taille: 13, couleur: "rgb(255, 230, 190)" });
      // Plateau
      boite(g, pal, BX, BY, TAILLE, TAILLE, "rgb(118, 72, 44)", { r: 14, ombre: 5 });
      for (let r = 0; r < N; r++)
        for (let c = 0; c < N; c++) boite(g, pal, cx(c), cy(r), T, T, "rgba(0, 0, 0, 0.22)", { r: 10, ombre: 0, trait: 0 });
      const ordre = [...pieces].sort((a, b) => Number(b.mort) - Number(a.mort));
      for (const q of ordre) {
        const e = q.t < 1 ? 1 - (1 - q.t) * (1 - q.t) : 1;
        const x = cx(q.dc) + (cx(q.c) - cx(q.dc)) * e;
        const y = cy(q.dr) + (cy(q.r) - cy(q.dr)) * e;
        const n = q.mort ? q.n : q.vient && q.t < 1 ? q.n - 1 : q.n;
        let s = 1;
        if (q.neuve > 0) s = 0.4 + 0.6 * (q.neuve / 0.18);
        if (q.fusion > 0 && q.t >= 1) s = 1 + 0.16 * Math.sin((q.fusion / 0.22) * Math.PI);
        g.save();
        g.translate(x + T / 2, y + T / 2);
        g.scale(s, s);
        const fondT = FONDS[Math.min(12, n)];
        boite(g, pal, -T / 2, -T / 2, T, T, fondT, { r: 10, ombre: 3, trait: 2.5 });
        const dg = g.createLinearGradient(0, -T / 2, 0, T / 2);
        dg.addColorStop(0, "rgba(255,255,255,0.28)");
        dg.addColorStop(1, "rgba(0,0,0,0.1)");
        g.fillStyle = dg;
        g.beginPath();
        g.roundRect(-T / 2 + 2, -T / 2 + 2, T - 4, T - 4, 9);
        g.fill();
        if (n >= 11) {
          g.fillStyle = teinte("rgb(255, 255, 255)", 0.25 + 0.2 * Math.sin(temps * 5));
          g.beginPath();
          g.roundRect(-T / 2 + 2, -T / 2 + 2, T - 4, T - 4, 9);
          g.fill();
        }
        icone(g, pal, Math.min(12, n), 0, -6, T * 0.78);
        texte(g, pal, String(2 ** n), T / 2 - 7, T / 2 - 10, { taille: n >= 10 ? 10 : 12, align: "right", mono: true, couleur: CLAIR(n) ? pal.encre : "rgb(255, 248, 236)" });
        g.restore();
      }
      // Progression : les pièces à obtenir
      const pas2 = (L - 40) / 11;
      for (let n = 1; n <= 11; n++) {
        const x = 20 + pas2 * (n - 0.5);
        const atteinte = n <= meilleure;
        boite(g, pal, x - 13, 458, 26, 26, atteinte ? FONDS[n] : "rgba(255,255,255,0.08)", { r: 6, ombre: atteinte ? 2 : 0, trait: atteinte ? 1.5 : 0 });
        if (atteinte) icone(g, pal, n, x, 470, 22);
        else texte(g, pal, "?", x, 471, { taille: 12, couleur: "rgba(255,255,255,0.35)" });
      }
      texte(g, pal, coups ? `${coups} mouvements` : "Deux pièces pareilles fusionnent", L / 2, 508, { taille: 12, couleur: "rgba(255, 230, 200, 0.75)" });
      fx.dessiner(g, pal);
      g.restore();
      bandeau(g, pal, L, `${score} pts`, `${Math.ceil(DUREE - temps)} s`);
      if (messageT > 0) pastille(g, pal, message, L / 2, BY + TAILLE / 2, 14);
      fx.voile(g, L, H);
    },
    saisie(e: Saisie) {
      if (e.type === "down") depart = { x: e.x, y: e.y, fait: false };
      else if (e.type === "move" && depart && !depart.fait && e.appui !== false) {
        const dir = glissement(depart.x, depart.y, e.x, e.y, 34);
        if (dir) {
          depart.fait = true;
          bouger(dir);
        }
      } else if (e.type === "up" && depart) {
        if (!depart.fait) {
          const dir = glissement(depart.x, depart.y, e.x, e.y, 16);
          if (dir) bouger(dir);
        }
        depart = null;
      } else if (e.type === "keydown") {
        const dir = directionTouche(e.key);
        if (dir) bouger(dir);
      }
    },
  };
  return jeu;
};
