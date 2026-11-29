import { bandeau, bille, boite, cadeau, ciel, collines, Effets, etoile, flocons, note, pentatonique, sapin, teinte, texte, type CreerJeu, type Saisie } from "./moteur";

/**
 * La Hotte du Père Noël : déplace la hotte (doigt, souris ou ← →) pour
 * attraper ce qui tombe du ciel.
 * - Cadeau : 10 points ; étoile dorée : 30 ; les points sont multipliés par
 *   la série (×2 dès 10 prises d'affilée, ×3 dès 25).
 * - Charbon : une vie en moins et la série repart de zéro (3 vies).
 * - Un cadeau qui tombe dans la neige casse la série.
 * Tout tombe de plus en plus vite et de plus en plus souvent.
 */
const L = 360;
const H = 540;
const SOL = H - 40;
const HY = SOL - 22; // haut de la hotte

type Chute = { x: number; y: number; v: number; type: "cadeau" | "etoile" | "charbon"; rot: number; vr: number; couleur: string; ruban: string };

export const hotte: CreerJeu = ({ pal, rng }) => {
  const fx = new Effets(rng);
  const etoiles = flocons(36, L, 300, rng);
  const couleurs = [pal.accent, pal.sapin, pal.accent2, pal.creme2, "rgb(150, 90, 200)"];
  let x = L / 2;
  let cible = L / 2;
  let gauche = false;
  let droite = false;
  let chutes: Chute[] = [];
  let prochain = 0.8;
  let temps = 0;
  let score = 0;
  let serie = 0;
  let vies = 3;
  let tremble = 0;
  let message = "Attrape les cadeaux, pas le charbon";
  let messageT = 2.4;

  const mult = () => (serie >= 25 ? 3 : serie >= 10 ? 2 : 1);

  function apparaitre() {
    const r = rng();
    const charbon = Math.min(0.35, 0.12 + temps * 0.003);
    const type: Chute["type"] = r < charbon ? "charbon" : r < charbon + 0.1 ? "etoile" : "cadeau";
    const c = couleurs[Math.floor(rng() * couleurs.length)];
    chutes.push({
      x: 26 + rng() * (L - 52),
      y: -20,
      v: 120 + temps * 3.2 + rng() * 60,
      type,
      rot: rng() * 6,
      vr: (rng() - 0.5) * 3,
      couleur: c,
      ruban: c === pal.accent2 ? pal.accent : pal.accent2,
    });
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
      tremble = Math.max(0, tremble - dt);
      if (jeu.fini) return;
      if (gauche) cible -= 380 * dt;
      if (droite) cible += 380 * dt;
      cible = Math.max(34, Math.min(L - 34, cible));
      x += (cible - x) * Math.min(1, dt * 16);
      prochain -= dt;
      if (prochain <= 0) {
        apparaitre();
        prochain = Math.max(0.28, 0.9 - temps * 0.009) * (0.7 + rng() * 0.6);
      }
      for (const c of chutes) {
        c.y += c.v * dt;
        c.rot += c.vr * dt;
      }
      for (const c of [...chutes]) {
        const dedans = Math.abs(c.x - x) < 34 && c.y > HY - 8 && c.y < HY + 16;
        if (dedans) {
          chutes.splice(chutes.indexOf(c), 1);
          if (c.type === "charbon") {
            vies--;
            serie = 0;
            tremble = 0.4;
            fx.gerbe(x, HY, ["rgb(60,60,70)", "rgb(30,30,40)"], 16, 180, { gravite: 400 });
            fx.secouer(9);
            fx.flash(pal.encre, 0.25);
            note(110, 0.5, 0.18);
            if (vies <= 0) {
              jeu.fini = true;
              message = "Hotte pleine de charbon !";
              messageT = 99;
            }
          } else {
            serie++;
            const base = c.type === "etoile" ? 30 : 10;
            const gain = base * mult();
            score += gain;
            note(pentatonique(4 + (serie % 10)), 0.35, 0.08);
            fx.gerbe(c.x, HY, c.type === "etoile" ? [pal.accent2, pal.neige] : [c.couleur, pal.neige], 8, 120, {
              forme: c.type === "etoile" ? "etoile" : "carre",
              gravite: 200,
              taille: 3,
            });
            fx.flotte(c.x, HY - 20, `+${gain}`, pal.accent2, 14 + mult() * 2);
            if (serie === 10 || serie === 25) {
              fx.flotte(L / 2, 160, `Série ×${mult()} !`, pal.accent2, 26);
              fx.flash(pal.accent2, 0.2);
            }
          }
        } else if (c.y > SOL + 10) {
          chutes.splice(chutes.indexOf(c), 1);
          if (c.type !== "charbon") {
            serie = 0;
            fx.gerbe(c.x, SOL, [pal.neige], 6, 80, { gravite: 200, forme: "rond", taille: 2.5, vie: 0.4 });
          }
        }
      }
      jeu.score = score;
    },
    dessiner(g: CanvasRenderingContext2D) {
      ciel(g, pal, L, H, etoiles, temps);
      sapin(g, pal, 40, SOL - 4, 90);
      sapin(g, pal, 320, SOL - 2, 70);
      collines(g, pal, L, SOL - 14, H);
      g.save();
      fx.decaler(g);
      for (const c of chutes) {
        g.save();
        g.translate(c.x, c.y);
        g.rotate(c.rot);
        if (c.type === "cadeau") cadeau(g, pal, -11, -11, 22, 22, c.couleur, c.ruban, 2, true);
        else if (c.type === "etoile") {
          g.fillStyle = teinte(pal.accent2, 0.3);
          g.beginPath();
          g.arc(0, 0, 16, 0, Math.PI * 2);
          g.fill();
          etoile(g, 0, 0, 13, 6, pal.accent2, pal.encre, 0);
        } else {
          g.fillStyle = "rgb(40, 40, 50)";
          g.strokeStyle = pal.encre;
          g.lineWidth = 2;
          g.beginPath();
          g.moveTo(-11, -4);
          g.lineTo(-4, -11);
          g.lineTo(8, -8);
          g.lineTo(12, 3);
          g.lineTo(4, 11);
          g.lineTo(-9, 8);
          g.closePath();
          g.fill();
          g.stroke();
          g.fillStyle = "rgba(255,255,255,0.25)";
          g.fillRect(-4, -6, 5, 3);
        }
        g.restore();
      }
      // Hotte
      const hx = x + (tremble > 0 ? Math.sin(tremble * 60) * 4 : 0);
      g.fillStyle = teinte(pal.encre, 0.25);
      g.beginPath();
      g.ellipse(hx, SOL + 6, 40, 6, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "rgb(150, 95, 60)";
      g.strokeStyle = pal.encre;
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(hx - 36, HY);
      g.quadraticCurveTo(hx - 40, SOL + 4, hx - 18, SOL + 4);
      g.lineTo(hx + 18, SOL + 4);
      g.quadraticCurveTo(hx + 40, SOL + 4, hx + 36, HY);
      g.closePath();
      g.fill();
      g.stroke();
      boite(g, pal, hx - 40, HY - 6, 80, 12, "rgb(120, 70, 40)", { r: 6, ombre: 0, trait: 2.5 });
      g.strokeStyle = teinte(pal.encre, 0.3);
      g.lineWidth = 1.5;
      for (const k of [-16, 0, 16]) {
        g.beginPath();
        g.moveTo(hx + k, HY + 8);
        g.lineTo(hx + k * 1.1, SOL);
        g.stroke();
      }
      // Ce qui dépasse de la hotte, selon la série
      for (let k = 0; k < Math.min(4, Math.floor(serie / 4)); k++) cadeau(g, pal, hx - 26 + k * 14, HY - 18 - (k % 2) * 4, 13, 13, couleurs[k % couleurs.length], pal.accent2, 0);
      fx.dessiner(g, pal);
      g.restore();
      bandeau(g, pal, L, `${score} pts${mult() > 1 ? ` · ×${mult()}` : ""}`, "");
      for (let k = 0; k < Math.max(vies, 0); k++) bille(g, pal, L - 26 - k * 18, 21, 6, pal.accent, 1);
      if (messageT > 0) {
        g.font = `800 15px "Archivo", system-ui, sans-serif`;
        const w = (g.measureText?.(message)?.width ?? 200) + 30;
        boite(g, pal, L / 2 - w / 2, 200, w, 34, pal.encre, { r: 17, ombre: 3, trait: 0 });
        texte(g, pal, message, L / 2, 217, { taille: 15, couleur: pal.creme });
      }
      fx.voile(g, L, H);
    },
    saisie(e: Saisie) {
      if (e.type === "down" || e.type === "move") cible = e.x;
      else if (e.type === "keydown" || e.type === "keyup") {
        const on = e.type === "keydown";
        if (e.key === "ArrowLeft" || e.key === "q" || e.key === "a") gauche = on;
        if (e.key === "ArrowRight" || e.key === "d") droite = on;
      }
    },
  };
  return jeu;
};
