/**
 * Les musiques du Dossier Central : compositions originales, rendues par
 * scripts/musique (domaine public, CC0). Chaque fichier contient une boucle
 * suivie de sa queue ; `boucle` est la durée exacte de la boucle (mesures ×
 * temps × 60 / tempo), le lecteur relance le fichier à ce rythme.
 * S'y ajoutent les morceaux du membre (« perso:<id> »), gardés sur son appareil.
 * Chaque événement a son morceau, joué en priorité pendant qu'il est affiché
 * (Lot 116) ; tous restent au choix toute l'année.
 */
import { EVENTS, EVENT_ORDER, type EventKey } from "@/lib/events";

export type Genre = "ambiance" | "fetes" | "jeux" | "tension";

export const GENRES: Record<Genre, string> = {
  ambiance: "Ambiances",
  tension: "Tension, façon bande originale",
  jeux: "Jeux",
  fetes: "Événements",
};
export const ORDRE_GENRES: Genre[] = ["ambiance", "tension", "jeux", "fetes"];

export type CleMorceau =
  | "filature"
  | "planque"
  | "bossa"
  | "brume"
  | "infiltration"
  | "neon"
  | "rebours"
  | "assaut"
  | "chambre-forte"
  | "declassifie"
  | "salle-de-jeux"
  | "poursuite"
  | "veillee"
  | "neige"
  | "roseraie"
  | "brasombre"
  | "farce"
  | "cloches"
  | "muguet"
  | "scene"
  | "defile"
  | "manoir"
  | "bleuets"
  | "proclamation";

/** `evenement` : l'événement pour lequel le morceau a été écrit. */
export type Morceau = { titre: string; style: string; genre: Genre; fichier: string; boucle: number; evenement?: string };

/** Dans l'ordre d'affichage. */
export const MORCEAUX: Record<CleMorceau, Morceau> = {
  filature: { titre: "Filature", style: "Jazz feutré, vibraphone et balais", genre: "ambiance", fichier: "/musique/filature.v1.mp3", boucle: (16 * 4 * 60) / 88 },
  planque: { titre: "Planque", style: "Lo-fi au calme, piano électrique et vinyle", genre: "ambiance", fichier: "/musique/planque.v1.mp3", boucle: (16 * 4 * 60) / 78 },
  bossa: { titre: "Bossa du quai", style: "Bossa nova, guitare et flûte", genre: "ambiance", fichier: "/musique/bossa.v1.mp3", boucle: (16 * 4 * 60) / 136 },
  brume: { titre: "Brume", style: "Nappes et piano feutré, sans percussion", genre: "ambiance", fichier: "/musique/brume.v1.mp3", boucle: (12 * 4 * 60) / 64 },
  infiltration: { titre: "Infiltration", style: "Pulsation sourde, chœur et cuivres graves", genre: "tension", fichier: "/musique/infiltration.v1.mp3", boucle: (16 * 4 * 60) / 96 },
  neon: { titre: "Néon", style: "Synthwave nocturne, arpèges et grosse caisse", genre: "tension", fichier: "/musique/neon.v1.mp3", boucle: (16 * 4 * 60) / 104 },
  rebours: { titre: "Compte à rebours", style: "Minuterie, cordes coupées, montées", genre: "tension", fichier: "/musique/rebours.v1.mp3", boucle: (16 * 4 * 60) / 126 },
  assaut: { titre: "Dernier assaut", style: "Bataille : tambours, cordes au galop, chœur", genre: "tension", fichier: "/musique/assaut.v1.mp3", boucle: (16 * 4 * 60) / 144 },
  "chambre-forte": { titre: "Chambre forte", style: "Lent et lourd : battements, cuivres saturés", genre: "tension", fichier: "/musique/chambre-forte.v1.mp3", boucle: (12 * 4 * 60) / 70 },
  declassifie: { titre: "Déclassifié", style: "Cinéma, cordes et tambours", genre: "tension", fichier: "/musique/declassifie.v1.mp3", boucle: (16 * 4 * 60) / 100 },
  "salle-de-jeux": { titre: "Salle de jeux", style: "8 bits adouci, joyeux", genre: "jeux", fichier: "/musique/salle-de-jeux.v1.mp3", boucle: (16 * 4 * 60) / 124 },
  poursuite: { titre: "Poursuite", style: "Action d'espionnage, guitare et cuivres", genre: "jeux", fichier: "/musique/poursuite.v1.mp3", boucle: (16 * 4 * 60) / 148 },
  roseraie: { titre: "Roseraie", style: "Ballade, flûte et piano électrique", genre: "fetes", evenement: "Saint-Valentin", fichier: "/musique/roseraie.v1.mp3", boucle: (12 * 4 * 60) / 72 },
  brasombre: { titre: "Brasombre", style: "Chasse épique : cors, galop, tambours", genre: "fetes", evenement: "Grande Chasse", fichier: "/musique/brasombre.v1.mp3", boucle: (24 * 6 * 60) / 264 },
  farce: { titre: "Farce sous-marine", style: "Xylophone, bulles et sifflet à coulisse", genre: "fetes", evenement: "Poisson d'avril", fichier: "/musique/farce.v1.mp3", boucle: (16 * 4 * 60) / 112 },
  cloches: { titre: "Les cloches reviennent", style: "Printemps : harpe, flûte, cloches et oiseaux", genre: "fetes", evenement: "Pâques", fichier: "/musique/cloches.v1.mp3", boucle: (16 * 4 * 60) / 92 },
  muguet: { titre: "Brin de muguet", style: "Valse lente, guitare et clochettes", genre: "fetes", evenement: "1er mai", fichier: "/musique/muguet.v1.mp3", boucle: (24 * 3 * 60) / 108 },
  scene: { titre: "Scène ouverte", style: "Funk : basse, guitare, cuivres", genre: "fetes", evenement: "Fête de la musique", fichier: "/musique/scene.v1.mp3", boucle: (16 * 4 * 60) / 116 },
  defile: { titre: "Défilé", style: "Fanfare, tambours et feux d'artifice", genre: "fetes", evenement: "14 juillet", fichier: "/musique/defile.v1.mp3", boucle: (16 * 4 * 60) / 116 },
  manoir: { titre: "Bal du manoir", style: "Valse macabre : xylophone, clavecin, thérémine", genre: "fetes", evenement: "Halloween", fichier: "/musique/manoir.v1.mp3", boucle: (32 * 3 * 60) / 144 },
  bleuets: { titre: "Bleuets", style: "Recueilli : cor, cordes, sonnerie lointaine", genre: "fetes", evenement: "11 novembre", fichier: "/musique/bleuets.v1.mp3", boucle: (12 * 4 * 60) / 66 },
  veillee: { titre: "Veillée", style: "Valse de Noël, célesta et grelots", genre: "fetes", evenement: "Noël", fichier: "/musique/veillee.v1.mp3", boucle: (32 * 3 * 60) / 138 },
  neige: { titre: "Boîte à neige", style: "Berceuse de Noël, boîte à musique", genre: "fetes", evenement: "Noël", fichier: "/musique/neige.v1.mp3", boucle: (16 * 6 * 60) / 180 },
  proclamation: { titre: "Proclamation", style: "Apparat : trompettes, orgue, timbales", genre: "fetes", evenement: "Élection", fichier: "/musique/proclamation.v1.mp3", boucle: (16 * 4 * 60) / 92 },
};

export const CLES_MORCEAUX = Object.keys(MORCEAUX) as CleMorceau[];
export const estMorceau = (v: unknown): v is CleMorceau => typeof v === "string" && v in MORCEAUX;

/** Un morceau du site ou un fichier du membre. */
export type Piste = CleMorceau | `perso:${string}`;
export const estPerso = (v: unknown): v is `perso:${string}` => typeof v === "string" && v.startsWith("perso:") && v.length > 6;
export const estPiste = (v: unknown): v is Piste => estMorceau(v) || estPerso(v);

/** L'événement affiché (html[data-theme]) ; l'élection prise par la force a sa variante. */
export type Evenement = EventKey | "election_force";

/** Le morceau de chaque événement, par défaut. */
export const MUSIQUE_EVENEMENT: Record<Evenement, CleMorceau> = {
  saint_valentin: "roseraie",
  grande_chasse: "brasombre",
  poisson_avril: "farce",
  paques: "cloches",
  premier_mai: "muguet",
  fete_musique: "scene",
  quatorze_juillet: "defile",
  halloween: "manoir",
  armistice: "bleuets",
  noel: "veillee",
  election: "proclamation",
  election_force: "assaut",
};

export const estEvenement = (v: unknown): v is Evenement => typeof v === "string" && v in MUSIQUE_EVENEMENT;
export const nomEvenement = (e: Evenement) => (e === "election_force" ? "Élection par la force" : EVENTS[e].name);
export const periodeEvenement = (e: Evenement) => (e === "election" || e === "election_force" ? "pendant l'élection" : EVENTS[e].period);
/** Dans l'ordre de l'année ; la variante « par la force » n'est montrée que pendant qu'elle est affichée. */
export const ORDRE_EVENEMENTS: Evenement[] = EVENT_ORDER;

/** « fetes » : un événement est affiché et sa musique passe en priorité. */
export type Lieu = "central" | "missions" | "fetes" | "jeux" | "recap";
export type LieuChoix = Exclude<Lieu, "fetes">;

export const LIEUX: Record<LieuChoix, { nom: string; aide: string; defaut: CleMorceau }> = {
  central: { nom: "Dossier Central", aide: "Toutes les pages, en temps normal", defaut: "filature" },
  missions: { nom: "Missions et carte", aide: "Missions, carte du monde", defaut: "infiltration" },
  jeux: { nom: "Mini-jeux", aide: "Roue, défis, simulations, calendrier hors Noël", defaut: "salle-de-jeux" },
  recap: { nom: "Récap de l'année", aide: "Le dossier déclassifié", defaut: "declassifie" },
};

export const CLES_LIEUX = Object.keys(LIEUX) as LieuChoix[];

/**
 * L'endroit d'une page. `evenement` : l'événement affiché, si sa musique passe
 * en priorité ; il l'emporte partout sauf dans les mini-jeux et le récap.
 */
export function lieuPour(chemin: string, evenement: Evenement | null): Lieu {
  if (chemin.startsWith("/dashboard/recap")) return "recap";
  if (chemin.startsWith("/dashboard/avent")) return evenement === "noel" ? "fetes" : "jeux";
  if (/^\/dashboard\/(defis|roue|simulations)(\/|$)/.test(chemin)) return "jeux";
  if (evenement) return "fetes";
  if (/^\/dashboard\/(quests|map)(\/|$)/.test(chemin)) return "missions";
  return "central";
}
