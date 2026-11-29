import { assombrir, bandeau, boite, ciel, eclaircir, Effets, etoile, flocons, rond, teinte, texte, type CreerJeu, type Saisie } from "./moteur";

/**
 * Le Carillon : des carrés lumineux jouent une mélodie, il faut la rejouer
 * dans l'ordre. À chaque manche, la mélodie est entièrement nouvelle, plus
 * longue (3 notes à la 1re manche, +1 par manche) et plus rapide, et un
 * carré de plus s'ajoute (4 au départ, 20 au plus). 25 points par note
 * d'une mélodie réussie. Une seule fausse note permise : la manche
 * recommence alors avec une autre mélodie.
 */
const L = 360;
const H = 540;
const MAX_CARRES = 20;
// Gamme pentatonique sur trois octaves : 20 notes qui sonnent bien ensemble.
const NOTES = Array.from({ length: MAX_CARRES }, (_, i) => {
  const penta = [0, 2, 4, 7, 9];
  const demi = 12 * Math.floor(i / 5) + penta[i % 5];
  return 261.63 * 2 ** (demi / 12);
});
// Un seul contexte audio pour toutes les parties (le navigateur en limite le nombre).
let audio: AudioContext | null = null;

type Phase = "ecoute" | "joue" | "pause" | "fin";

/** Teinte HSL en « rgb(r, g, b) » (les mélanges du moteur lisent du rgb). */
function hslRgb(h: number, s: number, l: number) {
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => Math.round(255 * (l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1))));
  return `rgb(${f(0)}, ${f(8)}, ${f(4)})`;
}

export const carillon: CreerJeu = ({ pal, rng }) => {
  const fx = new Effets(rng);
  const etoiles = flocons(40, L, H, rng);
  // 20 teintes bien séparées, réparties pour que deux carrés voisins diffèrent.
  const couleurs = Array.from({ length: MAX_CARRES }, (_, i) => hslRgb((i * 137.5) % 360, 0.72, i % 2 ? 0.58 : 0.48));
  const symboles = ["etoile", "rond", "losange", "coeur", "sapin"] as const;
  let melodie: number[] = [];
  let phase: Phase = "pause";
  let pauseT = 1.2;
  let lecture = 0;
  let lectureT = 0;
  let saisie = 0;
  let vies = 1;
  let score = 0;
  let manche = 0;
  let temps = 0;
  let message = "Écoute, puis rejoue";
  let messageT = 2;
  const eclat = new Array<number>(MAX_CARRES).fill(0);

  const nbCarres = () => Math.min(MAX_CARRES, 3 + manche);
  const longueur = () => 2 + manche;
  const ecart = () => Math.max(0.2, 0.6 * 0.93 ** (manche - 1));

  // Disposition des carrés : grille qui grandit avec leur nombre.
  function grille(n: number) {
    const cols = n <= 4 ? 2 : n <= 9 ? 3 : n <= 16 ? 4 : 5;
    const rangs = Math.ceil(n / cols);
    const zoneY = 56;
    const zoneH = H - 56 - 96;
    const gap = 10;
    const cote = Math.min((L - 28 - gap * (cols - 1)) / cols, (zoneH - gap * (rangs - 1)) / rangs);
    const x0 = (L - (cote * cols + gap * (cols - 1))) / 2;
    const y0 = zoneY + (zoneH - (cote * rangs + gap * (rangs - 1))) / 2;
    return Array.from({ length: n }, (_, i) => {
      const r = Math.floor(i / cols);
      // Dernière rangée incomplète : centrée
      const dansRang = r === rangs - 1 ? n - cols * (rangs - 1) : cols;
      const decal = ((cols - dansRang) * (cote + gap)) / 2;
      return { x: x0 + decal + (i % cols) * (cote + gap), y: y0 + r * (cote + gap), cote };
    });
  }

  function son(i: number) {
    try {
      if (!audio) {
        const w = window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext };
        const Ctor = w.AudioContext ?? w.webkitAudioContext;
        if (!Ctor) return;
        audio = new Ctor();
      }
      if (audio.state === "suspended") void audio.resume();
      const t0 = audio.currentTime;
      for (const [mult, vol] of [[1, 0.16], [2.01, 0.05], [3.02, 0.025]] as const) {
        const o = audio.createOscillator();
        const v = audio.createGain();
        o.type = "sine";
        o.frequency.value = NOTES[i] * mult;
        v.gain.setValueAtTime(vol, t0);
        v.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.8);
        o.connect(v).connect(audio.destination);
        o.start(t0);
        o.stop(t0 + 0.85);
      }
    } catch {
      // Pas de son : le jeu reste jouable à l'œil.
    }
  }
  function allumer(i: number) {
    eclat[i] = 1;
    son(i);
  }
  // Nouvelle mélodie complète, sans la même note deux fois de suite.
  function nouvelleMelodie() {
    const n = nbCarres();
    melodie = [];
    for (let k = 0; k < longueur(); k++) {
      let x = Math.floor(rng() * n);
      if (k > 0 && x === melodie[k - 1]) x = (x + 1 + Math.floor(rng() * (n - 1))) % n;
      melodie.push(x);
    }
    phase = "pause";
    pauseT = 0.9;
  }
  function nouvelleManche() {
    manche++;
    nouvelleMelodie();
  }
  nouvelleManche();

  function dessinerSymbole(g: CanvasRenderingContext2D, s: (typeof symboles)[number], x: number, y: number, r: number, c: string) {
    g.fillStyle = c;
    g.strokeStyle = pal.encre;
    g.lineWidth = 1.5;
    if (s === "etoile") etoile(g, x, y, r, r * 0.45, c, pal.encre);
    else if (s === "rond") rond(g, pal, x, y, r * 0.75, c, { ombre: 0, trait: 1.5 });
    else if (s === "losange") {
      g.beginPath();
      g.moveTo(x, y - r);
      g.lineTo(x + r * 0.75, y);
      g.lineTo(x, y + r);
      g.lineTo(x - r * 0.75, y);
      g.closePath();
      g.fill();
      g.stroke();
    } else if (s === "coeur") {
      g.beginPath();
      g.moveTo(x, y + r * 0.8);
      g.bezierCurveTo(x - r * 1.2, y - r * 0.1, x - r * 0.5, y - r, x, y - r * 0.35);
      g.bezierCurveTo(x + r * 0.5, y - r, x + r * 1.2, y - r * 0.1, x, y + r * 0.8);
      g.fill();
      g.stroke();
    } else {
      g.beginPath();
      g.moveTo(x, y - r);
      g.lineTo(x + r * 0.8, y + r * 0.7);
      g.lineTo(x - r * 0.8, y + r * 0.7);
      g.closePath();
      g.fill();
      g.stroke();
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
      messageT -= dt;
      for (let i = 0; i < MAX_CARRES; i++) eclat[i] = Math.max(0, eclat[i] - dt * 3);
      if (jeu.fini) return;
      if (phase === "pause") {
        pauseT -= dt;
        if (pauseT <= 0) {
          phase = "ecoute";
          lecture = 0;
          lectureT = 0.25;
        }
      } else if (phase === "ecoute") {
        lectureT -= dt;
        if (lectureT <= 0) {
          if (lecture < melodie.length) {
            allumer(melodie[lecture]);
            lecture++;
            lectureT = ecart();
          } else {
            phase = "joue";
            saisie = 0;
          }
        }
      }
      jeu.score = score;
    },
    dessiner(g: CanvasRenderingContext2D) {
      ciel(g, pal, L, H, etoiles, temps);
      g.save();
      fx.decaler(g);
      const cases = grille(nbCarres());
      cases.forEach((c, i) => {
        const e = eclat[i];
        const coul = couleurs[i];
        if (e > 0) {
          g.fillStyle = teinte(pal.accent2, 0.35 * e);
          g.beginPath();
          g.roundRect(c.x - 8 * e, c.y - 8 * e, c.cote + 16 * e, c.cote + 16 * e, 14);
          g.fill();
        }
        const appui = e > 0.6 ? 2 : 0;
        boite(g, pal, c.x + appui, c.y + appui, c.cote, c.cote, e > 0 ? eclaircir(coul, 0.5 * e) : assombrir(coul, 0.25), {
          r: Math.min(14, c.cote * 0.18),
          ombre: 4 - appui,
        });
        dessinerSymbole(g, symboles[i % symboles.length], c.x + appui + c.cote / 2, c.y + appui + c.cote / 2, c.cote * 0.2, e > 0 ? pal.neige : teinte(pal.neige, 0.55));
        if (i < 9 && c.cote > 46) texte(g, pal, String(i + 1), c.x + appui + 10, c.y + appui + 11, { taille: 10, mono: true, couleur: teinte(pal.neige, 0.85) });
      });
      fx.dessiner(g, pal);
      g.restore();
      bandeau(g, pal, L, `${score} pts · manche ${manche}`, `${nbCarres()} carrés`);
      for (let k = 0; k <= Math.max(0, vies); k++) if (vies >= 0) rond(g, pal, L / 2 + 50 + k * 16, 21, 5, pal.accent, { ombre: 1, trait: 2 });
      // Progression de la mélodie
      const n = melodie.length;
      const larg = Math.min(16, (L - 40) / Math.max(n, 1));
      for (let k = 0; k < n; k++) {
        const x = L / 2 - (n * larg) / 2 + k * larg + larg / 2;
        const fait = phase === "joue" ? k < saisie : phase === "ecoute" ? k < lecture : false;
        rond(g, pal, x, H - 30, Math.min(5.5, larg / 2 - 1), fait ? pal.accent2 : teinte(pal.neige, 0.3), { ombre: 0, trait: 1.5 });
      }
      const etat = phase === "ecoute" ? `Écoute… ${n} notes` : phase === "joue" ? `À toi ! ${saisie}/${n}` : "";
      if (etat) texte(g, pal, etat, L / 2, H - 62, { taille: 17, couleur: pal.creme, contour: true });
      if (messageT > 0) {
        g.font = `800 17px "Archivo", system-ui, sans-serif`;
        const w = (g.measureText?.(message)?.width ?? 180) + 32;
        boite(g, pal, L / 2 - w / 2, 250, w, 36, pal.encre, { r: 18, ombre: 3, trait: 0 });
        texte(g, pal, message, L / 2, 268, { taille: 17, couleur: pal.creme });
      }
      fx.voile(g, L, H);
    },
    saisie(e: Saisie) {
      if (jeu.fini || phase !== "joue") return;
      let i = -1;
      if (e.type === "down") {
        i = grille(nbCarres()).findIndex((c) => e.x >= c.x - 4 && e.x <= c.x + c.cote + 4 && e.y >= c.y - 4 && e.y <= c.y + c.cote + 4);
      } else if (e.type === "keydown" && /^[1-9]$/.test(e.key)) {
        i = Number(e.key) - 1;
        if (i >= nbCarres()) i = -1;
      }
      if (i < 0) return;
      allumer(i);
      if (i === melodie[saisie]) {
        saisie++;
        if (saisie >= melodie.length) {
          const gain = 25 * melodie.length;
          score += gain;
          jeu.score = score;
          fx.flotte(L / 2, 268, `+${gain}`, pal.accent2, 24);
          fx.gerbe(L / 2, 268, [pal.accent, pal.accent2, pal.neige, pal.sapin], 24, 220);
          message = nbCarres() < MAX_CARRES ? "Nouvelle mélodie, un carré de plus" : "Nouvelle mélodie";
          messageT = 1;
          nouvelleManche();
        }
      } else {
        vies--;
        fx.secouer(9);
        fx.flash(pal.accent, 0.3);
        if (vies < 0) {
          jeu.fini = true;
          phase = "fin";
          message = "Fausse note !";
          messageT = 99;
        } else {
          message = "Fausse note : autre mélodie";
          messageT = 1.4;
          nouvelleMelodie();
          pauseT = 1.3;
        }
      }
    },
  };
  return jeu;
};
