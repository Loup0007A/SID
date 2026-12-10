import { PROFILS, nb, z, type Recap } from "@/types/recap";
import { BRAND, brandify } from "@/lib/brand";

/** Fiche de fin de récap : les chiffres retenus et l'image à partager (1080 × 1920). */

export type Stat = { valeur: string; nom: string };

export function statsFiche(r: Recap): Stat[] {
  const s: Stat[] = [];
  const add = (ok: boolean, valeur: string, nom: string) => ok && s.length < 6 && s.push({ valeur, nom });
  const pl = (n: number, un: string, plus: string) => (n > 1 ? plus : un);
  add(r.presence.heures > 0, `${nb(r.presence.heures)} h`, "en ligne");
  add(r.missions.accomplies > 0, nb(r.missions.accomplies), pl(r.missions.accomplies, "mission", "missions"));
  add(r.messages.envoyes > 0, nb(r.messages.envoyes), pl(r.messages.envoyes, "message", "messages"));
  add(r.argent.gagne > 0, z(r.argent.gagne), "zénis gagnés");
  add(r.renommee.gain > 0, `+${nb(r.renommee.gain)}`, "de renommée");
  add(r.terrain.lieux > 0, nb(r.terrain.lieux), pl(r.terrain.lieux, "lieu visité", "lieux visités"));
  add(r.recrutement.tirages > 0, nb(r.recrutement.tirages), pl(r.recrutement.tirages, "tirage", "tirages"));
  add(r.jeux.roue.tours > 0, nb(r.jeux.roue.tours), "tours de roue");
  add(r.jeux.defis.victoires > 0, nb(r.jeux.defis.victoires), pl(r.jeux.defis.victoires, "défi gagné", "défis gagnés"));
  add(r.presence.jours > 0, nb(r.presence.jours), pl(r.presence.jours, "jour actif", "jours actifs"));
  return s;
}

const C = {
  kraft: "#e2b55a",
  kraftFonce: "#b4842f",
  encre: "#1a140b",
  papier: "#f6f0e0",
  rouge: "#b3211b",
  bille: "#2337b4",
  ligne: "rgba(35, 55, 180, 0.13)",
};

async function polices() {
  try {
    await Promise.all([
      document.fonts.load('900 120px "SID Stencil"'),
      document.fonts.load('800 60px "Archivo"'),
      document.fonts.load('500 30px "JetBrains Mono"'),
    ]);
  } catch {
    /* police de secours */
  }
}

function avatar(url: string | null): Promise<HTMLImageElement | null> {
  if (!url) return Promise.resolve(null);
  return new Promise((ok) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    const fin = setTimeout(() => ok(null), 4000);
    img.onload = () => {
      clearTimeout(fin);
      ok(img);
    };
    img.onerror = () => {
      clearTimeout(fin);
      ok(null);
    };
    img.src = url;
  });
}

/** Texte réduit jusqu'à tenir dans la largeur. */
function ajuster(g: CanvasRenderingContext2D, texte: string, police: (px: number) => string, px: number, largeur: number) {
  let t = px;
  g.font = police(t);
  while (g.measureText(texte).width > largeur && t > 18) {
    t -= 4;
    g.font = police(t);
  }
  return t;
}

export async function dessinerFiche(r: Recap, avecPhoto = true): Promise<Blob> {
  await polices();
  const W = 1080;
  const H = 1920;
  const cv = document.createElement("canvas");
  cv.width = W;
  cv.height = H;
  const g = cv.getContext("2d")!;
  const stencil = (px: number) => `900 ${px}px "SID Stencil", "Arial Narrow", Impact, sans-serif`;
  const corps = (px: number, w = 700) => `${w} ${px}px "Archivo", system-ui, sans-serif`;
  const mono = (px: number) => `500 ${px}px "JetBrains Mono", ui-monospace, monospace`;

  // Chemise kraft et son onglet.
  g.fillStyle = C.kraftFonce;
  g.fillRect(0, 0, W, H);
  g.fillStyle = C.kraft;
  g.beginPath();
  g.roundRect(40, 150, W - 80, H - 190, 28);
  g.fill();
  g.beginPath();
  g.roundRect(80, 96, 360, 90, [24, 24, 0, 0]);
  g.fill();
  g.fillStyle = C.encre;
  g.font = mono(30);
  g.fillText(`${BRAND.name.replace(/\./g, "")}/${r.annee}`, 112, 156);

  // Feuille.
  const fx = 90;
  const fy = 230;
  const fw = W - 180;
  const fh = H - 360;
  g.save();
  g.shadowColor = "rgba(0,0,0,0.28)";
  g.shadowBlur = 30;
  g.shadowOffsetY = 12;
  g.fillStyle = C.papier;
  g.fillRect(fx, fy, fw, fh);
  g.restore();
  g.strokeStyle = C.ligne;
  g.lineWidth = 2;
  for (let y = fy + 120; y < fy + fh - 40; y += 56) {
    g.beginPath();
    g.moveTo(fx + 30, y);
    g.lineTo(fx + fw - 30, y);
    g.stroke();
  }
  g.strokeStyle = "rgba(179, 33, 27, 0.35)";
  g.beginPath();
  g.moveTo(fx + 110, fy + 20);
  g.lineTo(fx + 110, fy + fh - 20);
  g.stroke();

  // En-tête et année (réduite si besoin pour laisser la place à la photo).
  const gauche = fx + 150;
  g.fillStyle = C.encre;
  g.font = mono(30);
  g.fillText("FICHE D'AGENT", gauche, fy + 92);
  g.fillStyle = C.rouge;
  g.font = stencil(ajuster(g, String(r.annee), stencil, 230, 420));
  g.fillText(String(r.annee), gauche - 6, fy + 330);

  // Photo agrafée.
  const px = fx + fw - 290;
  const py = fy + 110;
  g.save();
  g.translate(px + 110, py + 140);
  g.rotate((-5 * Math.PI) / 180);
  g.fillStyle = "#fffdf6";
  g.shadowColor = "rgba(0,0,0,0.25)";
  g.shadowBlur = 16;
  g.fillRect(-120, -150, 240, 300);
  g.shadowColor = "transparent";
  const img = avecPhoto ? await avatar(r.agent.avatar_url) : null;
  if (img) {
    const s = Math.max(200 / img.width, 230 / img.height);
    g.save();
    g.beginPath();
    g.rect(-100, -130, 200, 230);
    g.clip();
    g.filter = "grayscale(35%) contrast(1.2)";
    g.drawImage(img, -img.width * s * 0.5, -15 - img.height * s * 0.5, img.width * s, img.height * s);
    g.restore();
  } else {
    g.fillStyle = C.encre;
    g.fillRect(-100, -130, 200, 230);
    g.fillStyle = C.papier;
    g.font = stencil(150);
    g.textAlign = "center";
    g.fillText(r.agent.nickname.slice(0, 1).toUpperCase(), 0, 52);
    g.textAlign = "left";
  }
  g.strokeStyle = "#8b8f96";
  g.lineWidth = 8;
  g.beginPath();
  g.roundRect(-14, -176, 28, 64, 14);
  g.stroke();
  g.restore();

  // Agent et profil.
  g.fillStyle = C.encre;
  g.font = corps(ajuster(g, `Agent ${r.agent.nickname}`, (t) => corps(t, 800), 66, fw - 200), 800);
  g.fillText(`Agent ${r.agent.nickname}`, gauche, fy + 490);
  const pr = PROFILS[r.profil.cle];
  g.fillStyle = C.bille;
  g.font = stencil(ajuster(g, pr.nom.toUpperCase(), stencil, 96, fw - 200));
  g.fillText(pr.nom.toUpperCase(), gauche, fy + 600);

  // Chiffres, deux colonnes.
  const stats = statsFiche(r);
  const cw = (fw - 200) / 2;
  if (stats.length === 0) {
    g.fillStyle = C.encre;
    g.globalAlpha = 0.85;
    g.font = mono(32);
    g.fillText("Dossier encore presque vierge.", gauche, fy + 740);
    g.fillText("L'an prochain, il se remplira.", gauche, fy + 796);
    g.globalAlpha = 1;
  }
  stats.forEach((s, i) => {
    const x = gauche + (i % 2) * cw;
    const y = fy + 750 + Math.floor(i / 2) * 225;
    const valeur = brandify(s.valeur);
    g.fillStyle = C.encre;
    g.font = stencil(ajuster(g, valeur, stencil, 120, cw - 40));
    g.fillText(valeur, x, y);
    g.globalAlpha = 0.85;
    g.font = mono(ajuster(g, brandify(s.nom), mono, 28, cw - 30));
    g.fillText(brandify(s.nom), x, y + 52);
    g.globalAlpha = 1;
  });

  // Tampon, en bas à droite de la feuille : encre inégale, quelques manques.
  const tp = document.createElement("canvas");
  tp.width = 540;
  tp.height = 190;
  const k = tp.getContext("2d")!;
  k.translate(270, 95);
  k.strokeStyle = C.rouge;
  k.fillStyle = C.rouge;
  k.lineWidth = 10;
  k.beginPath();
  k.roundRect(-250, -78, 500, 150, 14);
  k.stroke();
  k.lineWidth = 3;
  k.beginPath();
  k.roundRect(-232, -60, 464, 114, 8);
  k.stroke();
  k.font = stencil(96);
  k.textAlign = "center";
  k.fillText("DÉCLASSIFIÉ", 0, 34);
  k.setTransform(1, 0, 0, 1, 0, 0);
  k.globalCompositeOperation = "destination-out";
  let graine = 1 + r.annee * 31 + r.agent.nickname.length * 7;
  const alea = () => ((graine = (graine * 16807) % 2147483647) - 1) / 2147483646;
  for (let n = 0; n < 900; n++) {
    k.globalAlpha = 0.25 + alea() * 0.75;
    k.beginPath();
    k.arc(alea() * 540, alea() * 190, 0.6 + alea() * alea() * 4.5, 0, Math.PI * 2);
    k.fill();
  }
  g.save();
  g.translate(fx + fw - 290, fy + fh - 165);
  g.rotate((-12 * Math.PI) / 180);
  g.globalAlpha = 0.9;
  g.drawImage(tp, -270, -95);
  g.restore();

  // Grain du papier, sur toute l'image.
  const gr = document.createElement("canvas");
  gr.width = gr.height = 180;
  const q = gr.getContext("2d")!;
  const bruit = q.createImageData(180, 180);
  for (let n = 0; n < bruit.data.length; n += 4) {
    const v = alea() * 255;
    bruit.data[n] = bruit.data[n + 1] = bruit.data[n + 2] = v;
    bruit.data[n + 3] = 255;
  }
  q.putImageData(bruit, 0, 0);
  g.save();
  g.globalCompositeOperation = "multiply";
  g.globalAlpha = 0.07;
  g.fillStyle = g.createPattern(gr, "repeat")!;
  g.fillRect(0, 0, W, H);
  g.restore();

  // Pied, sur la chemise.
  g.fillStyle = C.encre;
  g.font = stencil(46);
  g.fillText(brandify("S.I.D."), fx, H - 70);
  g.globalAlpha = 0.8;
  g.font = mono(26);
  g.textAlign = "right";
  g.fillText(r.complete ? `Exercice ${r.annee} complet` : `Arrêté au ${new Date(`${r.jusqu_au}T12:00:00`).toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}`, fx + fw, H - 74);
  g.textAlign = "left";
  g.globalAlpha = 1;

  return new Promise((ok, ko) => {
    try {
      cv.toBlob((b) => (b ? ok(b) : ko(new Error("Image impossible"))), "image/png");
    } catch (e) {
      // Photo d'une autre origine sans autorisation : on redessine sans elle.
      if (avecPhoto) dessinerFiche(r, false).then(ok, ko);
      else ko(e);
    }
  });
}
