import { entre, poser, type G, type Rng, type Sprite } from "./outils";

/**
 * Champ de particules en profondeur (Lot 105). Chaque particule a une
 * profondeur z (0 = loin, 1 = tout près) : les proches sont plus grandes,
 * plus rapides et floues (sprite « bokeh »), les lointaines petites, lentes
 * et pâles. Un vent commun, par rafales, les pousse toutes.
 */
export type OptionsChamp = {
  n: number;
  /** Sprite selon la profondeur (et le hasard), choisi une fois par particule. */
  sprite: (z: number, r: Rng) => Sprite;
  /** 1 : tombe, -1 : monte, 0 : flotte. */
  sens: 1 | -1 | 0;
  /** Vitesse verticale (px/s) pour z = 1. */
  vitesse: [number, number];
  /** Échelle du sprite pour z = 0 et z = 1. */
  echelle: [number, number];
  /** Opacité pour z = 0 et z = 1. */
  alpha?: [number, number];
  /** Force du vent (px/s) et amplitude du balancement (px). */
  vent?: number;
  balance?: number;
  /** Rotation (rad/s) et retournement 3D (feuilles, pétales, confettis). */
  rotation?: number;
  flip?: boolean;
  /** Scintillement (0…1) : l'opacité varie doucement. */
  scintille?: number;
  /** Mode de fusion (« lighter » pour ce qui brille). */
  fusion?: GlobalCompositeOperation;
  /** Zone verticale de départ / d'existence (fraction de la hauteur). */
  zone?: [number, number];
};

type P = { x: number; y: number; z: number; s: number; v: number; ph: number; fr: number; a: number; va: number; sp: Sprite; al: number };

export class Champ {
  private ps: P[] = [];
  constructor(
    private o: OptionsChamp,
    private w: number,
    private h: number,
    r: Rng,
  ) {
    const [z0, z1] = o.zone ?? [0, 1];
    for (let i = 0; i < o.n; i++) {
      const z = Math.pow(r(), 1.35);
      this.ps.push({
        x: r() * w,
        y: entre(r, z0, z1) * h,
        z,
        s: o.echelle[0] + (o.echelle[1] - o.echelle[0]) * z * entre(r, 0.75, 1.15),
        v: entre(r, o.vitesse[0], o.vitesse[1]) * (0.3 + 0.7 * z),
        ph: r() * Math.PI * 2,
        fr: entre(r, 0.4, 1.2),
        a: r() * Math.PI * 2,
        va: (o.rotation ?? 0) * entre(r, -1, 1),
        sp: o.sprite(z, r),
        al: (o.alpha ? o.alpha[0] + (o.alpha[1] - o.alpha[0]) * z : 0.4 + 0.6 * z) * entre(r, 0.75, 1),
      });
    }
    this.ps.sort((a, b) => a.z - b.z);
  }

  /** Rafales : un vent qui varie lentement. */
  static vent(t: number) {
    return Math.sin(t * 0.11) * 0.6 + Math.sin(t * 0.31 + 1.7) * 0.3 + Math.sin(t * 0.73 + 0.4) * 0.1;
  }

  image(g: G, dt: number, t: number) {
    const o = this.o;
    const w = this.w;
    const h = this.h;
    const vent = (o.vent ?? 0) * Champ.vent(t);
    const marge = 40;
    if (o.fusion) g.globalCompositeOperation = o.fusion;
    for (const p of this.ps) {
      const k = 0.3 + 0.7 * p.z;
      p.y += o.sens * p.v * dt;
      p.x += vent * k * dt + (o.sens === 0 ? Math.sin(t * 0.2 * p.fr + p.ph) * 6 * dt : 0);
      if (o.sens === 0) p.y += Math.cos(t * 0.17 * p.fr + p.ph) * 5 * dt;
      p.a += p.va * dt;
      if (o.sens === 1 && p.y > h + marge) {
        p.y = -marge;
        p.x = Math.random() * w;
      } else if (o.sens === -1 && p.y < -marge) {
        p.y = h + marge;
        p.x = Math.random() * w;
      }
      if (p.x > w + marge) p.x -= w + marge * 2;
      else if (p.x < -marge) p.x += w + marge * 2;
      const bx = p.x + Math.sin(t * p.fr + p.ph) * (o.balance ?? 0) * k;
      const flip = o.flip ? Math.cos(t * p.fr * 2.2 + p.ph) : 1;
      const al = o.scintille ? p.al * (1 - o.scintille + o.scintille * (0.5 + 0.5 * Math.sin(t * p.fr * 3 + p.ph))) : p.al;
      poser(g, p.sp, bx, p.y, p.s, p.a, flip, al);
    }
    if (o.fusion) g.globalCompositeOperation = "source-over";
  }
}
