"use client";

import { CLES_LIEUX, LIEUX, MORCEAUX, MUSIQUES_EVENEMENT, estEvenement, estMorceau, estPerso, estPiste, type Evenement, type Lieu, type LieuChoix, type Piste } from "./pistes";
import { ajouterPerso, lirePerso, listerPerso, supprimerPerso, type Perso } from "./perso";

/**
 * Lecteur de musique du site (Web Audio), un seul pour toutes les pages :
 * - boucles sans couture : le fichier est relancé toutes les `boucle`
 *   secondes, sa queue recouvre le début de la reprise ;
 * - trois façons de choisir : selon l'endroit (un morceau par endroit),
 *   toujours le même, ou une sélection jouée à la suite ou au hasard ;
 * - pendant un événement, ses morceaux passent avant (sauf mini-jeux et
 *   récap), à la suite ou un seul imposé, tant que le membre le veut (`fetes`)
 *   et qu'il choisit « selon l'endroit » : « toujours le même » et « ma
 *   sélection » passent avant l'événement (Lot 124) ;
 * - morceau précédent dans une suite, ajout à la sélection d'un geste,
 *   minuteur d'arrêt, temps d'écoute par morceau (sur l'appareil) et
 *   spectre pour le mini-lecteur (Lot 124) ;
 * - les morceaux du membre (fichiers de son appareil) se choisissent comme
 *   les autres et ne quittent pas le navigateur ;
 * - fondu enchaîné à puissance constante entre deux morceaux, chacun reprend
 *   là où on l'avait laissé (sauf dans une sélection, où il repart du début) ;
 * - dans une suite, le morceau finit son tour, sa réverbération s'éteint et le
 *   suivant (chargé pendant le dernier tour) part de son début ;
 * - extraits à écouter depuis les réglages, même musique coupée ;
 * - rien ne se télécharge tant que la musique n'est pas activée ;
 * - coupée quand l'onglet est caché, baissée pendant les mini-jeux.
 * Réglages gardés sur l'appareil (clé sid-musique-v1).
 */

export type Mode = "page" | "un" | "liste";

export type PrefsMusique = {
  active: boolean;
  /** 0..1 */
  volume: number;
  /** Pendant un événement, son morceau passe en priorité. */
  fetes: boolean;
  mode: Mode;
  lieux: Record<LieuChoix, Piste>;
  /** Morceau imposé pour un événement ; absent ou « tous » : ses morceaux à la suite. */
  evenements: Partial<Record<Evenement, Piste | "tous">>;
  unique: Piste;
  liste: Piste[];
  hasard: boolean;
  /** Tours de boucle avant de passer au morceau suivant de la sélection. */
  tours: number;
  /** Le membre a déjà répondu (activé ou refusé) : plus d'invitation. */
  choisi: boolean;
};

export type EtatMusique = {
  prefs: PrefsMusique;
  /** Morceau en cours (ou qui se charge). */
  piste: Piste | null;
  /** Endroit de la page affichée. */
  lieu: Lieu | null;
  /** Événement affiché sur le site (même si sa musique ne passe pas). */
  evenement: Evenement | null;
  /** Plusieurs morceaux s'enchaînent ici (sélection, ou événement « tous ») : « suivant » a un sens. */
  rotation: boolean;
  /** Extrait écouté depuis les réglages. */
  essai: Piste | null;
  /** Les fichiers du membre sur cet appareil. */
  persos: Perso[];
  /** Le son sort vraiment. */
  joue: boolean;
  /** Activée, mais le navigateur attend un premier geste pour jouer. */
  attente: boolean;
  chargement: boolean;
  erreur: boolean;
  /** Un morceau précédent existe dans la suite en cours. */
  retour: boolean;
  /** Heure (Date.now()) où le minuteur coupera la musique, ou null. */
  arretA: number | null;
};

const CLE = "sid-musique-v1";
const LIEUX_DEFAUT = Object.fromEntries(CLES_LIEUX.map((l) => [l, LIEUX[l].defaut])) as Record<LieuChoix, Piste>;
export const PREFS_DEFAUT: PrefsMusique = {
  active: false,
  volume: 0.5,
  fetes: true,
  mode: "page",
  lieux: LIEUX_DEFAUT,
  evenements: {},
  unique: "filature",
  liste: ["filature", "planque", "bossa", "brume"],
  hasard: false,
  tours: 3,
  choisi: false,
};
const FONDU = 1.8;
const AVANCE = 4;
/** Silence entre la fin d'un tour et le début du morceau suivant, dans une suite. */
const SOUFFLE = 0.35;

/** Fondu à puissance constante (deux morceaux différents ne s'additionnent pas en phase). */
function fondre(g: AudioParam, vers: number, t: number, duree: number, de = g.value) {
  g.cancelScheduledValues(t);
  g.setValueAtTime(de, t);
  const n = 48;
  const courbe = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = i / (n - 1);
    courbe[i] = vers > de ? de + (vers - de) * Math.sin((x * Math.PI) / 2) : vers + (de - vers) * Math.cos((x * Math.PI) / 2);
  }
  courbe[n - 1] = vers;
  try {
    g.setValueCurveAtTime(courbe, t + 0.005, duree);
  } catch {
    g.linearRampToValueAtTime(vers, t + duree);
  }
}

/** Titre et style d'une piste (morceau du site ou fichier du membre). */
export function infosPiste(cle: Piste, persos: Perso[]): { titre: string; style: string } {
  if (estMorceau(cle)) return MORCEAUX[cle];
  const p = persos.find((x) => `perso:${x.id}` === cle);
  return { titre: p?.nom ?? "Morceau introuvable", style: "Ton morceau, sur cet appareil" };
}

function lirePrefs(): PrefsMusique {
  try {
    const brut = JSON.parse(localStorage.getItem(CLE) ?? "null") as (Partial<Omit<PrefsMusique, "lieux">> & { morceau?: string; lieux?: Partial<Record<Lieu, unknown>> }) | null;
    if (!brut || typeof brut !== "object") return { ...PREFS_DEFAUT };
    const p: PrefsMusique = { ...PREFS_DEFAUT, ...brut, lieux: { ...LIEUX_DEFAUT }, evenements: {} };
    for (const l of CLES_LIEUX) {
      const k = brut.lieux?.[l];
      if (estPiste(k)) p.lieux[l] = k;
    }
    for (const [e, k] of Object.entries(brut.evenements ?? {})) if (estEvenement(e) && (estPiste(k) || k === "tous")) p.evenements[e] = k;
    // Lots 113-115 : le morceau « des fêtes » choisi devient celui de Noël.
    const fetes = brut.lieux?.fetes;
    if (estPiste(fetes) && fetes !== MUSIQUES_EVENEMENT.noel[0] && !p.evenements.noel) p.evenements.noel = fetes;
    // Lot 113 : « morceau » imposé devient le mode « toujours le même ».
    if (estMorceau(brut.morceau) && !brut.mode) {
      p.mode = "un";
      p.unique = brut.morceau;
    }
    if (!["page", "un", "liste"].includes(p.mode)) p.mode = "page";
    if (!estPiste(p.unique)) p.unique = PREFS_DEFAUT.unique;
    p.liste = Array.isArray(brut.liste) ? brut.liste.filter(estPiste) : [...PREFS_DEFAUT.liste];
    p.volume = Math.min(1, Math.max(0, Number(p.volume) || 0));
    p.tours = Math.min(10, Math.max(1, Math.round(Number(p.tours) || 3)));
    delete (p as { morceau?: string }).morceau;
    return p;
  } catch {
    return { ...PREFS_DEFAUT };
  }
}

function ecrirePrefs(p: PrefsMusique) {
  try {
    localStorage.setItem(CLE, JSON.stringify(p));
  } catch {
    /* navigation privée : réglage gardé pour la visite */
  }
}

type Lecture = {
  cle: Piste;
  gain: GainNode;
  tampon: AudioBuffer;
  boucle: number;
  sources: Set<AudioBufferSourceNode>;
  /** Instant (horloge audio) où la boucle n° 0 a commencé. */
  origine: number;
  prochain: number;
  tours: number;
  /** Sélection : le passage au morceau suivant est prévu. */
  fini: boolean;
  /** Morceau suivant de la suite (clé de la suite, rang), tiré au dernier tour. */
  apres: { suite: string; rang: number } | null;
};

let ctx: AudioContext | null = null;
let maitre: GainNode | null = null;
let sourdineNoeud: GainNode | null = null;
let lecture: Lecture | null = null;
let lieuCourant: Lieu | null = null;
let evenementCourant: Evenement | null = null;
let essai: Piste | null = null;
let minuteur: ReturnType<typeof setInterval> | null = null;
let ecouteGestes = false;
let demarrage = 0;
const positions = new Map<Piste, number>();
const tampons = new Map<Piste, Promise<AudioBuffer>>();
/** Fichiers du membre illisibles ou effacés : on retombe sur un morceau du site. */
const introuvables = new Set<Piste>();
const sourdines = new Map<string, number>();
const abonnes = new Set<() => void>();

/**
 * Place dans chaque suite de morceaux (« liste » : la sélection ; « ev:<clé> » :
 * un événement), gardée le temps de la visite (rechargements compris).
 * Un événement commence au hasard, pour ne pas toujours ouvrir sur le même.
 */
const rangs: Record<string, number> = (() => {
  try {
    const brut = sessionStorage.getItem("sid-musique-rang");
    const v = JSON.parse(brut ?? "{}") as unknown;
    if (typeof v === "number") return { liste: v };
    return v && typeof v === "object" ? (v as Record<string, number>) : {};
  } catch {
    return {};
  }
})();
function rangDe(cle: string): number {
  if (typeof rangs[cle] !== "number") retenirRang(cle, cle === "liste" ? 0 : Math.floor(Math.random() * 1000));
  return rangs[cle];
}
/** Rangs déjà joués dans chaque suite, pour « morceau précédent » (le temps de la visite). */
const historique: Record<string, number[]> = {};
function avancer(cle: string, r: number) {
  const h = (historique[cle] ??= []);
  h.push(rangDe(cle));
  if (h.length > 30) h.shift();
  retenirRang(cle, r);
}
function retenirRang(cle: string, r: number) {
  rangs[cle] = r;
  try {
    sessionStorage.setItem("sid-musique-rang", JSON.stringify(rangs));
  } catch {
    /* stockage indisponible */
  }
}

let etat: EtatMusique = { prefs: { ...PREFS_DEFAUT }, piste: null, lieu: null, evenement: null, rotation: false, essai: null, persos: [], joue: false, attente: false, chargement: false, erreur: false, retour: false, arretA: null };
let prefsLues = false;

function publier(patch: Partial<EtatMusique>) {
  etat = { ...etat, ...patch };
  abonnes.forEach((f) => f());
}

function prefs(): PrefsMusique {
  if (!prefsLues && typeof window !== "undefined") {
    prefsLues = true;
    etat = { ...etat, prefs: lirePrefs() };
    void rafraichirPersos();
  }
  return etat.prefs;
}

async function rafraichirPersos() {
  try {
    const persos = await listerPerso();
    const ids = new Set(persos.map((p) => `perso:${p.id}`));
    for (const k of [...introuvables]) if (estPerso(k) && ids.has(k)) introuvables.delete(k);
    publier({ persos });
  } catch {
    /* pas d'IndexedDB : pas de morceaux perso */
  }
}

export function abonner(f: () => void) {
  abonnes.add(f);
  return () => {
    abonnes.delete(f);
  };
}

export function etatMusique(): EtatMusique {
  prefs();
  return etat;
}

const ETAT_SERVEUR: EtatMusique = { prefs: PREFS_DEFAUT, piste: null, lieu: null, evenement: null, rotation: false, essai: null, persos: [], joue: false, attente: false, chargement: false, erreur: false, retour: false, arretA: null };
export const etatServeur = () => ETAT_SERVEUR;

/** Volume perçu : courbe quadratique, plafonnée pour rester une musique de fond. */
const gainVolume = (v: number) => 0.9 * v * v;

const sonore = () => prefs().active || !!essai;

const jouable = (k: Piste) => !introuvables.has(k);

function selection(p: PrefsMusique): Piste[] {
  const l = p.liste.filter(jouable);
  return l.length ? l : [jouable(p.lieux.central) ? p.lieux.central : LIEUX.central.defaut];
}

/** Le choix pour un événement : un morceau imposé, ou « tous » (ses morceaux à la suite). */
export function choixEvenement(p: PrefsMusique, e: Evenement): Piste | "tous" {
  const k = p.evenements[e];
  return !k || k === "tous" || !jouable(k) ? "tous" : k;
}

type Suite = { cle: string; liste: Piste[]; tours: number; hasard: boolean };

/** La suite de morceaux qui s'enchaînent ici, s'il y en a une. */
function suite(p: PrefsMusique): Suite | null {
  if (essai || !lieuCourant) return null;
  if (lieuCourant === "fetes") {
    if (!evenementCourant || choixEvenement(p, evenementCourant) !== "tous") return null;
    const liste = MUSIQUES_EVENEMENT[evenementCourant].filter(jouable);
    return liste.length ? { cle: `ev:${evenementCourant}`, liste, tours: 2, hasard: false } : null;
  }
  return p.mode === "liste" ? { cle: "liste", liste: selection(p), tours: p.tours, hasard: p.hasard } : null;
}

/** Le morceau à jouer maintenant. */
function cible(): Piste | null {
  if (essai) return essai;
  if (!lieuCourant) return null;
  const p = prefs();
  const s = suite(p);
  if (s) return s.liste[rangDe(s.cle) % s.liste.length];
  // Événement en priorité, quelle que soit la façon de choisir.
  if (lieuCourant === "fetes") {
    if (!evenementCourant) return p.lieux.central;
    const k = choixEvenement(p, evenementCourant);
    return k === "tous" ? MUSIQUES_EVENEMENT[evenementCourant][0] : k;
  }
  const repli = LIEUX[lieuCourant].defaut;
  if (p.mode === "un") return jouable(p.unique) ? p.unique : repli;
  const k = p.lieux[lieuCourant];
  return jouable(k) ? k : repli;
}

function contexte(): AudioContext | null {
  if (ctx) return ctx;
  try {
    const w = window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext };
    const Ctor = w.AudioContext ?? w.webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor({ latencyHint: "playback" });
    maitre = ctx.createGain();
    maitre.gain.value = gainVolume(prefs().volume);
    sourdineNoeud = ctx.createGain();
    sourdineNoeud.gain.value = niveauSourdine();
    sourdineNoeud.connect(maitre).connect(ctx.destination);
    ctx.addEventListener("statechange", suivreEtat);
    document.addEventListener("visibilitychange", visibilite);
    window.addEventListener("pagehide", () => ecoutesCache && ecrireEcoutes());
    return ctx;
  } catch {
    return null;
  }
}

function suivreEtat() {
  const voulu = sonore();
  const enMarche = ctx?.state === "running";
  publier({ joue: voulu && enMarche && !!lecture, attente: voulu && !enMarche && !document.hidden });
  if (voulu && !enMarche && !document.hidden) attendreGeste();
}

/** Le navigateur ne joue qu'après un geste : le premier toucher ou clavier relance. */
function attendreGeste() {
  if (ecouteGestes) return;
  ecouteGestes = true;
  const TYPES = ["pointerdown", "pointerup", "keydown", "touchend", "click"] as const;
  const relance = () => {
    if (!ctx || !sonore() || document.hidden) return;
    void ctx.resume().then(() => {
      if (ctx?.state !== "running") return;
      ecouteGestes = false;
      for (const t of TYPES) window.removeEventListener(t, relance, true);
    });
  };
  for (const t of TYPES) window.addEventListener(t, relance, true);
}

function visibilite() {
  if (!ctx || !maitre) return;
  const t = ctx.currentTime;
  if (document.hidden) {
    maitre.gain.cancelScheduledValues(t);
    maitre.gain.setTargetAtTime(0, t, 0.12);
    const c = ctx;
    setTimeout(() => {
      if (document.hidden && c.state === "running") void c.suspend();
    }, 500);
  } else if (sonore()) {
    void ctx.resume().then(() => {
      if (!ctx || !maitre) return;
      maitre.gain.cancelScheduledValues(ctx.currentTime);
      maitre.gain.setTargetAtTime(gainVolume(prefs().volume), ctx.currentTime, 0.3);
    });
  }
}

async function octets(cle: Piste): Promise<ArrayBuffer> {
  if (estMorceau(cle)) {
    const r = await fetch(MORCEAUX[cle].fichier);
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return r.arrayBuffer();
  }
  const blob = await lirePerso(cle.slice(6));
  if (!blob) throw new Error("Fichier effacé");
  return blob.arrayBuffer();
}

function charger(cle: Piste): Promise<AudioBuffer> {
  const deja = tampons.get(cle);
  if (deja) return deja;
  const c = contexte();
  if (!c) return Promise.reject(new Error("Pas de son"));
  const p = octets(cle).then((b) => new Promise<AudioBuffer>((ok, ko) => c.decodeAudioData(b, ok, ko)));
  p.catch(() => tampons.delete(cle));
  tampons.set(cle, p);
  // Deux morceaux décodés au plus en mémoire.
  for (const k of [...tampons.keys()]) if (tampons.size > 2 && k !== cle && k !== lecture?.cle) tampons.delete(k);
  return p;
}

/** Rang du morceau qui suit dans la suite `s` (au hasard : un autre que l'actuel). */
function rangApres(s: Suite): number {
  const n = s.liste.length;
  const rang = rangDe(s.cle);
  if (!s.hasard) return (rang + 1) % n;
  let r = rang;
  while (r % n === rang % n) r = Math.floor(Math.random() * n);
  return r;
}

/** Le morceau qui suivra `l` dans la suite `s`, tiré une seule fois. */
function apresDe(l: Lecture, s: Suite): { suite: string; rang: number } {
  if (l.apres?.suite !== s.cle) l.apres = { suite: s.cle, rang: rangApres(s) };
  return l.apres;
}

function planifier() {
  if (!ctx || !lecture) return;
  const l = lecture;
  const p = prefs();
  while (l.prochain < ctx.currentTime + AVANCE) {
    // Sélection : après le nombre de tours voulu (une fois pour un fichier du membre), on enchaîne.
    const sp = suite(p);
    const voulus = estMorceau(l.cle) ? (sp?.tours ?? 1) : 1;
    if (sp && sp.liste.length > 1 && l.tours >= voulus) {
      if (!l.fini) {
        l.fini = true;
        // Le tour s'achève, la queue sonne encore : le suivant part de son début juste après.
        const fin = l.prochain;
        const apres = apresDe(l, sp);
        void charger(sp.liste[apres.rang % sp.liste.length]).catch(() => {});
        const reste = Math.max(0, fin - ctx.currentTime - 1.0);
        setTimeout(() => {
          if (lecture !== l) return;
          if (suite(prefs())?.cle !== apres.suite) {
            // La suite a changé entre-temps : le morceau continue.
            l.fini = false;
            return planifier();
          }
          avancer(apres.suite, apres.rang);
          appliquer(true, fin + SOUFFLE);
        }, reste * 1000);
      }
      return;
    }
    const s = ctx.createBufferSource();
    s.buffer = l.tampon;
    s.connect(l.gain);
    s.onended = () => {
      l.sources.delete(s);
      s.disconnect();
    };
    s.start(Math.max(l.prochain, ctx.currentTime));
    l.sources.add(s);
    l.prochain += l.boucle;
    l.tours++;
    // Dernier tour lancé : on choisit et on charge le morceau suivant pendant qu'il joue.
    if (sp && sp.liste.length > 1 && l.tours >= voulus) {
      const apres = apresDe(l, sp);
      void charger(sp.liste[apres.rang % sp.liste.length]).catch(() => {});
    }
  }
}

function arreter(l: Lecture, fondu = FONDU, fin?: number) {
  if (!ctx) return;
  const t = ctx.currentTime;
  if (fin !== undefined && fin >= t) {
    // Fin de tour dans une suite : rien de nouveau n'est lancé, la queue s'éteint d'elle-même.
    positions.set(l.cle, 0);
    l.gain.gain.cancelScheduledValues(t);
    l.gain.gain.setValueAtTime(l.gain.gain.value, t);
    l.gain.gain.setTargetAtTime(0, fin, 0.7);
    setTimeout(
      () => {
        for (const s of l.sources) {
          try {
            s.stop();
          } catch {
            /* déjà arrêtée */
          }
        }
        l.sources.clear();
        l.gain.disconnect();
      },
      (fin - t + 4) * 1000,
    );
    return;
  }
  positions.set(l.cle, (((t - l.origine) % l.boucle) + l.boucle) % l.boucle);
  fondre(l.gain.gain, 0, t, fondu);
  setTimeout(
    () => {
      for (const s of l.sources) {
        try {
          s.stop();
        } catch {
          /* déjà arrêtée */
        }
      }
      l.sources.clear();
      l.gain.disconnect();
    },
    (fondu + 0.15) * 1000,
  );
}

async function demarrer(cle: Piste, depuisDebut = false, enchaine?: number) {
  const c = contexte();
  if (!c || !sourdineNoeud) return publier({ erreur: true });
  if (lecture?.cle === cle && !depuisDebut) {
    // Retour au morceau en cours avant la fin d'un chargement : on l'oublie.
    demarrage++;
    return publier({ piste: cle, chargement: false });
  }
  const n = ++demarrage;
  publier({ piste: cle, chargement: !tampons.has(cle), erreur: false });
  let tampon: AudioBuffer;
  try {
    tampon = await charger(cle);
  } catch {
    if (n !== demarrage) return;
    if (estPerso(cle)) {
      // Fichier du membre illisible : on passe à un morceau du site.
      introuvables.add(cle);
      if (essai === cle) essai = null;
      return appliquer();
    }
    return publier({ chargement: false, erreur: true });
  }
  // Entre-temps : autre page, autre choix, musique coupée ?
  if (n !== demarrage || cible() !== cle || !sonore()) return;
  const gain = c.createGain();
  gain.gain.setValueAtTime(0, c.currentTime);
  gain.connect(sourdineNoeud);
  let t = c.currentTime + 0.06;
  if (enchaine !== undefined && enchaine - SOUFFLE > c.currentTime) {
    // Enchaînement dans une suite : le morceau part de son début, sans fondu, à la fin du tour.
    if (lecture) arreter(lecture, FONDU, enchaine - SOUFFLE);
    t = Math.max(t, enchaine);
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(1, t + 0.02);
  } else {
    if (lecture) arreter(lecture);
    fondre(gain.gain, 1, t, FONDU, 0);
  }
  // Morceaux du site : boucle exacte (le fichier a une queue). Fichiers du membre : le morceau entier.
  const boucle = estMorceau(cle) ? MORCEAUX[cle].boucle : tampon.duration;
  const depart = depuisDebut ? 0 : Math.min(positions.get(cle) ?? 0, boucle - 0.5);
  const s = c.createBufferSource();
  s.buffer = tampon;
  s.connect(gain);
  s.start(t, Math.max(0, depart));
  const l: Lecture = { cle, gain, tampon, boucle, sources: new Set([s]), origine: t - depart, prochain: t - depart + boucle, tours: 1, fini: false, apres: null };
  s.onended = () => {
    l.sources.delete(s);
    s.disconnect();
  };
  lecture = l;
  planifier();
  if (!minuteur)
    minuteur = setInterval(() => {
      planifier();
      compterEcoute();
    }, 500);
  publier({ chargement: false });
  suivreEtat();
}

function toutArreter() {
  demarrage++;
  if (lecture) arreter(lecture);
  lecture = null;
  if (minuteur) clearInterval(minuteur);
  minuteur = null;
  const c = ctx;
  if (c)
    setTimeout(
      () => {
        if (!sonore() && c.state === "running") void c.suspend();
      },
      (FONDU + 0.3) * 1000,
    );
  publier({ joue: false, attente: false, chargement: false });
}

/** Rejoue le bon morceau après un changement (page, réglage, extrait). `enchaine` : heure de départ, à la fin d'un tour. */
function appliquer(depuisDebut = false, enchaine?: number) {
  const cle = cible();
  const sp = suite(prefs());
  publier({ piste: cle, lieu: lieuCourant, evenement: evenementCourant, essai, rotation: (sp?.liste.length ?? 0) > 1, retour: !!sp && (historique[sp.cle]?.length ?? 0) > 0 });
  if (!sonore()) return;
  if (!cle) return toutArreter();
  const c = contexte();
  if (c && c.state !== "running" && !document.hidden) void c.resume().catch(() => {});
  void demarrer(cle, depuisDebut, enchaine);
}

/** La page indique son endroit (null : pas de musique ici) et l'événement affiché. */
export function choisirLieu(lieu: Lieu | null, evenement: Evenement | null = null) {
  if (lieu === lieuCourant && evenement === evenementCourant) return;
  const avant = cible();
  lieuCourant = lieu;
  evenementCourant = evenement;
  if (cible() === avant && lieu) return publier({ lieu, evenement });
  appliquer();
}

/** À appeler dans un geste (clic) : c'est lui qui autorise le son. */
export function activerMusique(on: boolean) {
  const p = { ...prefs(), active: on, choisi: true };
  ecrirePrefs(p);
  publier({ prefs: p });
  if (on) {
    const c = contexte();
    if (!c) return publier({ erreur: true });
    if (maitre) maitre.gain.setValueAtTime(gainVolume(p.volume), c.currentTime);
    void c.resume().catch(() => {});
    appliquer();
    suivreEtat();
  } else if (!essai) {
    toutArreter();
  }
}

export function reglerMusique(patch: Partial<Omit<PrefsMusique, "active">>) {
  const avant = prefs();
  const p = { ...avant, ...patch, choisi: true };
  if (patch.lieux) p.lieux = { ...avant.lieux, ...patch.lieux };
  if (patch.evenements) p.evenements = { ...avant.evenements, ...patch.evenements };
  for (const k of [...Object.values(patch.lieux ?? {}), ...Object.values(patch.evenements ?? {}), patch.unique, ...(patch.liste ?? [])]) if (estPiste(k)) introuvables.delete(k);
  ecrirePrefs(p);
  publier({ prefs: p });
  if (patch.volume !== undefined && ctx && maitre && !document.hidden) maitre.gain.setTargetAtTime(gainVolume(p.volume), ctx.currentTime, 0.05);
  if (patch.mode || patch.lieux || patch.evenements || patch.unique || patch.liste) {
    if (patch.liste || patch.mode) retenirRang("liste", Math.max(0, selection(p).indexOf(lecture?.cle ?? "filature")));
    // L'extrait écouté devient la musique d'ici s'il vient d'être choisi : il continue sans couture.
    if (essai && p.active) {
      const k = essai;
      essai = null;
      if (cible() !== k) essai = k;
    }
    appliquer();
  }
}

/** Écarte l'invitation sans activer la musique. */
export function refuserMusique() {
  reglerMusique({});
}

/** Passe au morceau suivant de la suite en cours (sélection ou événement). */
export function suivant() {
  const s = suite(prefs());
  if (!s || s.liste.length < 2) return;
  avancer(s.cle, lecture ? apresDe(lecture, s).rang : rangApres(s));
  appliquer(true);
}

/** Revient au morceau joué avant dans la suite en cours. */
export function precedent() {
  const s = suite(prefs());
  const h = s && historique[s.cle];
  if (!s || !h?.length) return;
  retenirRang(s.cle, h.pop()!);
  appliquer(true);
}

/** Ajoute le morceau à « ma sélection », ou l'en retire. */
export function basculerSelection(cle: Piste) {
  const l = prefs().liste;
  reglerMusique({ liste: l.includes(cle) ? l.filter((k) => k !== cle) : [...l, cle] });
}

// --- Minuteur d'arrêt ---------------------------------------------------------
let minuteurArret: ReturnType<typeof setTimeout> | null = null;

/** Coupe la musique dans `minutes` (fondu de 8 s) ; null annule. */
export function minuterArret(minutes: number | null) {
  if (minuteurArret) clearTimeout(minuteurArret);
  minuteurArret = null;
  if (!minutes) return publier({ arretA: null });
  const fin = Date.now() + minutes * 60000;
  const FIN_FONDU = 8;
  minuteurArret = setTimeout(() => {
    if (ctx && maitre) {
      maitre.gain.cancelScheduledValues(ctx.currentTime);
      maitre.gain.setValueAtTime(maitre.gain.value, ctx.currentTime);
      maitre.gain.linearRampToValueAtTime(0, ctx.currentTime + FIN_FONDU);
    }
    minuteurArret = setTimeout(() => {
      minuteurArret = null;
      essai = null;
      activerMusique(false);
      publier({ arretA: null });
    }, FIN_FONDU * 1000);
  }, Math.max(0, minutes * 60000 - FIN_FONDU * 1000));
  publier({ arretA: fin });
}

// --- Temps d'écoute (sur l'appareil) ------------------------------------------
const CLE_ECOUTES = "sid-musique-ecoutes-v1";
let ecoutesCache: Record<string, number> | null = null;
let dernierTic = 0;
let aEcrire = 0;
function lireEcoutes(): Record<string, number> {
  if (ecoutesCache) return ecoutesCache;
  try {
    const v = JSON.parse(localStorage.getItem(CLE_ECOUTES) ?? "{}") as unknown;
    ecoutesCache = v && typeof v === "object" ? Object.fromEntries(Object.entries(v as Record<string, unknown>).filter(([k, n]) => estPiste(k) && typeof n === "number" && n > 0)) as Record<string, number> : {};
  } catch {
    ecoutesCache = {};
  }
  return ecoutesCache;
}
function ecrireEcoutes() {
  try {
    localStorage.setItem(CLE_ECOUTES, JSON.stringify(lireEcoutes()));
  } catch {
    /* stockage indisponible */
  }
}
/** Compte le temps passé à écouter le morceau en cours (pas les extraits). */
function compterEcoute() {
  const maintenant = Date.now();
  const dt = dernierTic ? (maintenant - dernierTic) / 1000 : 0;
  dernierTic = maintenant;
  if (!lecture || essai || !ctx || ctx.state !== "running" || document.hidden || dt <= 0 || dt > 5) return;
  const e = lireEcoutes();
  e[lecture.cle] = (e[lecture.cle] ?? 0) + dt;
  aEcrire += dt;
  if (aEcrire >= 15) {
    aEcrire = 0;
    ecrireEcoutes();
  }
}

/** Temps d'écoute par morceau sur cet appareil, du plus écouté au moins écouté. */
export function ecoutes(): { cle: Piste; secondes: number }[] {
  return Object.entries(lireEcoutes())
    .map(([cle, secondes]) => ({ cle: cle as Piste, secondes }))
    .sort((a, b) => b.secondes - a.secondes);
}

export function effacerEcoutes() {
  ecoutesCache = {};
  aEcrire = 0;
  ecrireEcoutes();
  publier({});
}

// --- Spectre ------------------------------------------------------------------
let analyseur: AnalyserNode | null = null;
/** Remplit `t` avec le spectre du son qui sort (0 à 255) ; faux si rien ne joue. */
export function spectre(t: Uint8Array<ArrayBuffer>): boolean {
  if (!ctx || !maitre || ctx.state !== "running" || !lecture) return false;
  if (!analyseur) {
    analyseur = ctx.createAnalyser();
    analyseur.fftSize = 256;
    analyseur.smoothingTimeConstant = 0.78;
    (sourdineNoeud ?? maitre).connect(analyseur);
  }
  analyseur.getByteFrequencyData(t);
  return true;
}

/** Écoute un extrait depuis le début (null : arrête l'extrait). À appeler dans un geste. */
export function ecouter(cle: Piste | null) {
  if (cle === essai) return;
  essai = cle;
  if (cle) {
    introuvables.delete(cle);
    const c = contexte();
    if (!c) return publier({ erreur: true });
    if (maitre) maitre.gain.setValueAtTime(gainVolume(prefs().volume), c.currentTime);
    void c.resume().catch(() => {});
    appliquer(true);
    suivreEtat();
  } else {
    appliquer();
    if (!prefs().active) toutArreter();
  }
}

/** Ajoute des fichiers audio du membre ; rend les messages d'erreur éventuels. */
export async function ajouterFichiers(fichiers: File[]): Promise<string[]> {
  const erreurs: string[] = [];
  let n = etat.persos.length;
  for (const f of fichiers) {
    try {
      await ajouterPerso(f, n);
      n++;
    } catch (e) {
      erreurs.push(`${f.name} : ${e instanceof Error ? e.message : "refusé"}`);
    }
  }
  await rafraichirPersos();
  return erreurs;
}

/** Efface un fichier du membre et le retire de ses choix. */
export async function effacerFichier(id: string) {
  const cle: Piste = `perso:${id}`;
  await supprimerPerso(id);
  tampons.delete(cle);
  positions.delete(cle);
  if (essai === cle) essai = null;
  const p = prefs();
  const lieux = { ...p.lieux };
  for (const l of CLES_LIEUX) if (lieux[l] === cle) lieux[l] = LIEUX[l].defaut;
  const evenements = Object.fromEntries(Object.entries(p.evenements).filter(([, k]) => k !== cle));
  const q: PrefsMusique = { ...p, lieux, evenements, unique: p.unique === cle ? PREFS_DEFAUT.unique : p.unique, liste: p.liste.filter((k) => k !== cle) };
  ecrirePrefs(q);
  publier({ prefs: q });
  await rafraichirPersos();
  appliquer();
}

function niveauSourdine() {
  return sourdines.size ? Math.min(...sourdines.values()) : 1;
}

/** Baisse la musique tant qu'une raison est posée (mini-jeu…) ; null la retire. */
export function sourdine(raison: string, niveau: number | null) {
  if (niveau === null) sourdines.delete(raison);
  else sourdines.set(raison, niveau);
  if (ctx && sourdineNoeud) sourdineNoeud.gain.setTargetAtTime(niveauSourdine(), ctx.currentTime, 0.25);
}
