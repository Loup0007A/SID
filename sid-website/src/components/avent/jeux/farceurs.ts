import { assombrir, bandeau, boite, borne, Effets, etoile, lutin, note, pastille, pentatonique, teinte, texte, type CreerJeu, type Saisie } from "./moteur";

/**
 * Les Lutins farceurs (case 18) : 60 secondes dans l'atelier. Des lutins
 * sortent des paquets cadeaux ; touche-les avant qu'ils ne se cachent.
 * - Lutin : 10 points ; lutin doré (rare, rapide) : 50 ; lutin casqué :
 *   deux tapes, 25 points.
 * - Le Père Noël passe aussi la tête : ne le touche pas (−30, série perdue).
 * - Série : ×2 dès 5 lutins d'affilée, ×3 dès 15, ×4 dès 30. Un lutin qui
 *   s'échappe ou une tape dans le vide remet la série à zéro.
 * Les lutins sortent de plus en plus vite, et à plusieurs.
 */
const L = 360;
const H = 540;
const DUREE = 60;
const COLS = [68, 180, 292];
const ETAGERES = [196, 330, 464];
const BW = 92;
const BH = 64;

type Qui = "lutin" | "dore" | "casque" | "pere";
type Boite = {
  x: number;
  y: number;
  qui: Qui | null;
  etat: "vide" | "monte" | "la" | "descend" | "assomme";
  t: number;
  duree: number;
  coups: number;
  couleur: string;
  ruban: string;
};

export const farceurs: CreerJeu = ({ pal, rng }) => {
  const fx = new Effets(rng);
  const papiers = [pal.accent, "rgb(36, 150, 90)", "rgb(58, 120, 220)", pal.accent2, "rgb(150, 82, 214)"];
  const boites: Boite[] = [];
  for (const y of ETAGERES)
    for (const x of COLS) {
      const c = papiers[boites.length % papiers.length];
      boites.push({ x, y, qui: null, etat: "vide", t: 0, duree: 1, coups: 0, couleur: c, ruban: c === pal.accent2 ? pal.accent : pal.accent2 });
    }
  let temps = 0;
  let reste = DUREE;
  let score = 0;
  let serie = 0;
  let prochain = 0.8;
  let message = "Touche les lutins, pas le Père Noël !";
  let messageT = 2.6;
  let touches = 0;
  let echappes = 0;

  const mult = () => (serie >= 30 ? 4 : serie >= 15 ? 3 : serie >= 5 ? 2 : 1);
  const sortie = (b: Boite) => (b.etat === "monte" ? b.t / 0.13 : b.etat === "la" || b.etat === "assomme" ? 1 : b.etat === "descend" ? 1 - b.t / 0.13 : 0);

  function lancer() {
    const libres = boites.filter((b) => b.etat === "vide");
    if (!libres.length) return;
    const b = libres[Math.floor(rng() * libres.length)];
    const r = rng();
    const pPere = Math.min(0.2, 0.1 + temps * 0.0025);
    b.qui = r < pPere ? "pere" : r < pPere + 0.06 ? "dore" : temps > 12 && r < pPere + 0.06 + 0.14 ? "casque" : "lutin";
    b.etat = "monte";
    b.t = 0;
    b.coups = 0;
    const vis = Math.max(0.58, 1.2 - temps * 0.011);
    b.duree = b.qui === "dore" ? vis * 0.65 : b.qui === "casque" ? vis * 1.35 : vis;
  }

  function casser(texteSerie = true) {
    if (serie >= 5 && texteSerie) fx.flotte(L / 2, 120, "Série perdue", pal.creme, 16);
    serie = 0;
  }

  function taper(x: number, y: number) {
    if (jeu.fini) return;
    // Zone généreuse : la boîte et ce qui en dépasse
    const b = boites.find((k) => Math.abs(x - k.x) < BW / 2 + 6 && y > k.y - BH / 2 - 62 && y < k.y + BH / 2 + 4);
    if (!b || !b.qui || sortie(b) < 0.35 || b.etat === "assomme" || b.etat === "descend") {
      if (b) fx.gerbe(x, y, [pal.neige], 4, 60, { gravite: 200, forme: "rond", taille: 2, vie: 0.3 });
      casser();
      note(170, 0.15, 0.05);
      return;
    }
    const tx = b.x;
    const ty = b.y - BH / 2 - 30;
    if (b.qui === "pere") {
      score = Math.max(0, score - 30);
      casser(false);
      b.etat = "descend";
      b.t = 0;
      fx.flotte(tx, ty, "−30  Oh oh oh !", pal.accent, 18);
      fx.flash(pal.accent, 0.25);
      fx.secouer(6);
      note(110, 0.45, 0.14);
      return;
    }
    if (b.qui === "casque" && b.coups === 0) {
      b.coups = 1;
      b.t = Math.min(b.t, b.duree * 0.5);
      fx.gerbe(tx, ty - 14, ["rgb(190, 196, 210)", pal.neige], 6, 120, { forme: "carre", taille: 2.5 });
      note(pentatonique(3), 0.15, 0.08);
      return;
    }
    serie++;
    touches++;
    const base = b.qui === "dore" ? 50 : b.qui === "casque" ? 25 : 10;
    const gain = base * mult();
    score += gain;
    b.etat = "assomme";
    b.t = 0;
    fx.gerbe(tx, ty, b.qui === "dore" ? [pal.accent2, pal.neige] : [pal.accent2, pal.neige, b.couleur], 10, 150, { forme: "etoile", taille: 3, vie: 0.6 });
    fx.flotte(tx, ty - 10, `+${gain}`, pal.accent2, 15 + mult() * 2);
    note(pentatonique(4 + (serie % 9)), 0.3, 0.1);
    if (serie === 5 || serie === 15 || serie === 30) {
      fx.flotte(L / 2, 150, `Série ×${mult()} !`, pal.accent2, 24);
      note(pentatonique(12), 0.6, 0.08);
    }
  }

  function dessinerQui(g: CanvasRenderingContext2D, b: Boite, s: number) {
    const x = b.x;
    const y = b.y - BH / 2 + 30 - s * 58;
    const assomme = b.etat === "assomme";
    g.save();
    if (assomme) {
      g.translate(x, y + 14);
      g.scale(1.12, 0.82);
      g.translate(-x, -(y + 14));
    }
    if (b.qui === "pere") {
      // Père Noël : visage, barbe, bonnet
      const p = "rgb(255, 214, 186)";
      g.fillStyle = pal.neige;
      g.strokeStyle = pal.encre;
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(x - 24, y + 4);
      g.quadraticCurveTo(x - 26, y + 34, x, y + 42);
      g.quadraticCurveTo(x + 26, y + 34, x + 24, y + 4);
      g.closePath();
      g.fill();
      g.stroke();
      g.fillStyle = p;
      g.beginPath();
      g.arc(x, y + 2, 18, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      g.fillStyle = pal.encre;
      g.beginPath();
      g.arc(x - 6.5, y, 2.3, 0, Math.PI * 2);
      g.arc(x + 6.5, y, 2.3, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "rgb(240, 130, 130)";
      g.beginPath();
      g.arc(x, y + 6, 3.4, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = pal.neige;
      g.beginPath();
      g.ellipse(x - 7, y + 12, 8, 4, -0.2, 0, Math.PI * 2);
      g.ellipse(x + 7, y + 12, 8, 4, 0.2, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "rgb(210, 36, 48)";
      g.beginPath();
      g.moveTo(x - 21, y - 8);
      g.quadraticCurveTo(x - 4, y - 40, x + 22, y - 34);
      g.quadraticCurveTo(x + 14, y - 20, x + 21, y - 8);
      g.closePath();
      g.fill();
      g.stroke();
      boite(g, pal, x - 23, y - 13, 46, 9, pal.neige, { r: 4, ombre: 0, trait: 1.8 });
      g.fillStyle = pal.neige;
      g.beginPath();
      g.arc(x + 23, y - 33, 5, 0, Math.PI * 2);
      g.fill();
      g.stroke();
    } else {
      const bonnet = b.qui === "dore" ? pal.accent2 : b.couleur === pal.accent ? "rgb(36, 150, 90)" : pal.accent;
      lutin(g, pal, x, y + 6, 34, bonnet);
      // Air farceur : langue tirée
      g.fillStyle = "rgb(235, 90, 110)";
      g.beginPath();
      g.ellipse(x + 2, y + 17, 3.2, 4, 0, 0, Math.PI * 2);
      g.fill();
      if (b.qui === "dore") {
        g.globalAlpha = 0.6 + 0.4 * Math.sin(temps * 12);
        etoile(g, x - 22, y - 18, 6, 2.5, pal.accent2, null, temps * 3);
        etoile(g, x + 24, y - 4, 5, 2.2, pal.accent2, null, -temps * 3);
        g.globalAlpha = 1;
      }
      if (b.qui === "casque" && b.coups === 0) {
        // Casserole en guise de casque
        g.fillStyle = "rgb(178, 186, 200)";
        g.strokeStyle = pal.encre;
        g.lineWidth = 2;
        g.beginPath();
        g.ellipse(x, y - 8, 21, 14, 0, Math.PI, 0);
        g.closePath();
        g.fill();
        g.stroke();
        boite(g, pal, x + 16, y - 12, 24, 5, "rgb(140, 148, 160)", { r: 2, ombre: 0, trait: 1.5 });
      } else if (b.qui === "casque") {
        g.fillStyle = "rgb(178, 186, 200)";
        g.strokeStyle = pal.encre;
        g.lineWidth = 2;
        g.beginPath();
        g.ellipse(x + 8, y - 12, 18, 11, 0.5, Math.PI, 0);
        g.closePath();
        g.fill();
        g.stroke();
      }
    }
    g.restore();
    if (assomme) {
      for (let k = 0; k < 3; k++) {
        const a = temps * 6 + (k * Math.PI * 2) / 3;
        etoile(g, x + Math.cos(a) * 20, y - 14 + Math.sin(a) * 6, 5, 2.2, pal.accent2, pal.encre, a);
      }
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
      for (const b of boites) {
        if (b.etat === "vide") continue;
        b.t += dt;
        if (b.etat === "monte" && b.t >= 0.13) {
          b.etat = "la";
          b.t = 0;
        } else if (b.etat === "la" && b.t >= b.duree) {
          b.etat = "descend";
          b.t = 0;
          if (b.qui !== "pere" && !jeu.fini) {
            echappes++;
            casser();
            fx.flotte(b.x, b.y - BH / 2 - 20, "raté", teinte(pal.creme, 0.8), 13);
          }
        } else if (b.etat === "assomme" && b.t >= 0.32) {
          b.etat = "descend";
          b.t = 0;
        } else if (b.etat === "descend" && b.t >= 0.13) {
          b.etat = "vide";
          b.qui = null;
        }
      }
      if (jeu.fini) return;
      temps += dt;
      reste = DUREE - temps;
      if (reste <= 0) {
        reste = 0;
        jeu.fini = true;
        message = `Fin ! ${touches} lutins attrapés, ${echappes} échappés`;
        messageT = 99;
        jeu.score = score;
        return;
      }
      prochain -= dt;
      if (prochain <= 0) {
        lancer();
        const ensemble = temps > 20 && rng() < Math.min(0.45, (temps - 20) * 0.012);
        if (ensemble) lancer();
        prochain = Math.max(0.3, 0.95 - temps * 0.0105) * (0.7 + rng() * 0.6);
      }
      jeu.score = score;
    },
    dessiner(g: CanvasRenderingContext2D) {
      // Atelier : murs de planches, fenêtre enneigée, lampe
      const mur = g.createLinearGradient(0, 0, 0, H);
      mur.addColorStop(0, "rgb(96, 54, 32)");
      mur.addColorStop(1, "rgb(58, 32, 20)");
      g.fillStyle = mur;
      g.fillRect(0, 0, L, H);
      g.strokeStyle = "rgba(0,0,0,0.22)";
      g.lineWidth = 2;
      for (let x = 30; x < L; x += 44) {
        g.beginPath();
        g.moveTo(x, 0);
        g.lineTo(x, H);
        g.stroke();
      }
      const lampe = g.createRadialGradient(L / 2, 60, 10, L / 2, 120, 300);
      lampe.addColorStop(0, "rgba(255, 210, 140, 0.35)");
      lampe.addColorStop(1, "rgba(255, 210, 140, 0)");
      g.fillStyle = lampe;
      g.fillRect(0, 0, L, H);
      // Fenêtre
      boite(g, pal, 120, 48, 120, 76, assombrir(pal.fond, 0.2), { r: 6, ombre: 4 });
      g.fillStyle = "rgba(255,255,255,0.85)";
      for (let k = 0; k < 14; k++) {
        const fy = 52 + ((k * 37 + temps * 22) % 68);
        const fx2 = 124 + ((k * 53) % 112) + Math.sin(temps + k) * 3;
        g.beginPath();
        g.arc(fx2, fy, 1.6, 0, Math.PI * 2);
        g.fill();
      }
      g.fillStyle = "rgb(110, 66, 38)";
      g.fillRect(178, 48, 4, 76);
      g.fillRect(120, 84, 120, 4);
      g.strokeStyle = pal.encre;
      g.lineWidth = 3;
      g.strokeRect(120, 48, 120, 76);
      g.save();
      fx.decaler(g);
      // Étagères (avant les paquets : un lutin qui sort passe devant la planche du dessus)
      for (const y of ETAGERES) {
        boite(g, pal, 4, y + BH / 2, L - 8, 12, "rgb(150, 96, 54)", { r: 3, ombre: 4 });
        g.fillStyle = "rgba(255,255,255,0.15)";
        g.fillRect(8, y + BH / 2 + 2, L - 16, 2);
      }
      for (const b of boites) {
        const s = sortie(b);
        // Intérieur du paquet
        g.fillStyle = assombrir(b.couleur, 0.55);
        g.beginPath();
        g.ellipse(b.x, b.y - BH / 2, BW / 2 - 4, 7, 0, 0, Math.PI * 2);
        g.fill();
        // Le personnage, coupé au bord du paquet
        if (b.qui && s > 0) {
          g.save();
          g.beginPath();
          g.rect(b.x - BW, b.y - BH / 2 - 120, BW * 2, 120);
          g.clip();
          dessinerQui(g, b, s);
          g.restore();
        }
        // Le paquet devant
        boite(g, pal, b.x - BW / 2, b.y - BH / 2, BW, BH, b.couleur, { r: 4, ombre: 4 });
        const dg = g.createLinearGradient(0, b.y - BH / 2, 0, b.y + BH / 2);
        dg.addColorStop(0, "rgba(255,255,255,0.18)");
        dg.addColorStop(1, "rgba(0,0,0,0.12)");
        g.fillStyle = dg;
        g.fillRect(b.x - BW / 2, b.y - BH / 2, BW, BH);
        g.fillStyle = b.ruban;
        g.fillRect(b.x - 6, b.y - BH / 2, 12, BH);
        g.lineWidth = 3;
        g.strokeStyle = pal.encre;
        g.beginPath();
        g.roundRect(b.x - BW / 2, b.y - BH / 2, BW, BH, 4);
        g.stroke();
        // Couvercle qui se soulève
        g.save();
        g.translate(b.x - BW / 2 - 4, b.y - BH / 2);
        g.rotate(-s * 0.95);
        boite(g, pal, 0, -12, BW + 8, 13, b.couleur, { r: 3, ombre: 0, trait: 3 });
        g.fillStyle = b.ruban;
        g.fillRect((BW + 8) / 2 - 6, -12, 12, 13);
        g.restore();
      }
      fx.dessiner(g, pal);
      g.restore();
      bandeau(g, pal, L, `${score} pts${mult() > 1 ? ` · ×${mult()}` : ""}`, `${Math.ceil(reste)} s`);
      // Barre de temps
      boite(g, pal, 10, 40, L - 20, 7, "rgba(0,0,0,0.35)", { r: 3, ombre: 0, trait: 0 });
      boite(g, pal, 10, 40, (L - 20) * borne(reste / DUREE, 0, 1), 7, reste < 10 ? pal.accent : pal.accent2, { r: 3, ombre: 0, trait: 0 });
      if (serie >= 3 && !jeu.fini) texte(g, pal, `série ${serie}`, L - 16, 60, { taille: 12, align: "right", couleur: pal.creme, contour: true });
      if (messageT > 0) pastille(g, pal, message, L / 2, 86, 14);
      fx.voile(g, L, H);
    },
    saisie(e: Saisie) {
      if (e.type === "down") taper(e.x, e.y);
      else if (e.type === "keydown" && /^[1-9]$/.test(e.key)) {
        // Pavé numérique : 7 8 9 en haut, 1 2 3 en bas
        const k = Number(e.key) - 1;
        const col = k % 3;
        const rang = 2 - Math.floor(k / 3);
        const b = boites[rang * 3 + col];
        taper(b.x, b.y - BH / 2 - 20);
      }
    },
  };
  return jeu;
};
