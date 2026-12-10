import { bandeau, bille, boite, Effets, etoile, mmss, note, pastille, pentatonique, teinte, texte, type CreerJeu, type Palette, type Saisie } from "./moteur";

/**
 * La Découpe des friandises (case 21) : dans la cuisine de la Mère Noël,
 * les friandises volent ; tranche-les d'un glissement de doigt (ou souris
 * appuyée). 10 points par friandise, 50 pour une étoile dorée, et +10 par
 * friandise d'un même geste à partir de 3 (combo).
 * - Une friandise qui retombe sans être tranchée coûte une vie (3 vies).
 * - Un pétard tranché explose : une vie en moins, et tout ce qui vole part.
 * Il en vole de plus en plus, de plus en plus vite. Au bout de 2 minutes, le
 * four sonne : fin de partie.
 */
const L = 360;
const H = 540;
const DUREE = 120;
const GRAV = 980;
const PAS = 1 / 120;

type Sorte = "clementine" | "pain" | "boule" | "sucre" | "dore" | "petard";
type Objet = { x: number; y: number; vx: number; vy: number; r: number; sorte: Sorte; rot: number; vr: number; couleur: string };
type Moitie = { x: number; y: number; vx: number; vy: number; r: number; sorte: Sorte; rot: number; vr: number; a: number; cote: 1 | -1; couleur: string; t: number };
type Tache = { x: number; y: number; r: number; c: string; t: number };

const JUS: Record<Sorte, string> = {
  clementine: "rgb(255, 150, 40)",
  pain: "rgb(190, 120, 60)",
  boule: "rgb(230, 70, 90)",
  sucre: "rgb(240, 80, 100)",
  dore: "rgb(255, 214, 80)",
  petard: "rgb(255, 120, 40)",
};

function dessinerObjet(g: CanvasRenderingContext2D, pal: Palette, sorte: Sorte, r: number, couleur: string, t: number) {
  switch (sorte) {
    case "clementine": {
      const d = g.createRadialGradient(-r * 0.35, -r * 0.35, r * 0.1, 0, 0, r);
      d.addColorStop(0, "rgb(255, 190, 90)");
      d.addColorStop(1, "rgb(240, 120, 20)");
      g.fillStyle = d;
      g.strokeStyle = pal.encre;
      g.lineWidth = 2.5;
      g.beginPath();
      g.arc(0, 0, r, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      g.fillStyle = "rgba(180, 80, 0, 0.35)";
      for (let k = 0; k < 9; k++) {
        const a = k * 2.4;
        g.beginPath();
        g.arc(Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55, 1.3, 0, Math.PI * 2);
        g.fill();
      }
      g.fillStyle = "rgb(60, 150, 70)";
      g.beginPath();
      g.ellipse(r * 0.25, -r * 0.95, r * 0.32, r * 0.14, -0.5, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      break;
    }
    case "pain": {
      const c = "rgb(176, 104, 50)";
      g.fillStyle = c;
      g.strokeStyle = pal.encre;
      g.lineWidth = 2.5;
      g.beginPath();
      g.arc(0, -r * 0.55, r * 0.38, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      g.beginPath();
      g.moveTo(-r * 0.3, -r * 0.2);
      g.lineTo(-r * 0.9, -r * 0.05);
      g.lineTo(-r * 0.85, r * 0.15);
      g.lineTo(-r * 0.32, r * 0.12);
      g.lineTo(-r * 0.6, r * 0.9);
      g.lineTo(-r * 0.25, r * 0.95);
      g.lineTo(0, r * 0.45);
      g.lineTo(r * 0.25, r * 0.95);
      g.lineTo(r * 0.6, r * 0.9);
      g.lineTo(r * 0.32, r * 0.12);
      g.lineTo(r * 0.85, r * 0.15);
      g.lineTo(r * 0.9, -r * 0.05);
      g.lineTo(r * 0.3, -r * 0.2);
      g.closePath();
      g.fill();
      g.stroke();
      g.strokeStyle = "rgb(255, 250, 245)";
      g.lineWidth = 1.6;
      g.beginPath();
      g.arc(0, -r * 0.5, r * 0.18, 0.2, Math.PI - 0.2);
      g.moveTo(-r * 0.78, 0);
      g.lineTo(-r * 0.62, 0.05 * r);
      g.moveTo(r * 0.78, 0);
      g.lineTo(r * 0.62, 0.05 * r);
      g.stroke();
      g.fillStyle = "rgb(214, 40, 56)";
      for (const by of [0.05, 0.3]) {
        g.beginPath();
        g.arc(0, by * r, r * 0.08, 0, Math.PI * 2);
        g.fill();
      }
      g.fillStyle = pal.encre;
      g.beginPath();
      g.arc(-r * 0.13, -r * 0.62, r * 0.05, 0, Math.PI * 2);
      g.arc(r * 0.13, -r * 0.62, r * 0.05, 0, Math.PI * 2);
      g.fill();
      break;
    }
    case "boule":
      boite(g, pal, -r * 0.2, -r * 1.12, r * 0.4, r * 0.28, "rgb(214, 172, 74)", { r: 1.5, ombre: 0, trait: 1.5 });
      bille(g, pal, 0, 0, r * 0.95, couleur, 0);
      g.strokeStyle = "rgba(255,255,255,0.55)";
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(-r * 0.9, r * 0.1);
      g.quadraticCurveTo(0, r * 0.4, r * 0.9, r * 0.1);
      g.stroke();
      break;
    case "sucre": {
      const trace = () => {
        g.beginPath();
        g.moveTo(r * 0.15, r * 0.95);
        g.lineTo(r * 0.15, -r * 0.3);
        g.arc(-r * 0.25, -r * 0.3, r * 0.4, 0, Math.PI, true);
        g.stroke();
      };
      g.lineCap = "round";
      g.strokeStyle = pal.encre;
      g.lineWidth = r * 0.5;
      trace();
      g.strokeStyle = "rgb(255, 255, 255)";
      g.lineWidth = r * 0.36;
      trace();
      g.setLineDash([r * 0.2, r * 0.2]);
      g.strokeStyle = "rgb(214, 40, 56)";
      trace();
      g.setLineDash([]);
      g.lineCap = "butt";
      break;
    }
    case "dore":
      g.fillStyle = teinte("rgb(255, 214, 80)", 0.35 + 0.2 * Math.sin(t * 10));
      g.beginPath();
      g.arc(0, 0, r * 1.5, 0, Math.PI * 2);
      g.fill();
      etoile(g, 0, 0, r * 1.05, r * 0.45, "rgb(255, 205, 60)", pal.encre);
      break;
    case "petard": {
      boite(g, pal, -r * 0.55, -r * 0.85, r * 1.1, r * 1.7, "rgb(200, 30, 40)", { r: 4, ombre: 0, trait: 2.5 });
      g.fillStyle = "rgb(250, 210, 70)";
      g.fillRect(-r * 0.55 + 1.5, -r * 0.3, r * 1.1 - 3, r * 0.22);
      g.fillRect(-r * 0.55 + 1.5, r * 0.25, r * 1.1 - 3, r * 0.22);
      g.strokeStyle = "rgb(120, 90, 60)";
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(0, -r * 0.85);
      g.quadraticCurveTo(r * 0.3, -r * 1.2, r * 0.15, -r * 1.4);
      g.stroke();
      const f = 0.6 + 0.4 * Math.sin(t * 30);
      g.fillStyle = teinte("rgb(255, 230, 120)", f);
      etoile(g, r * 0.15, -r * 1.45, r * 0.35 * f + 2, r * 0.12, teinte("rgb(255, 230, 120)", f), null, t * 9);
      texte(g, pal, "!", 0, 0, { taille: r * 0.8, couleur: "rgb(255, 245, 220)" });
      break;
    }
  }
}

export const tranche: CreerJeu = ({ pal, rng }) => {
  const fx = new Effets(rng);
  const neigeFenetre = Array.from({ length: 16 }, () => ({ x: rng(), y: rng(), v: 0.08 + rng() * 0.12 }));
  const objets: Objet[] = [];
  const moities: Moitie[] = [];
  const taches: Tache[] = [];
  const lame: { x: number; y: number; t: number }[] = [];
  let enLame = false;
  let dernier: { x: number; y: number } | null = null;
  let combo = 0;
  let comboT = 0;
  let comboX = 0;
  let comboY = 0;
  let file: { t: number; x: number; vx: number; vy: number; sorte: Sorte }[] = [];
  let prochaine = 1.1;
  let temps = 0;
  let reste = 0;
  let score = 0;
  let vies = 3;
  let tranchees = 0;
  let message = "Glisse le doigt pour trancher";
  let messageT = 2.6;

  function vague() {
    const k = 1 + Math.floor(rng() * Math.min(5, 1 + temps / 18));
    const pBombe = temps < 8 ? 0 : Math.min(0.22, 0.06 + temps * 0.0018);
    let bombe = false;
    for (let i = 0; i < k; i++) {
      const x = 50 + rng() * (L - 100);
      const sommet = 70 + rng() * 170;
      const vy = -Math.sqrt(2 * GRAV * (H + 30 - sommet));
      const vx = (L / 2 - x) * (0.35 + rng() * 0.4) + (rng() - 0.5) * 60;
      let sorte: Sorte = (["clementine", "pain", "boule", "sucre"] as const)[Math.floor(rng() * 4)];
      if (!bombe && rng() < pBombe) {
        sorte = "petard";
        bombe = true;
      } else if (rng() < 0.04) sorte = "dore";
      file.push({ t: rng() * Math.min(0.5, 0.12 * k), x, vx, vy, sorte });
    }
  }

  function perdreVie(x: number, y: number) {
    vies--;
    fx.flash(pal.accent, 0.2);
    note(130, 0.4, 0.1);
    if (vies <= 0) {
      jeu.fini = true;
      message = `${tranchees} friandises tranchées`;
      messageT = 99;
    }
    fx.gerbe(x, Math.min(y, H - 10), [pal.accent], 6, 90, { forme: "rond", taille: 2.5, vie: 0.4 });
  }

  function trancher(o: Objet, a: number) {
    const i = objets.indexOf(o);
    if (i < 0) return;
    objets.splice(i, 1);
    if (o.sorte === "petard") {
      fx.gerbe(o.x, o.y, ["rgb(255, 220, 120)", "rgb(255, 120, 40)", pal.neige], 40, 320, { taille: 4, vie: 0.7 });
      fx.secouer(14);
      fx.flash("rgb(255, 240, 200)", 0.6);
      note(80, 0.7, 0.2);
      for (const p of objets.splice(0)) fx.gerbe(p.x, p.y, [JUS[p.sorte]], 6, 200, { taille: 3 });
      file = [];
      perdreVie(o.x, o.y);
      return;
    }
    const nx = -Math.sin(a);
    const ny = Math.cos(a);
    for (const cote of [1, -1] as const)
      moities.push({ x: o.x, y: o.y, vx: o.vx + nx * 110 * cote, vy: o.vy + ny * 110 * cote - 40, r: o.r, sorte: o.sorte, rot: o.rot, vr: o.vr + cote * 3, a, cote, couleur: o.couleur, t: 0 });
    fx.gerbe(o.x, o.y, [JUS[o.sorte], "rgb(255,255,255)"], 10, 190, { forme: "rond", taille: 3, vie: 0.5 });
    taches.push({ x: o.x, y: o.y, r: o.r * (0.9 + fx.decor() * 0.5), c: JUS[o.sorte], t: 0 });
    if (taches.length > 14) taches.shift();
    const gain = o.sorte === "dore" ? 50 : 10;
    score += gain;
    tranchees++;
    combo++;
    comboT = 0.3;
    comboX = o.x;
    comboY = o.y;
    fx.flotte(o.x, o.y - 18, `+${gain}`, o.sorte === "dore" ? pal.accent2 : pal.creme, o.sorte === "dore" ? 20 : 15);
    note(pentatonique(5 + (combo % 8)), 0.2, 0.09);
  }

  function finCombo() {
    if (combo >= 3) {
      const b = combo * 10;
      score += b;
      fx.flotte(comboX, comboY - 40, `Combo ×${combo} +${b}`, pal.accent2, 20);
      note(pentatonique(12), 0.5, 0.1);
    }
    combo = 0;
  }

  function couper(x0: number, y0: number, x1: number, y1: number) {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const l2 = dx * dx + dy * dy;
    if (l2 < 25) return;
    const a = Math.atan2(dy, dx);
    for (const o of [...objets]) {
      const t = Math.max(0, Math.min(1, ((o.x - x0) * dx + (o.y - y0) * dy) / l2));
      const d = Math.hypot(o.x - (x0 + dx * t), o.y - (y0 + dy * t));
      if (d < o.r + 5) trancher(o, a);
    }
  }

  function pas(h: number) {
    for (const o of objets) {
      o.vy += GRAV * h;
      o.x += o.vx * h;
      o.y += o.vy * h;
      o.rot += o.vr * h;
      if (o.x < o.r || o.x > L - o.r) o.vx = -o.vx * 0.6;
      o.x = Math.max(o.r, Math.min(L - o.r, o.x));
    }
    for (let i = objets.length - 1; i >= 0; i--) {
      const o = objets[i];
      if (o.vy > 0 && o.y > H + 40) {
        objets.splice(i, 1);
        if (o.sorte !== "petard" && o.sorte !== "dore" && !jeu.fini) {
          perdreVie(o.x, H);
          combo = 0;
        }
      }
    }
    for (const m of moities) {
      m.vy += GRAV * h;
      m.x += m.vx * h;
      m.y += m.vy * h;
      m.rot += m.vr * h;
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
      for (const t of taches) t.t += dt;
      for (let i = moities.length - 1; i >= 0; i--) {
        moities[i].t += dt;
        if (moities[i].y > H + 60) moities.splice(i, 1);
      }
      const maintenant = temps;
      while (lame.length && maintenant - lame[0].t > 0.14) lame.shift();
      if (comboT > 0) {
        comboT -= dt;
        if (comboT <= 0) finCombo();
      }
      if (jeu.fini) {
        reste += dt;
        while (reste >= PAS) {
          reste -= PAS;
          for (const m of moities) {
            m.vy += GRAV * PAS;
            m.y += m.vy * PAS;
          }
        }
        return;
      }
      temps += dt;
      if (temps >= DUREE) {
        temps = DUREE;
        jeu.fini = true;
        message = "Ding ! Le four sonne, fin du service";
        messageT = 99;
        note(pentatonique(12), 0.8, 0.1);
        finCombo();
        jeu.score = score;
        return;
      }
      prochaine -= dt;
      if (prochaine <= 0) {
        vague();
        prochaine = Math.max(0.75, 1.9 - temps * 0.012) + rng() * 0.5;
      }
      for (let i = file.length - 1; i >= 0; i--) {
        file[i].t -= dt;
        if (file[i].t <= 0) {
          const f = file.splice(i, 1)[0];
          const r = f.sorte === "pain" ? 25 : f.sorte === "petard" ? 21 : f.sorte === "dore" ? 20 : 22;
          objets.push({ x: f.x, y: H + 30, vx: f.vx, vy: f.vy * (1 + Math.min(0.08, temps * 0.0006)), r, sorte: f.sorte, rot: rng() * 6, vr: (rng() - 0.5) * 5, couleur: ["rgb(222, 52, 70)", "rgb(58, 128, 232)", "rgb(36, 158, 88)", "rgb(150, 82, 214)"][Math.floor(rng() * 4)] });
          note(pentatonique(0), 0.06, 0.02);
        }
      }
      reste += dt;
      while (reste >= PAS) {
        reste -= PAS;
        pas(PAS);
      }
      jeu.score = score;
    },
    dessiner(g: CanvasRenderingContext2D) {
      // Cuisine : boiseries, fenêtre sur la nuit, étagère
      const d = g.createLinearGradient(0, 0, 0, H);
      d.addColorStop(0, "rgb(70, 40, 30)");
      d.addColorStop(1, "rgb(40, 22, 18)");
      g.fillStyle = d;
      g.fillRect(0, 0, L, H);
      g.fillStyle = "rgba(255,255,255,0.04)";
      for (let k = 0; k < 8; k++) g.fillRect(k * 48, 0, 2, H);
      boite(g, pal, 196, 58, 140, 104, "rgb(26, 34, 80)", { r: 6, ombre: 4 });
      g.fillStyle = "rgba(255,255,255,0.85)";
      for (const f of neigeFenetre) {
        const yy = 62 + ((f.y + temps * f.v) % 1) * 96;
        g.beginPath();
        g.arc(200 + f.x * 132, yy, 1.6, 0, Math.PI * 2);
        g.fill();
      }
      g.fillStyle = "rgb(240, 245, 255)";
      g.fillRect(200, 150, 132, 8);
      g.fillStyle = "rgb(110, 66, 38)";
      g.fillRect(264, 58, 4, 104);
      g.fillRect(196, 108, 140, 4);
      g.strokeStyle = pal.encre;
      g.lineWidth = 3;
      g.strokeRect(196, 58, 140, 104);
      boite(g, pal, 16, 118, 150, 10, "rgb(150, 96, 54)", { r: 3, ombre: 3 });
      for (const [jx, jc] of [
        [28, "rgb(230, 120, 60)"],
        [62, "rgb(200, 60, 70)"],
        [98, "rgb(240, 200, 90)"],
        [132, "rgb(120, 170, 90)"],
      ] as const) {
        boite(g, pal, jx, 90, 24, 28, teinte(jc, 0.85), { r: 5, ombre: 0, trait: 2 });
        boite(g, pal, jx - 2, 84, 28, 8, "rgb(240, 230, 210)", { r: 2, ombre: 0, trait: 2 });
      }
      // Taches de jus sur le mur
      for (const t of taches) {
        g.globalAlpha = Math.max(0, 0.45 - t.t * 0.05);
        g.fillStyle = t.c;
        g.beginPath();
        g.arc(t.x, t.y, t.r, 0, Math.PI * 2);
        g.fill();
        for (let k = 0; k < 5; k++) {
          g.beginPath();
          g.arc(t.x + Math.cos(k * 1.3) * t.r * 1.3, t.y + Math.sin(k * 1.3) * t.r * 1.3, t.r * 0.18, 0, Math.PI * 2);
          g.fill();
        }
      }
      g.globalAlpha = 1;
      // Plan de travail
      boite(g, pal, -6, H - 40, L + 12, 50, "rgb(150, 96, 54)", { r: 4, ombre: 0 });
      g.fillStyle = "rgba(255,255,255,0.12)";
      g.fillRect(0, H - 36, L, 3);
      g.save();
      fx.decaler(g);
      for (const m of moities) {
        g.save();
        g.translate(m.x, m.y);
        g.rotate(m.a);
        g.beginPath();
        g.rect(-60, m.cote > 0 ? 0 : -60, 120, 60);
        g.clip();
        g.rotate(-m.a + m.rot);
        dessinerObjet(g, pal, m.sorte, m.r, m.couleur, temps);
        g.restore();
        // Face coupée
        g.save();
        g.translate(m.x, m.y);
        g.rotate(m.a);
        g.fillStyle = m.sorte === "clementine" ? "rgb(255, 200, 110)" : m.sorte === "pain" ? "rgb(220, 160, 100)" : "rgba(255, 255, 255, 0.8)";
        g.fillRect(-m.r * 0.85, -1.5, m.r * 1.7, 3);
        g.restore();
      }
      for (const o of objets) {
        g.save();
        g.translate(o.x, o.y);
        g.rotate(o.rot);
        dessinerObjet(g, pal, o.sorte, o.r, o.couleur, temps);
        g.restore();
      }
      // La lame : traînée lumineuse qui s'amincit
      if (lame.length > 1) {
        g.lineCap = "round";
        for (let i = 1; i < lame.length; i++) {
          const f = i / lame.length;
          g.strokeStyle = teinte("rgb(220, 240, 255)", 0.25 * f);
          g.lineWidth = 12 * f;
          g.beginPath();
          g.moveTo(lame[i - 1].x, lame[i - 1].y);
          g.lineTo(lame[i].x, lame[i].y);
          g.stroke();
          g.strokeStyle = teinte("rgb(255, 255, 255)", 0.95 * f);
          g.lineWidth = 4 * f;
          g.stroke();
        }
        g.lineCap = "butt";
      }
      fx.dessiner(g, pal);
      g.restore();
      bandeau(g, pal, L, `${score} pts`, "");
      texte(g, pal, mmss(DUREE - temps), L / 2 + 10, 21, { taille: 14, mono: true, couleur: DUREE - temps < 10 ? pal.accentCarte : pal.encre });
      for (let k = 0; k < 3; k++) {
        const pleine = k < vies;
        g.save();
        g.translate(L - 30 - k * 22, 21);
        g.globalAlpha = pleine ? 1 : 0.3;
        dessinerObjet(g, pal, "clementine", 7.5, "", 0);
        g.restore();
      }
      if (messageT > 0) pastille(g, pal, message, L / 2, 250, 14);
      fx.voile(g, L, H);
    },
    saisie(e: Saisie) {
      if (jeu.fini) return;
      if (e.type === "down") {
        enLame = true;
        dernier = { x: e.x, y: e.y };
        lame.length = 0;
        lame.push({ x: e.x, y: e.y, t: temps });
      } else if (e.type === "move") {
        if (!enLame || e.appui === false) {
          if (e.appui === false) enLame = false;
          return;
        }
        if (dernier) couper(dernier.x, dernier.y, e.x, e.y);
        dernier = { x: e.x, y: e.y };
        lame.push({ x: e.x, y: e.y, t: temps });
      } else if (e.type === "up") {
        enLame = false;
        dernier = null;
      }
    },
  };
  return jeu;
};
