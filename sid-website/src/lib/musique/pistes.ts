/**
 * Les musiques du Dossier Central : compositions originales, rendues par
 * scripts/musique (domaine public, CC0), avec des notes enregistrées de
 * Versilian Studios (VSCO-2 CE et VCSL, CC0) pour les instruments acoustiques. Chaque fichier contient une boucle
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
  | "proclamation"
  | "lettre"
  | "slow"
  | "traque"
  | "trompes"
  | "abysses"
  | "canular"
  | "oeufs"
  | "carillon"
  | "sous-bois"
  | "pique-nique"
  | "minuit"
  | "kiosque"
  | "guinguette"
  | "pompiers"
  | "bouquet"
  | "citrouilles"
  | "cimetiere"
  | "chauves-souris"
  | "lettres"
  | "aube"
  | "traineau"
  | "village"
  | "campagne"
  | "depouillement"
  | "couvre-feu"
  | "loi-martiale";

export type Morceau = { titre: string; style: string; genre: Genre; fichier: string; boucle: number };

/** Dans l'ordre d'affichage. */
export const MORCEAUX: Record<CleMorceau, Morceau> = {
  filature: { titre: "Filature", style: "Jazz feutré, vibraphone et balais", genre: "ambiance", fichier: "/musique/filature.v6.mp3", boucle: (16 * 4 * 60) / 88 },
  planque: { titre: "Planque", style: "Lo-fi : trompette bouchée, basse ronde, vinyle", genre: "ambiance", fichier: "/musique/planque.v6.mp3", boucle: (16 * 4 * 60) / 78 },
  bossa: { titre: "Bossa du quai", style: "Bossa nova, guitare et flûte", genre: "ambiance", fichier: "/musique/bossa.v6.mp3", boucle: (16 * 4 * 60) / 136 },
  brume: { titre: "Brume", style: "Nappes, piano feutré, sous-grave de cathédrale", genre: "ambiance", fichier: "/musique/brume.v6.mp3", boucle: (12 * 4 * 60) / 64 },
  infiltration: { titre: "Infiltration", style: "Basse 808, chœur et cuivres graves", genre: "tension", fichier: "/musique/infiltration.v6.mp3", boucle: (16 * 4 * 60) / 96 },
  neon: { titre: "Néon", style: "Synthwave : basse en octaves, arpèges, bande", genre: "tension", fichier: "/musique/neon.v6.mp3", boucle: (16 * 4 * 60) / 104 },
  rebours: { titre: "Compte à rebours", style: "Minuterie, basse en doubles croches, montées", genre: "tension", fichier: "/musique/rebours.v6.mp3", boucle: (16 * 4 * 60) / 126 },
  assaut: { titre: "Dernier assaut", style: "Bataille : tambours, cordes au galop, chœur", genre: "tension", fichier: "/musique/assaut.v6.mp3", boucle: (16 * 4 * 60) / 144 },
  "chambre-forte": { titre: "Chambre forte", style: "Lent et lourd : basse reese, battements, cuivres", genre: "tension", fichier: "/musique/chambre-forte.v6.mp3", boucle: (12 * 4 * 60) / 70 },
  "couvre-feu": { titre: "Couvre-feu", style: "Industriel : basse reese, sirène, métal", genre: "tension", fichier: "/musique/couvre-feu.v6.mp3", boucle: (16 * 4 * 60) / 92 },
  "loi-martiale": { titre: "Loi martiale", style: "Marche lente, tambours et cuivres", genre: "tension", fichier: "/musique/loi-martiale.v6.mp3", boucle: (12 * 4 * 60) / 84 },
  declassifie: { titre: "Déclassifié", style: "Cinéma, cordes et tambours", genre: "tension", fichier: "/musique/declassifie.v6.mp3", boucle: (16 * 4 * 60) / 100 },
  "salle-de-jeux": { titre: "Salle de jeux", style: "8 bits adouci, joyeux", genre: "jeux", fichier: "/musique/salle-de-jeux.v6.mp3", boucle: (16 * 4 * 60) / 124 },
  poursuite: { titre: "Poursuite", style: "Action d'espionnage, guitare et cuivres", genre: "jeux", fichier: "/musique/poursuite.v6.mp3", boucle: (16 * 4 * 60) / 148 },
  lettre: { titre: "Lettre d'amour", style: "Valse musette, accordéon", genre: "fetes", fichier: "/musique/lettre.v6.mp3", boucle: (32 * 3 * 60) / 168 },
  slow: { titre: "Slow du bal", style: "Doo-wop en triolets, saxophone, comme à la radio", genre: "fetes", fichier: "/musique/slow.v6.mp3", boucle: (12 * 4 * 60) / 64 },
  traque: { titre: "Traque", style: "Pistage : cordes, tambours, flûte", genre: "fetes", fichier: "/musique/traque.v6.mp3", boucle: (16 * 4 * 60) / 92 },
  trompes: { titre: "Retour de chasse", style: "Trompes en 6/8, tuba, en plein air", genre: "fetes", fichier: "/musique/trompes.v6.mp3", boucle: (24 * 6 * 60) / 300 },
  abysses: { titre: "Abysses", style: "Rêverie sous-marine, vibraphone et baleine", genre: "fetes", fichier: "/musique/abysses.v6.mp3", boucle: (12 * 4 * 60) / 70 },
  canular: { titre: "Canular", style: "Ragtime : piano bastringue, tuba, 78 tours", genre: "fetes", fichier: "/musique/canular.v6.mp3", boucle: (16 * 4 * 60) / 108 },
  oeufs: { titre: "Chasse aux œufs", style: "Pizzicati, clarinette et flûte", genre: "fetes", fichier: "/musique/oeufs.v6.mp3", boucle: (16 * 4 * 60) / 104 },
  carillon: { titre: "Carillon de printemps", style: "Cantique : cloches, pédale d'orgue, harpe", genre: "fetes", fichier: "/musique/carillon.v6.mp3", boucle: (16 * 3 * 60) / 84 },
  "sous-bois": { titre: "Sous-bois", style: "Matin en forêt : ocarina, piano, oiseaux", genre: "fetes", fichier: "/musique/sous-bois.v6.mp3", boucle: (12 * 4 * 60) / 66 },
  "pique-nique": { titre: "Pique-nique", style: "Folk : guitare, mandoline, harmonica", genre: "fetes", fichier: "/musique/pique-nique.v6.mp3", boucle: (16 * 4 * 60) / 120 },
  minuit: { titre: "Électro de minuit", style: "House : basse de synthé, orgue, supersaw", genre: "fetes", fichier: "/musique/minuit.v6.mp3", boucle: (16 * 4 * 60) / 124 },
  kiosque: { titre: "Rock du kiosque", style: "Rock : guitares saturées, batterie", genre: "fetes", fichier: "/musique/kiosque.v6.mp3", boucle: (16 * 4 * 60) / 140 },
  guinguette: { titre: "Guinguette", style: "Swing manouche : violon, guitare à la pompe", genre: "fetes", fichier: "/musique/guinguette.v6.mp3", boucle: (24 * 4 * 60) / 160 },
  pompiers: { titre: "Bal des pompiers", style: "Polka : accordéon, tuba, caisse claire", genre: "fetes", fichier: "/musique/pompiers.v6.mp3", boucle: (16 * 4 * 60) / 120 },
  bouquet: { titre: "Bouquet final", style: "Orchestre, chœur et feux d'artifice", genre: "fetes", fichier: "/musique/bouquet.v6.mp3", boucle: (16 * 4 * 60) / 100 },
  citrouilles: { titre: "Citrouilles", style: "Swing qui fait peur : orgue, thérémine", genre: "fetes", fichier: "/musique/citrouilles.v6.mp3", boucle: (16 * 4 * 60) / 132 },
  cimetiere: { titre: "Cimetière", style: "Bourdon grave, chœur, boîte à musique", genre: "fetes", fichier: "/musique/cimetiere.v6.mp3", boucle: (10 * 4 * 60) / 60 },
  "chauves-souris": { titre: "Chauves-souris", style: "8 bits qui file", genre: "fetes", fichier: "/musique/chauves-souris.v6.mp3", boucle: (24 * 4 * 60) / 150 },
  lettres: { titre: "Lettres du front", style: "Piano, violoncelle, contrebasse à l'archet", genre: "fetes", fichier: "/musique/lettres.v6.mp3", boucle: (16 * 3 * 60) / 72 },
  aube: { titre: "Aube de la paix", style: "Lent crescendo : cor, cordes, harpe", genre: "fetes", fichier: "/musique/aube.v6.mp3", boucle: (12 * 4 * 60) / 76 },
  traineau: { titre: "Traîneau", style: "Swing de big band et grelots", genre: "fetes", fichier: "/musique/traineau.v6.mp3", boucle: (24 * 4 * 60) / 168 },
  village: { titre: "Village sous la neige", style: "Cantique : violon, chœur, orgue, cloches", genre: "fetes", fichier: "/musique/village.v6.mp3", boucle: (12 * 4 * 60) / 72 },
  campagne: { titre: "Campagne électorale", style: "Jingle de meeting : cuivres, basse", genre: "fetes", fichier: "/musique/campagne.v6.mp3", boucle: (16 * 4 * 60) / 120 },
  depouillement: { titre: "Dépouillement", style: "L'attente : horloge, basse 808, pizzicati", genre: "fetes", fichier: "/musique/depouillement.v6.mp3", boucle: (16 * 4 * 60) / 100 },
  roseraie: { titre: "Roseraie", style: "Ballade : saxophone et piano électrique", genre: "fetes", fichier: "/musique/roseraie.v6.mp3", boucle: (12 * 4 * 60) / 72 },
  brasombre: { titre: "Brasombre", style: "Chasse épique : cors, galop, tambours", genre: "fetes", fichier: "/musique/brasombre.v6.mp3", boucle: (24 * 6 * 60) / 264 },
  farce: { titre: "Farce sous-marine", style: "Xylophone, steel drum, tuba et bulles", genre: "fetes", fichier: "/musique/farce.v6.mp3", boucle: (16 * 4 * 60) / 112 },
  cloches: { titre: "Les cloches reviennent", style: "Printemps : hautbois, harpe, cloches, oiseaux", genre: "fetes", fichier: "/musique/cloches.v6.mp3", boucle: (16 * 4 * 60) / 92 },
  muguet: { titre: "Brin de muguet", style: "Valse lente sifflée, guitare et clochettes", genre: "fetes", fichier: "/musique/muguet.v6.mp3", boucle: (24 * 3 * 60) / 108 },
  scene: { titre: "Scène ouverte", style: "Funk : basse slap, guitare, cuivres", genre: "fetes", fichier: "/musique/scene.v6.mp3", boucle: (16 * 4 * 60) / 116 },
  defile: { titre: "Défilé", style: "Fanfare, tambours et feux d'artifice", genre: "fetes", fichier: "/musique/defile.v6.mp3", boucle: (16 * 4 * 60) / 116 },
  manoir: { titre: "Bal du manoir", style: "Valse macabre : xylophone, clavecin, thérémine", genre: "fetes", fichier: "/musique/manoir.v6.mp3", boucle: (32 * 3 * 60) / 144 },
  bleuets: { titre: "Bleuets", style: "Recueilli : cor, cordes, sonnerie lointaine", genre: "fetes", fichier: "/musique/bleuets.v6.mp3", boucle: (12 * 4 * 60) / 66 },
  veillee: { titre: "Veillée", style: "Valse de Noël, célesta et grelots", genre: "fetes", fichier: "/musique/veillee.v6.mp3", boucle: (32 * 3 * 60) / 138 },
  neige: { titre: "Boîte à neige", style: "Berceuse de Noël, boîte à musique", genre: "fetes", fichier: "/musique/neige.v6.mp3", boucle: (16 * 6 * 60) / 180 },
  proclamation: { titre: "Proclamation", style: "Apparat : trompettes, orgue, timbales", genre: "fetes", fichier: "/musique/proclamation.v6.mp3", boucle: (16 * 4 * 60) / 92 },
};

export const CLES_MORCEAUX = Object.keys(MORCEAUX) as CleMorceau[];
export const estMorceau = (v: unknown): v is CleMorceau => typeof v === "string" && v in MORCEAUX;

/** Un morceau du site ou un fichier du membre. */
export type Piste = CleMorceau | `perso:${string}`;
export const estPerso = (v: unknown): v is `perso:${string}` => typeof v === "string" && v.startsWith("perso:") && v.length > 6;
export const estPiste = (v: unknown): v is Piste => estMorceau(v) || estPerso(v);

/** L'événement affiché (html[data-theme]) ; l'élection prise par la force a sa variante. */
export type Evenement = EventKey | "election_force";

/** Les morceaux de chaque événement (le premier est le sien d'origine). */
export const MUSIQUES_EVENEMENT: Record<Evenement, CleMorceau[]> = {
  saint_valentin: ["roseraie", "lettre", "slow"],
  grande_chasse: ["brasombre", "traque", "trompes"],
  poisson_avril: ["farce", "abysses", "canular"],
  paques: ["cloches", "oeufs", "carillon"],
  premier_mai: ["muguet", "sous-bois", "pique-nique"],
  fete_musique: ["scene", "minuit", "kiosque", "guinguette"],
  quatorze_juillet: ["defile", "pompiers", "bouquet"],
  halloween: ["manoir", "citrouilles", "cimetiere", "chauves-souris"],
  armistice: ["bleuets", "lettres", "aube"],
  noel: ["veillee", "neige", "traineau", "village"],
  election: ["proclamation", "campagne", "depouillement"],
  election_force: ["assaut", "couvre-feu", "loi-martiale"],
};

export const estEvenement = (v: unknown): v is Evenement => typeof v === "string" && v in MUSIQUES_EVENEMENT;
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
