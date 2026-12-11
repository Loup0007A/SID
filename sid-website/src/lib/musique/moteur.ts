"use client";

import { MORCEAUX, type CleMorceau } from "./pistes";

/**
 * Lecteur de musique du site (Web Audio), un seul pour toutes les pages :
 * - boucles sans couture : le fichier est relancé toutes les `boucle`
 *   secondes, sa queue recouvre le début de la reprise ;
 * - fondu enchaîné quand la page change de morceau, et chaque morceau
 *   reprend là où on l'avait laissé ;
 * - rien ne se télécharge tant que la musique n'est pas activée ;
 * - coupée quand l'onglet est caché, baissée pendant les mini-jeux.
 * Réglages gardés sur l'appareil (clé sid-musique-v1).
 */

export type PrefsMusique = {
  active: boolean;
  /** 0..1 */
  volume: number;
  /** Morceaux des fêtes (Veillée pendant Noël). */
  fetes: boolean;
  /** « auto » : selon la page ; sinon toujours ce morceau. */
  morceau: "auto" | CleMorceau;
  /** Le membre a déjà répondu (activé ou refusé) : plus d'invitation. */
  choisi: boolean;
};

export type EtatMusique = {
  prefs: PrefsMusique;
  /** Morceau en cours (ou qui se charge). */
  piste: CleMorceau | null;
  /** Le son sort vraiment. */
  joue: boolean;
  /** Activée, mais le navigateur attend un premier geste pour jouer. */
  attente: boolean;
  chargement: boolean;
  erreur: boolean;
};

const CLE = "sid-musique-v1";
export const PREFS_DEFAUT: PrefsMusique = { active: false, volume: 0.5, fetes: true, morceau: "auto", choisi: false };
const FONDU = 1.4;
const AVANCE = 4;

function lirePrefs(): PrefsMusique {
  try {
    const brut = JSON.parse(localStorage.getItem(CLE) ?? "null") as Partial<PrefsMusique> | null;
    if (!brut || typeof brut !== "object") return { ...PREFS_DEFAUT };
    const p = { ...PREFS_DEFAUT, ...brut };
    p.volume = Math.min(1, Math.max(0, Number(p.volume) || 0));
    if (p.morceau !== "auto" && !(p.morceau in MORCEAUX)) p.morceau = "auto";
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
  cle: CleMorceau;
  gain: GainNode;
  tampon: AudioBuffer;
  sources: Set<AudioBufferSourceNode>;
  /** Instant (horloge audio) où la boucle n° 0 a commencé. */
  origine: number;
  prochain: number;
};

let ctx: AudioContext | null = null;
let maitre: GainNode | null = null;
let sourdineNoeud: GainNode | null = null;
let lecture: Lecture | null = null;
let voulue: CleMorceau | null = null;
let minuteur: ReturnType<typeof setInterval> | null = null;
let ecouteGestes = false;
let demarrage = 0;
const positions = new Map<CleMorceau, number>();
const tampons = new Map<CleMorceau, Promise<AudioBuffer>>();
const sourdines = new Map<string, number>();
const abonnes = new Set<() => void>();

let etat: EtatMusique = { prefs: { ...PREFS_DEFAUT }, piste: null, joue: false, attente: false, chargement: false, erreur: false };
let prefsLues = false;

function publier(patch: Partial<EtatMusique>) {
  etat = { ...etat, ...patch };
  abonnes.forEach((f) => f());
}

function prefs(): PrefsMusique {
  if (!prefsLues && typeof window !== "undefined") {
    prefsLues = true;
    etat = { ...etat, prefs: lirePrefs() };
  }
  return etat.prefs;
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

const ETAT_SERVEUR: EtatMusique = { prefs: PREFS_DEFAUT, piste: null, joue: false, attente: false, chargement: false, erreur: false };
export const etatServeur = () => ETAT_SERVEUR;

/** Volume perçu : courbe quadratique, plafonnée pour rester une musique de fond. */
const gainVolume = (v: number) => 0.9 * v * v;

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
    return ctx;
  } catch {
    return null;
  }
}

function suivreEtat() {
  const actif = prefs().active;
  const enMarche = ctx?.state === "running";
  publier({ joue: actif && enMarche && !!lecture, attente: actif && !enMarche && !document.hidden });
  if (actif && !enMarche && !document.hidden) attendreGeste();
}

/** Le navigateur ne joue qu'après un geste : le premier toucher ou clavier relance. */
function attendreGeste() {
  if (ecouteGestes) return;
  ecouteGestes = true;
  const relance = () => {
    if (!ctx || !prefs().active || document.hidden) return;
    void ctx.resume().then(() => {
      if (ctx?.state !== "running") return;
      ecouteGestes = false;
      for (const t of TYPES) window.removeEventListener(t, relance, true);
    });
  };
  const TYPES = ["pointerdown", "pointerup", "keydown", "touchend", "click"] as const;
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
  } else if (prefs().active) {
    void ctx.resume().then(() => {
      if (!ctx || !maitre) return;
      maitre.gain.cancelScheduledValues(ctx.currentTime);
      maitre.gain.setTargetAtTime(gainVolume(prefs().volume), ctx.currentTime, 0.3);
    });
  }
}

function charger(cle: CleMorceau): Promise<AudioBuffer> {
  const deja = tampons.get(cle);
  if (deja) return deja;
  const c = contexte();
  if (!c) return Promise.reject(new Error("Pas de son"));
  const p = fetch(MORCEAUX[cle].fichier)
    .then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.arrayBuffer();
    })
    .then((b) => new Promise<AudioBuffer>((ok, ko) => c.decodeAudioData(b, ok, ko)));
  p.catch(() => tampons.delete(cle));
  tampons.set(cle, p);
  // Deux morceaux décodés au plus en mémoire (environ 16 Mo chacun).
  for (const k of [...tampons.keys()]) if (tampons.size > 2 && k !== cle && k !== lecture?.cle) tampons.delete(k);
  return p;
}

function planifier() {
  if (!ctx || !lecture) return;
  const l = lecture;
  const boucle = MORCEAUX[l.cle].boucle;
  while (l.prochain < ctx.currentTime + AVANCE) {
    const s = ctx.createBufferSource();
    s.buffer = l.tampon;
    s.connect(l.gain);
    s.onended = () => {
      l.sources.delete(s);
      s.disconnect();
    };
    s.start(Math.max(l.prochain, ctx.currentTime));
    l.sources.add(s);
    l.prochain += boucle;
  }
}

function arreter(l: Lecture, fondu = FONDU) {
  if (!ctx) return;
  const t = ctx.currentTime;
  const boucle = MORCEAUX[l.cle].boucle;
  positions.set(l.cle, (((t - l.origine) % boucle) + boucle) % boucle);
  l.gain.gain.cancelScheduledValues(t);
  l.gain.gain.setValueAtTime(l.gain.gain.value, t);
  l.gain.gain.linearRampToValueAtTime(0, t + fondu);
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

async function demarrer(cle: CleMorceau) {
  const c = contexte();
  if (!c || !sourdineNoeud) return publier({ erreur: true });
  if (lecture?.cle === cle) {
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
    if (n === demarrage) publier({ chargement: false, erreur: true });
    return;
  }
  // Entre-temps : autre page, musique coupée ?
  if (n !== demarrage || voulue !== cle || !prefs().active) return;
  if (lecture) arreter(lecture);
  const gain = c.createGain();
  gain.connect(sourdineNoeud);
  const t = c.currentTime + 0.06;
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(1, t + FONDU);
  const boucle = MORCEAUX[cle].boucle;
  const depart = Math.min(positions.get(cle) ?? 0, boucle - 0.5);
  const s = c.createBufferSource();
  s.buffer = tampon;
  s.connect(gain);
  s.start(t, depart);
  const l: Lecture = { cle, gain, tampon, sources: new Set([s]), origine: t - depart, prochain: t - depart + boucle };
  s.onended = () => {
    l.sources.delete(s);
    s.disconnect();
  };
  lecture = l;
  planifier();
  if (!minuteur) minuteur = setInterval(planifier, 500);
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
        if (!prefs().active && c.state === "running") void c.suspend();
      },
      (FONDU + 0.3) * 1000,
    );
  publier({ joue: false, attente: false, chargement: false });
}

/** La page indique son morceau (null : pas de musique ici). */
export function choisirMorceau(cle: CleMorceau | null) {
  const p = prefs();
  voulue = cle && p.morceau !== "auto" ? p.morceau : cle;
  if (!p.active) return publier({ piste: voulue });
  if (!voulue) return toutArreter();
  const c = contexte();
  if (c && c.state !== "running" && !document.hidden) void c.resume().catch(() => {});
  void demarrer(voulue);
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
    if (voulue) void demarrer(voulue);
    suivreEtat();
  } else {
    toutArreter();
  }
}

export function reglerMusique(patch: Partial<Omit<PrefsMusique, "active">>) {
  const p = { ...prefs(), ...patch, choisi: true };
  ecrirePrefs(p);
  publier({ prefs: p });
  if (patch.volume !== undefined && ctx && maitre && !document.hidden) maitre.gain.setTargetAtTime(gainVolume(p.volume), ctx.currentTime, 0.05);
}

/** Écarte l'invitation sans activer la musique. */
export function refuserMusique() {
  reglerMusique({});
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
