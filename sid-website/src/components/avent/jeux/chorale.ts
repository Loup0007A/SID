import { assombrir, bandeau, bille, boite, ciel, eclaircir, Effets, flocons, note, pentatonique, teinte, texte, type CreerJeu, type Saisie } from "./moteur";

/**
 * La Chorale des lutins : des notes descendent sur 4 couloirs. Toucher le
 * couloir (ou D F J K, 1 2 3 4) quand la note passe sur la ligne dorée.
 * Parfait : 20 points, Bien : 10, multipliés par la série (×2 dès 10, ×3 dès
 * 25, ×4 dès 50). Une note manquée coûte une vie (3 vies) ; une touche dans
 * le vide casse la série. Les notes descendent de plus en plus vite et
 * arrivent par deux à partir de 30 secondes. Le concert dure 2 minutes :
 * chaque vie restante à la fin rapporte 300 points.
 */
const L = 360;
const H = 540;
const LIGNE = 440;
const COULOIRS = 4;
const CL = 70;
const GX = (L - COULOIRS * CL) / 2;
const PARFAIT = 16;
const BIEN = 36;
const DUREE = 120;
const TOUCHES: Record<string, number> = { d: 0, f: 1, j: 2, k: 3, "1": 0, "2": 1, "3": 2, "4": 3, ArrowLeft: 0, ArrowDown: 1, ArrowUp: 2, ArrowRight: 3 };

type Note = { c: number; y: number; jouee: boolean };

export const chorale: CreerJeu = ({ pal, rng }) => {
  const fx = new Effets(rng);
  const etoiles = flocons(30, L, 260, rng);
  const couleurs = [pal.accent, pal.sapin, "rgb(70, 150, 220)", pal.accent2];
  const notes: Note[] = [];
  const eclat = [0, 0, 0, 0];
  const lutins = [0, 0, 0, 0];
  let temps = 0;
  let prochaine = 1.2;
  let dernier = -1;
  let score = 0;
  let serie = 0;
  let meilleure = 0;
  let vies = 3;
  let jugement = "";
  let jugementT = 0;
  let jugementC = pal.accent2;
  let melodie = 0;

  const vitesse = () => Math.min(560, 250 + temps * 3.4);
  const ecart = () => Math.max(0.3, 0.75 - temps * 0.006);
  const mult = () => (serie >= 50 ? 4 : serie >= 25 ? 3 : serie >= 10 ? 2 : 1);

  function ajouter() {
    let c = Math.floor(rng() * COULOIRS);
    if (c === dernier && rng() < 0.6) c = (c + 1 + Math.floor(rng() * 3)) % COULOIRS;
    dernier = c;
    notes.push({ c, y: -30, jouee: false });
    if (temps > 30 && rng() < Math.min(0.35, (temps - 30) * 0.008)) {
      const c2 = (c + 1 + Math.floor(rng() * 3)) % COULOIRS;
      notes.push({ c: c2, y: -30, jouee: false });
    }
  }

  function afficher(t: string, c: string) {
    jugement = t;
    jugementT = 0.5;
    jugementC = c;
  }

  function perdre() {
    vies--;
    serie = 0;
    fx.secouer(6);
    fx.flash(pal.accent, 0.2);
    note(120, 0.35, 0.12);
    afficher("Raté", pal.accent);
    if (vies <= 0) jeu.fini = true;
  }

  function toucher(c: number) {
    if (jeu.fini || c < 0 || c >= COULOIRS) return;
    eclat[c] = 0.18;
    let cible: Note | null = null;
    for (const n of notes) if (!n.jouee && n.c === c && Math.abs(n.y - LIGNE) < BIEN && (!cible || Math.abs(n.y - LIGNE) < Math.abs(cible.y - LIGNE))) cible = n;
    if (!cible) {
      if (serie > 0) afficher("Trop tôt", pal.creme2);
      serie = 0;
      return;
    }
    cible.jouee = true;
    const d = Math.abs(cible.y - LIGNE);
    serie++;
    meilleure = Math.max(meilleure, serie);
    const parfait = d < PARFAIT;
    const gain = (parfait ? 20 : 10) * mult();
    score += gain;
    lutins[c] = 0.35;
    note(pentatonique(5 + c * 2 + (melodie++ % 3)), 0.5, 0.12);
    afficher(parfait ? "Parfait !" : "Bien", parfait ? pal.accent2 : pal.neige);
    const x = GX + c * CL + CL / 2;
    fx.gerbe(x, LIGNE, [couleurs[c], pal.neige, pal.accent2], parfait ? 12 : 6, 160, { forme: parfait ? "etoile" : "rond", gravite: 250, taille: 3, vie: 0.5 });
    fx.flotte(x, LIGNE - 34, `+${gain}`, pal.accent2, 14 + mult() * 2);
    if (serie === 10 || serie === 25 || serie === 50) {
      fx.flotte(L / 2, 200, `Série ×${mult()} !`, pal.accent2, 26);
      fx.flash(pal.accent2, 0.18);
    }
  }

  const jeu = {
    largeur: L,
    hauteur: H,
    score: 0,
    fini: false,
    maj(dt: number) {
      fx.maj(dt);
      for (let k = 0; k < COULOIRS; k++) {
        eclat[k] = Math.max(0, eclat[k] - dt);
        lutins[k] = Math.max(0, lutins[k] - dt);
      }
      jugementT -= dt;
      if (jeu.fini) return;
      temps += dt;
      prochaine -= dt;
      if (temps >= DUREE) {
        // Plus de nouvelles notes : on laisse finir celles déjà lancées.
        if (notes.length === 0) {
          const bonus = vies * 300;
          score += bonus;
          fx.flotte(L / 2, 260, `Rappel ! +${bonus}`, pal.accent2, 28);
          for (let k = 0; k < 4; k++) note(pentatonique(6 + k * 2), 0.9, 0.1);
          jeu.score = score;
          jeu.fini = true;
          return;
        }
      } else if (prochaine <= 0) {
        ajouter();
        prochaine = ecart() * (rng() < 0.25 ? 0.5 : 1);
      }
      const v = vitesse();
      for (const n of notes) n.y += v * dt;
      for (const n of [...notes]) {
        if (n.jouee) notes.splice(notes.indexOf(n), 1);
        else if (n.y > LIGNE + BIEN) {
          notes.splice(notes.indexOf(n), 1);
          perdre();
          if (jeu.fini) break;
        }
      }
      jeu.score = score;
    },
    dessiner(g: CanvasRenderingContext2D) {
      ciel(g, pal, L, H, etoiles, temps);
      g.save();
      fx.decaler(g);
      // Couloirs (portée)
      boite(g, pal, GX - 6, 48, COULOIRS * CL + 12, H - 60, teinte(pal.encre, 0.35), { r: 14, ombre: 0, trait: 2.5 });
      for (let c = 0; c < COULOIRS; c++) {
        const x = GX + c * CL;
        g.fillStyle = teinte(couleurs[c], 0.08 + eclat[c] * 1.6);
        g.fillRect(x + 2, 52, CL - 4, H - 68);
        if (c > 0) {
          g.strokeStyle = teinte(pal.neige, 0.25);
          g.lineWidth = 1.5;
          g.beginPath();
          g.moveTo(x, 54);
          g.lineTo(x, H - 18);
          g.stroke();
        }
      }
      // Ligne dorée
      g.fillStyle = teinte(pal.accent2, 0.25);
      g.fillRect(GX, LIGNE - PARFAIT, COULOIRS * CL, PARFAIT * 2);
      g.strokeStyle = pal.accent2;
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(GX, LIGNE);
      g.lineTo(GX + COULOIRS * CL, LIGNE);
      g.stroke();
      // Notes : clochettes colorées avec une traîne
      g.save();
      g.beginPath();
      g.rect(GX - 6, 50, COULOIRS * CL + 12, H - 64);
      g.clip();
      for (const n of notes) {
        const x = GX + n.c * CL + CL / 2;
        g.fillStyle = teinte(couleurs[n.c], 0.25);
        g.beginPath();
        g.roundRect(x - 6, n.y - 46, 12, 46, 6);
        g.fill();
        boite(g, pal, x - CL / 2 + 8, n.y - 14, CL - 16, 28, couleurs[n.c], { r: 10, ombre: 3, trait: 2.5 });
        g.fillStyle = "rgba(255,255,255,0.45)";
        g.fillRect(x - CL / 2 + 14, n.y - 9, CL - 28, 4);
        g.fillStyle = pal.encre;
        g.beginPath();
        g.ellipse(x - 4, n.y + 3, 6, 4.5, -0.4, 0, Math.PI * 2);
        g.fill();
        g.fillRect(x + 1, n.y - 10, 2.5, 14);
      }
      g.restore();
      // Lutins choristes sous la ligne
      for (let c = 0; c < COULOIRS; c++) {
        const x = GX + c * CL + CL / 2;
        const saut = lutins[c] > 0 ? Math.sin((lutins[c] / 0.35) * Math.PI) * 10 : 0;
        const y = H - 46 - saut;
        boite(g, pal, x - 14, y, 28, 26, couleurs[c], { r: 8, ombre: 2, trait: 2 });
        g.fillStyle = "rgb(240, 205, 175)";
        g.strokeStyle = pal.encre;
        g.lineWidth = 2;
        g.beginPath();
        g.arc(x, y - 6, 10, 0, Math.PI * 2);
        g.fill();
        g.stroke();
        g.fillStyle = assombrir(couleurs[c], 0.2);
        g.beginPath();
        g.moveTo(x - 11, y - 11);
        g.lineTo(x + 9, y - 30 + saut * 0.3);
        g.lineTo(x + 11, y - 11);
        g.closePath();
        g.fill();
        g.stroke();
        bille(g, pal, x + 9, y - 30 + saut * 0.3, 3.5, pal.neige, 0);
        g.fillStyle = pal.encre;
        if (lutins[c] > 0) {
          g.beginPath();
          g.ellipse(x, y - 3, 3, 4, 0, 0, Math.PI * 2);
          g.fill();
        } else g.fillRect(x - 3, y - 3, 6, 1.5);
        g.fillRect(x - 5, y - 9, 2, 2);
        g.fillRect(x + 3, y - 9, 2, 2);
        texte(g, pal, "DFJK"[c], x, y + 15, { taille: 12, couleur: pal.encre });
      }
      fx.dessiner(g, pal);
      g.restore();
      bandeau(g, pal, L, `${score} pts${serie >= 5 ? ` · série ${serie}` : ""}${mult() > 1 ? ` ×${mult()}` : ""}`, `${Math.max(0, Math.ceil(DUREE - temps))} s`);
      for (let k = 0; k < Math.max(vies, 0); k++) bille(g, pal, L - 76 - k * 16, 21, 6, pal.accent, 1);
      if (jugementT > 0) {
        const a = Math.min(1, jugementT * 4);
        texte(g, pal, jugement, L / 2, LIGNE - 90 - (0.5 - jugementT) * 30, { taille: 26, couleur: teinte(jugementC, a), contour: true });
      }
      if (temps < 2.5 && !jeu.fini) texte(g, pal, "Touche les notes sur la ligne dorée", L / 2, 140, { taille: 15, couleur: eclaircir(pal.accent2, 0.3), contour: true });
      if (jeu.fini) texte(g, pal, `Meilleure série : ${meilleure}`, L / 2, 220, { taille: 20, couleur: pal.creme, contour: true });
      fx.voile(g, L, H);
    },
    saisie(e: Saisie) {
      if (e.type === "down") toucher(Math.floor((e.x - GX) / CL));
      else if (e.type === "keydown") {
        const c = TOUCHES[e.key] ?? TOUCHES[e.key.toLowerCase()];
        if (c !== undefined) toucher(c);
      }
    },
  };
  return jeu;
};
