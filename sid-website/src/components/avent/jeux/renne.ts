import { assombrir, bandeau, boite, ciel, collines, Effets, etoile, flocons, note, pentatonique, rond, teinte, texte, type CreerJeu, type Saisie } from "./moteur";

/**
 * Le Renne volant : toucher (ou espace, ↑) donne un coup d'ailes… de sabots.
 * Il faut passer entre les cheminées (en bas) et les stalactites de glace
 * (en haut). 10 points par passage, 5 par étoile attrapée. Le défilement
 * accélère et les passages se resserrent.
 */
const L = 360;
const H = 540;
const SOL = H - 46;
const RX = 96;
const LARG = 56;

type Obstacle = { x: number; trou: number; ouverture: number; passe: boolean; etoile: boolean };

export const renne: CreerJeu = ({ pal, rng }) => {
  const fx = new Effets(rng);
  const etoilesCiel = flocons(40, L, 300, rng);
  const neige = flocons(26, L, H, rng);
  const obstacles: Obstacle[] = [];
  let y = H / 2 - 40;
  let vy = 0;
  let temps = 0;
  let score = 0;
  let passes = 0;
  let demarre = false;
  let decor = 0;
  let message = "Touche pour voler";
  let messageT = 99;

  const vitesse = () => Math.min(250, 145 + passes * 3.2);
  const ouverture = () => Math.max(118, 168 - passes * 1.8);

  function ajouter(x: number) {
    const ouv = ouverture();
    const trou = 90 + ouv / 2 + rng() * (SOL - 90 - ouv - 40);
    obstacles.push({ x, trou, ouverture: ouv, passe: false, etoile: rng() < 0.45 });
  }

  function battre() {
    if (jeu.fini) return;
    if (!demarre) {
      demarre = true;
      messageT = 0;
      ajouter(L + 40);
    }
    vy = -360;
    fx.gerbe(RX - 14, y + 8, [pal.neige], 5, 70, { gravite: 120, forme: "rond", taille: 2, vie: 0.4 });
  }

  function crash() {
    jeu.fini = true;
    message = "Atterrissage forcé !";
    messageT = 99;
    fx.gerbe(RX, y, [pal.neige, "rgb(150, 98, 60)", pal.accent], 26, 220);
    fx.secouer(12);
    fx.flash(pal.accent, 0.3);
    note(140, 0.6, 0.16);
  }

  const jeu = {
    largeur: L,
    hauteur: H,
    score: 0,
    fini: false,
    maj(dt: number) {
      fx.maj(dt);
      temps += dt;
      for (const f of neige) {
        f.y += f.v * dt;
        f.x -= (demarre && !jeu.fini ? vitesse() : 40) * 0.4 * dt;
        if (f.y > H) f.y = -4;
        if (f.x < 0) f.x += L;
      }
      if (!demarre) {
        y = H / 2 - 40 + Math.sin(temps * 3) * 8;
        return;
      }
      if (jeu.fini) {
        if (y < SOL - 12) {
          vy += 1300 * dt;
          y = Math.min(SOL - 12, y + vy * dt);
        }
        return;
      }
      const v = vitesse();
      decor += v * dt;
      vy += 1250 * dt;
      y += vy * dt;
      if (y < 12) {
        y = 12;
        vy = 0;
      }
      for (const o of obstacles) o.x -= v * dt;
      while (obstacles.length && obstacles[0].x + LARG < -10) obstacles.shift();
      const der = obstacles[obstacles.length - 1];
      if (der && der.x < L - 190 - rng() * 40) ajouter(L + 20);

      if (y > SOL - 12) return crash();
      for (const o of obstacles) {
        const dansX = RX + 14 > o.x + 4 && RX - 16 < o.x + LARG - 4;
        if (dansX && (y - 11 < o.trou - o.ouverture / 2 || y + 11 > o.trou + o.ouverture / 2)) return crash();
        if (o.etoile && Math.abs(o.x + LARG / 2 - RX) < 18 && Math.abs(o.trou - y) < 22) {
          o.etoile = false;
          score += 5;
          fx.gerbe(RX + 10, o.trou, [pal.accent2, pal.neige], 10, 130, { forme: "etoile", gravite: 0, taille: 3 });
          fx.flotte(RX + 10, o.trou - 16, "+5", pal.accent2, 14);
        }
        if (!o.passe && o.x + LARG < RX - 16) {
          o.passe = true;
          passes++;
          score += 10;
          note(pentatonique(5 + (passes % 8)), 0.35, 0.08);
          if (passes % 10 === 0) {
            fx.flotte(L / 2, 120, `${passes} passages !`, pal.accent2, 22);
            fx.flash(pal.accent2, 0.18);
          }
        }
      }
      jeu.score = score;
    },
    dessiner(g: CanvasRenderingContext2D) {
      ciel(g, pal, L, H, etoilesCiel, temps);
      rond(g, pal, 70, 80, 18, teinte(pal.neige, 0.9), { ombre: 0, trait: 0 });
      // Montagnes lointaines
      g.fillStyle = assombrir(pal.fond, 0.25);
      g.beginPath();
      g.moveTo(0, SOL);
      for (let x = 0; x <= L; x += 8) g.lineTo(x, SOL - 90 - Math.abs(Math.sin((x + decor * 0.15) / 60)) * 60);
      g.lineTo(L, SOL);
      g.fill();
      g.save();
      fx.decaler(g);
      for (const o of obstacles) {
        const hautTrou = o.trou - o.ouverture / 2;
        const basTrou = o.trou + o.ouverture / 2;
        // Stalactites de glace (haut)
        g.fillStyle = "rgb(190, 225, 245)";
        g.strokeStyle = pal.encre;
        g.lineWidth = 2.5;
        g.beginPath();
        g.moveTo(o.x - 4, 0);
        g.lineTo(o.x - 4, hautTrou - 22);
        for (let k = 0; k <= 4; k++) {
          const px = o.x - 4 + (k * (LARG + 8)) / 4;
          g.lineTo(px, k % 2 ? hautTrou : hautTrou - 18);
        }
        g.lineTo(o.x + LARG + 4, 0);
        g.closePath();
        g.fill();
        g.stroke();
        g.fillStyle = "rgba(255,255,255,0.6)";
        g.fillRect(o.x + 6, 0, 6, hautTrou - 30);
        // Cheminée (bas)
        boite(g, pal, o.x, basTrou, LARG, SOL - basTrou + 10, "rgb(170, 70, 56)", { r: 2, ombre: 3 });
        g.strokeStyle = teinte(pal.encre, 0.25);
        g.lineWidth = 1;
        for (let yy = basTrou + 14; yy < SOL; yy += 12) {
          g.beginPath();
          g.moveTo(o.x + 2, yy);
          g.lineTo(o.x + LARG - 2, yy);
          g.stroke();
        }
        boite(g, pal, o.x - 6, basTrou - 6, LARG + 12, 12, pal.neige, { r: 3, ombre: 0, trait: 2.5 });
        if (o.etoile) etoile(g, o.x + LARG / 2, o.trou + Math.sin(temps * 4 + o.x) * 4, 10, 4.5, pal.accent2, pal.encre, temps);
      }
      collines(g, pal, L, SOL - 6, H);
      for (const f of neige) {
        g.fillStyle = "rgba(255,255,255,0.6)";
        g.beginPath();
        g.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        g.fill();
      }
      // Renne
      const pente = Math.max(-0.5, Math.min(0.9, vy / 700));
      g.save();
      g.translate(RX, y);
      g.rotate(pente);
      const brun = "rgb(150, 98, 60)";
      const sabots = Math.sin(temps * (vy < 0 ? 26 : 10)) * 4;
      g.strokeStyle = assombrir(brun, 0.3);
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(-8, 8);
      g.lineTo(-12 - sabots, 18);
      g.moveTo(6, 8);
      g.lineTo(10 + sabots, 18);
      g.stroke();
      boite(g, pal, -18, -8, 32, 18, brun, { r: 9, ombre: 2, trait: 2.5 });
      g.fillStyle = "rgb(236, 206, 170)";
      g.beginPath();
      g.ellipse(-2, 4, 9, 4, 0, 0, Math.PI * 2);
      g.fill();
      rond(g, pal, 16, -10, 9, brun, { ombre: 0, trait: 2.5 });
      g.strokeStyle = "rgb(110, 72, 44)";
      g.lineWidth = 2.5;
      g.beginPath();
      g.moveTo(13, -18);
      g.lineTo(8, -28);
      g.lineTo(3, -28);
      g.moveTo(9, -25);
      g.lineTo(12, -32);
      g.moveTo(19, -18);
      g.lineTo(22, -29);
      g.lineTo(27, -30);
      g.stroke();
      g.fillStyle = pal.encre;
      g.beginPath();
      g.arc(18, -12, 1.8, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = teinte(pal.accent, 0.35 + 0.2 * Math.sin(temps * 9));
      g.beginPath();
      g.arc(25, -7, 7, 0, Math.PI * 2);
      g.fill();
      rond(g, pal, 25, -7, 3.5, pal.accent, { ombre: 0, trait: 1.5 });
      // Écharpe
      g.fillStyle = pal.accent2;
      g.fillRect(6, -4, 6, 10);
      g.restore();
      fx.dessiner(g, pal);
      g.restore();
      bandeau(g, pal, L, `${score} pts`, `${passes} passage${passes > 1 ? "s" : ""}`);
      if (messageT > 0) {
        g.font = `800 17px "Archivo", system-ui, sans-serif`;
        const w = (g.measureText?.(message)?.width ?? 180) + 32;
        boite(g, pal, L / 2 - w / 2, 150, w, 36, pal.encre, { r: 18, ombre: 3, trait: 0 });
        texte(g, pal, message, L / 2, 168, { taille: 17, couleur: pal.creme });
      }
      fx.voile(g, L, H);
    },
    saisie(e: Saisie) {
      if (e.type === "down" || (e.type === "keydown" && (e.key === " " || e.key === "ArrowUp" || e.key === "z" || e.key === "w"))) battre();
    },
  };
  return jeu;
};
