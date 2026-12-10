import { assombrir, bandeau, bonhomme, boite, borne, Effets, etoile, flocons, lutin, melange, mmss, note, pastille, pentatonique, teinte, type CreerJeu, type Saisie } from "./moteur";

/**
 * L'Ascension du sapin (case 19) : le lutin rebondit tout seul de branche
 * en branche ; garde le doigt (ou la souris, ou ← →) du côté où il doit
 * aller. 1 point par mètre gagné, 25 par étoile, 50 par bonhomme de neige
 * écrasé en lui retombant dessus (le toucher autrement fait chuter).
 * - Nuage : un seul rebond (il se reforme ensuite). Planche de glace : elle
 *   casse, pas de rebond.
 * - Traîneau : il glisse de côté. Boîte à ressort : saut géant.
 * Plus on monte, plus les branches s'espacent et se font traîtresses.
 * Tomber sous l'écran : fin de partie. La partie dure au plus 3 minutes.
 */
const L = 360;
const H = 540;
const DUREE = 180;
const G = 1500;
const SAUT = 660;
const RESSORT = 1080;
const PAS = 1 / 120;

type Type = "sol" | "branche" | "nuage" | "glace" | "traineau";
type Plateforme = { x: number; y: number; w: number; type: Type; vx: number; ressort: boolean; detendu: number; casse: number; parti: number; rot: number };
type Monstre = { x: number; y: number; x0: number; ph: number; ecrase: number };
type Etoile = { x: number; y: number; prise: boolean };

export const ascension: CreerJeu = ({ pal, rng }) => {
  const fx = new Effets(rng);
  const fond = flocons(70, L, H, rng);
  const plates: Plateforme[] = [{ x: -20, y: 0, w: L + 40, type: "sol", vx: 0, ressort: false, detendu: 0, casse: 0, parti: 0, rot: 0 }];
  const monstres: Monstre[] = [];
  const etoiles: Etoile[] = [];
  let haut = 0;
  let dernierX = L / 2;
  let x = L / 2;
  let y = 0;
  let vy = -SAUT;
  let cible: number | null = null;
  let gauche = false;
  let droite = false;
  let vx = 0;
  let cam = -H + 70;
  let record = 0;
  let bonus = 0;
  let temps = 0;
  let reste = 0;
  let assomme = false;
  let ecrase = 0;
  let face = 1;
  let message = "Garde le doigt du côté où le lutin doit aller";
  let messageT = 3.2;

  const metres = () => Math.floor(record / 10);
  const difficulte = (yy: number) => borne(-yy / 12000, 0, 1);

  function generer() {
    while (haut > cam - 260) {
      const d = difficulte(haut);
      const gap = 60 + 52 * d + rng() * 14;
      const ny = haut - gap;
      const w = 66 - 14 * d;
      // Toujours atteignable depuis la précédente : l'écart de côté dépend de la hauteur à franchir
      const tSaut = SAUT / G + Math.sqrt((2 * Math.max(0, (SAUT * SAUT) / (2 * G) - gap)) / G);
      const ecart = 330 * tSaut * 0.7;
      const nx = borne(dernierX + (rng() * 2 - 1) * ecart, 6 + w / 2, L - 6 - w / 2) - w / 2;
      const r = rng();
      const type: Type = r < 0.05 + 0.2 * d ? "nuage" : r < 0.05 + 0.2 * d + 0.08 + 0.24 * d ? "traineau" : "branche";
      const p: Plateforme = { x: nx, y: ny, w, type, vx: type === "traineau" ? (rng() < 0.5 ? -1 : 1) * (40 + 60 * d) : 0, ressort: type === "branche" && rng() < 0.07, detendu: 0, casse: 0, parti: 0, rot: 0 };
      plates.push(p);
      // Leurres : planches de glace qui cassent
      if (rng() < 0.18 + 0.27 * d) {
        let gx = 6 + rng() * (L - 12 - 60);
        if (Math.abs(gx - nx) < 70) gx = (gx + L / 2) % (L - 70);
        plates.push({ x: gx, y: ny - 20 - rng() * (gap * 0.5), w: 60, type: "glace", vx: 0, ressort: false, detendu: 0, casse: 0, parti: 0, rot: 0 });
      }
      if (rng() < 0.13) etoiles.push({ x: nx + w / 2, y: ny - 34 - rng() * 30, prise: false });
      if (-ny > 1500 && rng() < 0.035 + 0.06 * d) {
        // Jamais en plein sur le chemin : à l'écart des deux branches qui l'encadrent
        const mx = 30 + rng() * (L - 60);
        if (Math.abs(mx - (nx + w / 2)) > 75 && Math.abs(mx - dernierX) > 75) monstres.push({ x: mx, y: ny - gap * 0.5, x0: mx, ph: rng() * 6, ecrase: 0 });
      }
      haut = ny;
      dernierX = nx + w / 2;
    }
    // On oublie ce qui est bien en dessous
    const bas = cam + H + 200;
    for (let i = plates.length - 1; i >= 0; i--) if (plates[i].y > bas) plates.splice(i, 1);
    for (let i = monstres.length - 1; i >= 0; i--) if (monstres[i].y > bas) monstres.splice(i, 1);
    for (let i = etoiles.length - 1; i >= 0; i--) if (etoiles[i].y > bas) etoiles.splice(i, 1);
  }
  generer();

  function rebond(v: number, xx: number, yy: number, couleurs: string[]) {
    vy = -v;
    ecrase = 0.16;
    fx.gerbe(xx, yy, couleurs, 5, 70, { gravite: 300, forme: "rond", taille: 2.2, vie: 0.35 });
  }

  function pas(h: number) {
    // Horizontal
    if (cible !== null) vx = borne((cible - x) * 9, -360, 360);
    else if (gauche !== droite) vx = gauche ? -330 : 330;
    else vx *= Math.pow(0.002, h);
    if (Math.abs(vx) > 20) face = Math.sign(vx);
    x = borne(x + vx * h, 14, L - 14);
    // Plateformes mobiles et cassées
    for (const p of plates) {
      if (p.type === "traineau") {
        p.x += p.vx * h;
        if (p.x < 4 || p.x + p.w > L - 4) {
          p.vx = -p.vx;
          p.x = borne(p.x, 4, L - 4 - p.w);
        }
      }
      if (p.casse > 0) {
        p.casse += h;
        p.rot += h * 2;
      }
      // Un nuage crevé se reforme au bout de 3 s : jamais de chemin coupé pour de bon
      if (p.parti > 0) p.parti = Math.max(0, p.parti - h);
    }
    // Vertical
    const avant = y;
    vy += G * h;
    y += vy * h;
    if (vy > 0 && !assomme) {
      for (const p of plates) {
        if (p.parti || p.casse > 0) continue;
        if (avant <= p.y && y >= p.y && x > p.x - 8 && x < p.x + p.w + 8) {
          y = p.y;
          if (p.type === "glace") {
            p.casse = 0.001;
            fx.gerbe(x, p.y, ["rgb(200, 235, 255)", pal.neige], 10, 120, { forme: "carre", taille: 2.5, vie: 0.5 });
            note(pentatonique(11), 0.18, 0.06);
            y = p.y + 1;
            continue;
          }
          const surRessort = p.ressort && Math.abs(x - (p.x + p.w / 2)) < 20;
          if (surRessort) {
            p.detendu = 0.4;
            rebond(RESSORT, x, p.y, [pal.accent2, pal.neige]);
            note(pentatonique(9), 0.5, 0.1);
            fx.flotte(x, p.y - 20, "Hop !", pal.accent2, 16);
          } else {
            rebond(SAUT, x, p.y, [pal.neige]);
            note(pentatonique(4 + Math.floor(fx.decor() * 3)), 0.18, 0.05);
          }
          if (p.type === "nuage") {
            p.parti = 3;
            fx.gerbe(p.x + p.w / 2, p.y, [pal.neige, "rgb(220, 230, 255)"], 14, 90, { gravite: 0, forme: "rond", taille: 5, vie: 0.5 });
          }
          break;
        }
      }
    }
    // Bonshommes de neige
    for (const m of monstres) {
      if (m.ecrase > 0) continue;
      m.x = m.x0 + Math.sin(temps * 1.2 + m.ph) * 40;
      if (Math.abs(x - m.x) < 22 && y > m.y - 30 && y - 34 < m.y + 16) {
        if (vy > 0 && avant <= m.y - 18) {
          m.ecrase = 0.001;
          bonus += 50;
          rebond(SAUT * 1.05, x, m.y - 24, [pal.neige, pal.accent2]);
          fx.flotte(m.x, m.y - 40, "+50", pal.accent2, 18);
          note(pentatonique(7), 0.35, 0.12);
        } else if (!assomme) {
          assomme = true;
          vy = Math.max(vy, 200);
          fx.secouer(10);
          fx.flash(pal.accent, 0.25);
          note(120, 0.6, 0.14);
          message = "Bousculé par un bonhomme de neige !";
          messageT = 99;
        }
      }
    }
    for (const e of etoiles) {
      if (!e.prise && Math.hypot(e.x - x, e.y - (y - 18)) < 26) {
        e.prise = true;
        bonus += 25;
        fx.gerbe(e.x, e.y, [pal.accent2, pal.neige], 10, 130, { forme: "etoile", taille: 3, gravite: 0 });
        fx.flotte(e.x, e.y - 12, "+25", pal.accent2, 15);
        note(pentatonique(10), 0.4, 0.09);
      }
    }
    record = Math.max(record, -y);
    if (y - cam < H * 0.42) cam = y - H * 0.42;
  }

  function dessinerPlate(g: CanvasRenderingContext2D, p: Plateforme, sy: number) {
    if (p.parti > 0.9) return;
    if (p.parti > 0) {
      g.save();
      g.globalAlpha = 0.35 * (1 - p.parti / 0.9);
      g.setLineDash([4, 4]);
    }
    const x0 = p.x;
    if (p.type === "sol") {
      g.fillStyle = pal.neige;
      g.fillRect(0, sy, L, H);
      g.strokeStyle = pal.encre;
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(0, sy);
      g.lineTo(L, sy);
      g.stroke();
      return;
    }
    if (p.type === "nuage") {
      g.fillStyle = "rgb(244, 248, 255)";
      g.strokeStyle = pal.encre;
      g.lineWidth = 2.5;
      g.beginPath();
      g.arc(x0 + 14, sy + 2, 11, Math.PI * 0.5, Math.PI * 1.5);
      g.arc(x0 + p.w * 0.38, sy - 6, 14, Math.PI, Math.PI * 2);
      g.arc(x0 + p.w * 0.68, sy - 3, 12, Math.PI * 1.1, Math.PI * 2);
      g.arc(x0 + p.w - 12, sy + 2, 10, Math.PI * 1.5, Math.PI * 0.5);
      g.closePath();
      g.fill();
      g.stroke();
      if (p.parti > 0) g.restore();
      return;
    }
    if (p.type === "glace") {
      g.save();
      if (p.casse > 0) {
        g.translate(x0 + p.w / 2, sy + 5 + p.casse * p.casse * 600);
        g.rotate(p.rot * 0.6);
        g.globalAlpha = Math.max(0, 1 - p.casse * 1.5);
        g.translate(-(x0 + p.w / 2), -(sy + 5));
      }
      boite(g, pal, x0, sy, p.w, 10, "rgba(190, 230, 255, 0.85)", { r: 3, ombre: 2, trait: 2 });
      g.strokeStyle = "rgba(60, 110, 160, 0.7)";
      g.lineWidth = 1.2;
      g.beginPath();
      g.moveTo(x0 + p.w * 0.3, sy);
      g.lineTo(x0 + p.w * 0.38, sy + 5);
      g.lineTo(x0 + p.w * 0.33, sy + 10);
      g.moveTo(x0 + p.w * 0.7, sy);
      g.lineTo(x0 + p.w * 0.62, sy + 6);
      g.stroke();
      g.restore();
      return;
    }
    if (p.type === "traineau") {
      // Petit traîneau rouge à patins recourbés
      g.strokeStyle = "rgb(214, 172, 74)";
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(x0 + 2, sy + 12);
      g.lineTo(x0 + p.w - 6, sy + 12);
      g.quadraticCurveTo(x0 + p.w + 4, sy + 12, x0 + p.w + 2, sy + 2);
      g.stroke();
      boite(g, pal, x0 + 4, sy - 2, p.w - 12, 11, "rgb(204, 40, 52)", { r: 4, ombre: 2, trait: 2 });
      g.fillStyle = "rgba(255,255,255,0.35)";
      g.fillRect(x0 + 8, sy, p.w - 22, 2);
      return;
    }
    // Branche de sapin enneigée
    g.fillStyle = assombrir(pal.sapin, 0.2);
    g.strokeStyle = pal.encre;
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(x0, sy + 4);
    for (let k = 0; k <= 8; k++) g.lineTo(x0 + (p.w * k) / 8, sy + (k % 2 ? 13 : 8));
    g.lineTo(x0 + p.w, sy + 3);
    g.quadraticCurveTo(x0 + p.w / 2, sy - 3, x0, sy + 4);
    g.fill();
    g.stroke();
    g.fillStyle = pal.neige;
    g.beginPath();
    g.moveTo(x0 + 2, sy + 3);
    g.quadraticCurveTo(x0 + p.w / 2, sy - 6, x0 + p.w - 2, sy + 2);
    g.quadraticCurveTo(x0 + p.w / 2, sy + 3, x0 + 2, sy + 3);
    g.fill();
    if (p.ressort) {
      const cx = x0 + p.w / 2;
      const ext = p.detendu > 0 ? 14 : 0;
      g.strokeStyle = "rgb(170, 176, 190)";
      g.lineWidth = 2.5;
      g.beginPath();
      for (let k = 0; k <= 6; k++) g.lineTo(cx + (k % 2 ? 6 : -6), sy - 4 - (k * (8 + ext)) / 6);
      g.stroke();
      boite(g, pal, cx - 10, sy - 18 - ext, 20, 8, pal.accent, { r: 2, ombre: 0, trait: 2 });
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
      ecrase = Math.max(0, ecrase - dt);
      for (const p of plates) p.detendu = Math.max(0, p.detendu - dt);
      for (const m of monstres) if (m.ecrase > 0) m.ecrase += dt;
      if (jeu.fini) return;
      temps += dt;
      reste += dt;
      while (reste >= PAS) {
        reste -= PAS;
        pas(PAS);
      }
      generer();
      if (temps >= DUREE) {
        jeu.fini = true;
        message = `Temps écoulé ! ${metres()} m`;
        messageT = 99;
        note(pentatonique(9), 0.7, 0.1);
      } else if (y - cam > H + 40) {
        jeu.fini = true;
        if (!assomme) {
          message = `Chute ! ${metres()} m`;
          messageT = 99;
        }
        note(150, 0.6, 0.12);
      }
      jeu.score = metres() + bonus;
    },
    dessiner(g: CanvasRenderingContext2D) {
      // Le ciel fonce avec l'altitude ; aurore boréale en haut
      const alt = borne(-cam / 6000, 0, 1);
      const d = g.createLinearGradient(0, 0, 0, H);
      d.addColorStop(0, melange(assombrir(pal.fond, 0.35), "rgb(6, 8, 26)", alt));
      d.addColorStop(1, melange(pal.fond, "rgb(16, 20, 60)", alt));
      g.fillStyle = d;
      g.fillRect(0, 0, L, H);
      for (const [i, f] of fond.entries()) {
        const fy = (((f.y - cam * 0.08) % H) + H) % H;
        g.globalAlpha = (0.3 + 0.4 * alt) * (0.6 + 0.4 * Math.sin(temps * 2 + i));
        g.fillStyle = "rgb(255, 250, 225)";
        g.fillRect(f.x, fy, f.r * 0.8, f.r * 0.8);
      }
      g.globalAlpha = 1;
      if (-cam > 2500) {
        const a = borne((-cam - 2500) / 3000, 0, 0.5);
        for (let k = 0; k < 3; k++) {
          g.fillStyle = teinte(k === 1 ? "rgb(160, 110, 255)" : "rgb(90, 255, 170)", a * 0.35);
          g.beginPath();
          g.moveTo(0, 90 + k * 40);
          for (let xx = 0; xx <= L; xx += 20) g.lineTo(xx, 90 + k * 40 + Math.sin(xx / 50 + temps * 0.6 + k) * 18);
          g.lineTo(L, 150 + k * 40);
          for (let xx = L; xx >= 0; xx -= 20) g.lineTo(xx, 160 + k * 40 + Math.sin(xx / 60 + temps * 0.5 + k) * 14);
          g.fill();
        }
      }
      // Le grand sapin en parallaxe : étages, guirlandes et lumières
      const off = -cam * 0.35;
      const base = Math.floor(off / 140);
      const dec = off - base * 140;
      for (let k = -1; k < 6; k++) {
        const yy = k * 140 + dec - 40;
        const id = k - base;
        const fe = g.createLinearGradient(0, yy, 0, yy + 150);
        fe.addColorStop(0, teinte(assombrir(pal.sapin, 0.4), 0.6));
        fe.addColorStop(1, teinte(assombrir(pal.sapin, 0.68), 0.62));
        g.fillStyle = fe;
        g.beginPath();
        g.moveTo(L / 2, yy);
        g.quadraticCurveTo(L / 2 + 70, yy + 80, L / 2 + 124, yy + 150);
        g.quadraticCurveTo(L / 2, yy + 136, L / 2 - 124, yy + 150);
        g.quadraticCurveTo(L / 2 - 70, yy + 80, L / 2, yy);
        g.fill();
        // Guirlande qui pend en travers de l'étage
        const gy = yy + 98;
        const gl = 78;
        const sens = id % 2 === 0 ? 1 : -1;
        g.strokeStyle = "rgba(10, 30, 20, 0.5)";
        g.lineWidth = 1;
        g.beginPath();
        g.moveTo(L / 2 - gl, gy - 12 * sens);
        g.quadraticCurveTo(L / 2, gy + 14, L / 2 + gl, gy + 12 * sens);
        g.stroke();
        for (let b = 1; b < 8; b++) {
          const u = b / 8;
          const bx = (1 - u) * (1 - u) * (L / 2 - gl) + 2 * u * (1 - u) * (L / 2) + u * u * (L / 2 + gl);
          const by = (1 - u) * (1 - u) * (gy - 12 * sens) + 2 * u * (1 - u) * (gy + 14) + u * u * (gy + 12 * sens);
          const c = ["rgb(255, 96, 96)", "rgb(255, 212, 96)", "rgb(120, 200, 255)", "rgb(150, 240, 160)"][(b + id * 3) & 3];
          const a2 = 0.35 + 0.3 * Math.sin(temps * 2.4 + b * 1.9 + id);
          const halo = g.createRadialGradient(bx, by + 2, 0, bx, by + 2, 7);
          halo.addColorStop(0, teinte(c, a2));
          halo.addColorStop(1, teinte(c, 0));
          g.fillStyle = halo;
          g.fillRect(bx - 7, by - 5, 14, 14);
          g.fillStyle = teinte(c, 0.5 + a2);
          g.beginPath();
          g.arc(bx, by + 2, 1.8, 0, Math.PI * 2);
          g.fill();
        }
      }
      g.save();
      fx.decaler(g);
      // Village au départ
      const sol = -cam;
      if (sol < H + 60) {
        for (const [hx, hw] of [
          [24, 54],
          [96, 44],
          [252, 60],
          [318, 40],
        ]) {
          boite(g, pal, hx, sol - 40, hw, 40, "rgb(120, 70, 44)", { r: 2, ombre: 3 });
          g.fillStyle = pal.neige;
          g.beginPath();
          g.moveTo(hx - 6, sol - 38);
          g.lineTo(hx + hw / 2, sol - 64);
          g.lineTo(hx + hw + 6, sol - 38);
          g.fill();
          g.fillStyle = "rgb(255, 214, 120)";
          g.fillRect(hx + hw / 2 - 6, sol - 28, 12, 10);
        }
      }
      for (const p of plates) {
        const sy = p.y - cam;
        if (sy > -30 && sy < H + 30) dessinerPlate(g, p, sy);
      }
      for (const e of etoiles) {
        if (e.prise) continue;
        const sy = e.y - cam;
        if (sy < -20 || sy > H + 20) continue;
        g.fillStyle = teinte(pal.accent2, 0.25);
        g.beginPath();
        g.arc(e.x, sy, 14, 0, Math.PI * 2);
        g.fill();
        etoile(g, e.x, sy + Math.sin(temps * 4 + e.x) * 2, 10, 4.5, pal.accent2, pal.encre, temps * 1.5);
      }
      for (const m of monstres) {
        const sy = m.y - cam;
        if (sy < -40 || sy > H + 40) continue;
        if (m.ecrase > 0) {
          g.globalAlpha = Math.max(0, 1 - m.ecrase * 2);
          g.save();
          g.translate(m.x, sy + 10);
          g.scale(1.3, 0.4);
          bonhomme(g, pal, 0, -10, 30, pal.accent);
          g.restore();
          g.globalAlpha = 1;
          continue;
        }
        bonhomme(g, pal, m.x, sy - 8 + Math.sin(temps * 3 + m.ph) * 3, 30, "rgb(70, 70, 90)");
        // Sourcils froncés
        g.strokeStyle = pal.encre;
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(m.x - 7, sy - 22);
        g.lineTo(m.x - 1, sy - 19);
        g.moveTo(m.x + 7, sy - 22);
        g.lineTo(m.x + 1, sy - 19);
        g.stroke();
      }
      // Le lutin
      const sy = y - cam;
      g.save();
      g.translate(x, sy);
      const sq = ecrase > 0 ? 1 - ecrase * 1.5 : 1 + Math.min(0.12, Math.abs(vy) / 6000);
      g.scale(face * (2 - sq), sq);
      if (assomme) g.rotate(temps * 8);
      boite(g, pal, -9, -22, 18, 16, "rgb(36, 140, 80)", { r: 5, ombre: 0, trait: 2 });
      g.fillStyle = "rgb(110, 62, 34)";
      g.fillRect(-7, -8, 5, 8);
      g.fillRect(2, -8, 5, 8);
      g.fillStyle = pal.accent2;
      g.fillRect(-9, -16, 18, 3);
      lutin(g, pal, 0, -34, 20, pal.accent);
      g.restore();
      // Repère de la cible du doigt
      if (cible !== null && !jeu.fini) {
        g.strokeStyle = teinte(pal.neige, 0.5);
        g.lineWidth = 2;
        g.setLineDash([4, 5]);
        g.beginPath();
        g.moveTo(cible, H - 8);
        g.lineTo(cible, H - 40);
        g.stroke();
        g.setLineDash([]);
      }
      fx.dessiner(g, pal);
      g.restore();
      bandeau(g, pal, L, `${metres() + bonus} pts`, `${metres()} m · ${mmss(DUREE - temps)}`);
      if (messageT > 0) pastille(g, pal, message, L / 2, 120, 13);
      fx.voile(g, L, H);
    },
    saisie(e: Saisie) {
      if (e.type === "down") cible = e.x;
      // Souris : il suffit de la survoler. Doigt : tant qu'il est posé.
      else if (e.type === "move") cible = e.x;
      else if (e.type === "up" && e.appui !== false) cible = null;
      else if (e.type === "keydown" || e.type === "keyup") {
        const on = e.type === "keydown";
        if (e.key === "ArrowLeft" || e.key === "q" || e.key === "a") gauche = on;
        if (e.key === "ArrowRight" || e.key === "d") droite = on;
      }
    },
  };
  return jeu;
};
