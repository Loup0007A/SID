import { assombrir, bandeau, bille, boite, ciel, eclaircir, Effets, etoile, flocons, note, pentatonique, rond, teinte, texte, type CreerJeu, type Saisie } from "./moteur";

/**
 * La Couronne de l'avent : la couronne tourne ; toucher (ou espace) lance
 * une boule de Noël qui s'y accroche. Une boule qui touche une autre boule
 * déjà accrochée fait tomber la couronne : fin de partie. Toutes les boules
 * du niveau posées : niveau suivant, la couronne tourne plus vite et change
 * de sens. 10 points par boule, 25 par sucre d'orge décroché au passage,
 * 50 × niveau pour un niveau terminé.
 */
const L = 360;
const H = 540;
const CX = L / 2;
const CY = 210;
const R = 72; // rayon de la couronne
const TIGE = 34; // longueur d'une boule accrochée (tige + boule)
const ECART = 0.2; // angle minimal entre deux boules (radians)
const VITESSE_TIR = 1500;

type Accroche = { a: number; couleur: string; depart: boolean };
type Sucre = { a: number; pris: boolean };

export const couronne: CreerJeu = ({ pal, rng }) => {
  const fx = new Effets(rng);
  const etoiles = flocons(40, L, H, rng);
  const couleurs = [pal.accent, pal.accent2, pal.sapin, "rgb(70, 150, 220)", "rgb(150, 90, 200)"];
  let niveau = 0;
  let angle = 0;
  let vitesse = 1.4;
  let accroches: Accroche[] = [];
  let sucres: Sucre[] = [];
  let restantes = 0;
  let tir: { y: number; couleur: string } | null = null;
  let score = 0;
  let temps = 0;
  let tempsNiveau = 0;
  let chute = 0;
  let message = "";
  let messageT = 0;
  let prochaine = pal.accent;

  const libre = (a: number, ecart = ECART) => accroches.every((k) => Math.abs(Math.atan2(Math.sin(a - k.a), Math.cos(a - k.a))) > ecart);

  function niveauSuivant() {
    niveau++;
    tempsNiveau = 0;
    accroches = [];
    sucres = [];
    restantes = Math.min(14, 5 + niveau);
    // Boules déjà posées au départ, de plus en plus nombreuses
    const fixes = Math.min(7, Math.floor((niveau - 1) * 0.8));
    for (let i = 0; i < fixes; i++) {
      for (let essai = 0; essai < 20; essai++) {
        const a = rng() * Math.PI * 2;
        if (libre(a, ECART * 2)) {
          accroches.push({ a, couleur: assombrir(pal.creme2, 0.15), depart: true });
          break;
        }
      }
    }
    for (let i = 0; i < 2 + (niveau % 3); i++) {
      const a = rng() * Math.PI * 2;
      if (libre(a, ECART * 1.5)) sucres.push({ a, pris: false });
    }
    vitesse = (1.3 + niveau * 0.18) * (rng() < 0.5 ? 1 : -1);
    message = `Niveau ${niveau}`;
    messageT = 1.1;
    prochaine = couleurs[Math.floor(rng() * couleurs.length)];
  }
  niveauSuivant();

  function lancer() {
    if (jeu.fini || tir || chute > 0) return;
    tir = { y: H - 70, couleur: prochaine };
    prochaine = couleurs[Math.floor(rng() * couleurs.length)];
  }

  // Vitesse de rotation : à partir du niveau 3, elle varie et s'inverse.
  function rotation(dt: number) {
    let v = vitesse;
    if (niveau >= 3) v *= 1 + 0.6 * Math.sin(tempsNiveau * (0.9 + niveau * 0.08));
    if (niveau >= 5 && Math.sin(tempsNiveau * 0.7) < -0.85) v *= -1;
    angle += v * dt;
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
      if (chute > 0) {
        chute += dt;
        return;
      }
      if (jeu.fini) return;
      tempsNiveau += dt;
      rotation(dt);
      if (tir) {
        tir.y -= VITESSE_TIR * dt;
        if (tir.y <= CY + R + TIGE) {
          // Angle de la boule par rapport à la couronne (elle arrive par le bas)
          const a = Math.PI / 2 - angle;
          const couleur = tir.couleur;
          tir = null;
          if (!libre(a)) {
            chute = 0.001;
            jeu.fini = true;
            message = "La couronne tombe !";
            messageT = 99;
            fx.gerbe(CX, CY + R + TIGE, [pal.accent, pal.accent2, pal.neige], 30, 260);
            fx.secouer(14);
            fx.flash(pal.accent, 0.35);
            note(150, 0.6, 0.18);
            return;
          }
          accroches.push({ a, couleur, depart: false });
          score += 10;
          restantes--;
          note(pentatonique(5 + (accroches.length % 10)), 0.5, 0.12);
          fx.gerbe(CX, CY + R + 6, [pal.sapin, pal.neige], 8, 120, { gravite: 200, taille: 2.5, vie: 0.4 });
          for (const s of sucres) {
            if (!s.pris && Math.abs(Math.atan2(Math.sin(a - s.a), Math.cos(a - s.a))) < 0.22) {
              s.pris = true;
              score += 25;
              fx.flotte(CX, CY + R + 50, "+25", pal.accent2, 18);
              fx.gerbe(CX, CY + R + 20, [pal.accent, pal.neige], 12, 150, { forme: "etoile", taille: 3 });
            }
          }
          if (restantes <= 0) {
            const bonus = 50 * niveau;
            score += bonus;
            fx.flotte(CX, CY, `+${bonus}`, pal.accent2, 26);
            fx.gerbe(CX, CY, [pal.accent, pal.accent2, pal.neige, pal.sapin], 40, 300);
            fx.flash(pal.accent2, 0.3);
            for (let k = 0; k < 3; k++) note(pentatonique(8 + k * 2), 0.7, 0.1);
            niveauSuivant();
          }
        }
      }
      jeu.score = score;
    },
    dessiner(g: CanvasRenderingContext2D) {
      ciel(g, pal, L, H, etoiles, temps);
      g.save();
      fx.decaler(g);
      const tombe = chute > 0 ? Math.min(1, chute * 1.2) : 0;
      g.save();
      g.translate(CX, CY + tombe * tombe * 420);
      // Ruban d'accroche (ne tourne pas)
      if (tombe === 0) {
        g.strokeStyle = pal.encre;
        g.lineWidth = 9;
        g.beginPath();
        g.moveTo(0, -R + 4);
        g.lineTo(0, -CY - 10);
        g.stroke();
        g.strokeStyle = pal.accent;
        g.lineWidth = 5;
        g.stroke();
      }
      g.rotate(angle + tombe * 2);
      // Boules accrochées
      for (const k of accroches) {
        const x = Math.cos(k.a) * (R + 4);
        const y = Math.sin(k.a) * (R + 4);
        const x2 = Math.cos(k.a) * (R + TIGE - 10);
        const y2 = Math.sin(k.a) * (R + TIGE - 10);
        g.strokeStyle = assombrir(pal.accent2, 0.3);
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x2, y2);
        g.stroke();
        bille(g, pal, Math.cos(k.a) * (R + TIGE), Math.sin(k.a) * (R + TIGE), 10, k.couleur, 1);
        if (k.depart) {
          g.fillStyle = teinte(pal.encre, 0.5);
          g.beginPath();
          g.arc(Math.cos(k.a) * (R + TIGE), Math.sin(k.a) * (R + TIGE), 3, 0, Math.PI * 2);
          g.fill();
        }
      }
      // Couronne : anneau de branches
      g.lineWidth = 26;
      g.strokeStyle = pal.encre;
      g.beginPath();
      g.arc(3, 3, R - 6, 0, Math.PI * 2);
      g.stroke();
      g.strokeStyle = assombrir(pal.sapin, 0.1);
      g.beginPath();
      g.arc(0, 0, R - 6, 0, Math.PI * 2);
      g.stroke();
      for (let k = 0; k < 36; k++) {
        const a = (k / 36) * Math.PI * 2;
        const r1 = R - 6 + (k % 2 ? 9 : -9);
        g.fillStyle = k % 3 ? eclaircir(pal.sapin, 0.15) : assombrir(pal.sapin, 0.2);
        g.beginPath();
        g.ellipse(Math.cos(a) * r1, Math.sin(a) * r1, 9, 4, a + 0.6, 0, Math.PI * 2);
        g.fill();
      }
      g.lineWidth = 2.5;
      g.strokeStyle = pal.encre;
      g.beginPath();
      g.arc(0, 0, R + 7, 0, Math.PI * 2);
      g.stroke();
      g.beginPath();
      g.arc(0, 0, R - 19, 0, Math.PI * 2);
      g.stroke();
      // Baies
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2 + 0.2;
        rond(g, pal, Math.cos(a) * (R - 6), Math.sin(a) * (R - 6), 4, pal.accent, { ombre: 0, trait: 1.5 });
      }
      // Sucres d'orge à décrocher
      for (const s of sucres) {
        if (s.pris) continue;
        g.save();
        g.translate(Math.cos(s.a) * (R + 14), Math.sin(s.a) * (R + 14));
        g.rotate(s.a + Math.PI / 2);
        g.lineCap = "round";
        g.strokeStyle = pal.encre;
        g.lineWidth = 7;
        g.beginPath();
        g.moveTo(0, 12);
        g.lineTo(0, -6);
        g.arc(5, -6, 5, Math.PI, 0);
        g.stroke();
        g.strokeStyle = pal.neige;
        g.lineWidth = 4.5;
        g.stroke();
        g.strokeStyle = pal.accent;
        g.lineWidth = 4.5;
        g.setLineDash([3, 3]);
        g.stroke();
        g.setLineDash([]);
        g.lineCap = "butt";
        g.restore();
      }
      g.restore();
      // Bougie centrale
      boite(g, pal, CX - 8, CY - 20 + tombe * tombe * 420, 16, 30, pal.neige, { r: 3, ombre: 2, trait: 2 });
      g.fillStyle = teinte(pal.accent2, 0.35);
      g.beginPath();
      g.arc(CX, CY - 30 + tombe * tombe * 420, 12 + Math.sin(temps * 9) * 2, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = pal.accent2;
      g.beginPath();
      g.ellipse(CX, CY - 28 + tombe * tombe * 420, 4, 8, 0, 0, Math.PI * 2);
      g.fill();
      // Boule en vol
      if (tir) bille(g, pal, CX, tir.y, 10, tir.couleur, 2);
      // Lanceur et prochaine boule
      boite(g, pal, CX - 30, H - 56, 60, 22, pal.creme, { r: 11, ombre: 3 });
      if (!tir && !jeu.fini) bille(g, pal, CX, H - 70, 10, prochaine, 2);
      // Boules restantes du niveau
      for (let k = 0; k < restantes; k++) bille(g, pal, 22, H - 40 - k * 22, 7, teinte(pal.neige, 0.85), 1);
      fx.dessiner(g, pal);
      g.restore();
      bandeau(g, pal, L, `${score} pts · niv. ${niveau}`, `${restantes} boule${restantes > 1 ? "s" : ""}`);
      if (messageT > 0) texte(g, pal, message, L / 2, CY + R + 90, { taille: 24, couleur: pal.accent2, contour: true });
      fx.voile(g, L, H);
    },
    saisie(e: Saisie) {
      if (e.type === "down" || (e.type === "keydown" && (e.key === " " || e.key === "ArrowUp" || e.key === "Enter"))) lancer();
    },
  };
  return jeu;
};
