/**
 * Les musiques du Dossier Central : compositions originales, rendues par
 * scripts/musique (domaine public, CC0). Chaque fichier contient une boucle
 * suivie de sa queue ; `boucle` est la durée exacte de la boucle (mesures ×
 * temps × 60 / tempo), le lecteur relance le fichier à ce rythme.
 * S'y ajoutent les morceaux du membre (« perso:<id> »), gardés sur son appareil.
 */

export type Genre = "ambiance" | "fetes" | "jeux" | "tension";

export const GENRES: Record<Genre, string> = {
  ambiance: "Ambiances",
  tension: "Tension, façon bande originale",
  jeux: "Jeux",
  fetes: "Fêtes",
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
  | "neige";

export type Morceau = { titre: string; style: string; genre: Genre; fichier: string; boucle: number };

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
  veillee: { titre: "Veillée", style: "Valse de Noël, célesta et grelots", genre: "fetes", fichier: "/musique/veillee.v1.mp3", boucle: (32 * 3 * 60) / 138 },
  neige: { titre: "Boîte à neige", style: "Berceuse de Noël, boîte à musique", genre: "fetes", fichier: "/musique/neige.v1.mp3", boucle: (16 * 6 * 60) / 180 },
};

export const CLES_MORCEAUX = Object.keys(MORCEAUX) as CleMorceau[];
export const estMorceau = (v: unknown): v is CleMorceau => typeof v === "string" && v in MORCEAUX;

/** Un morceau du site ou un fichier du membre. */
export type Piste = CleMorceau | `perso:${string}`;
export const estPerso = (v: unknown): v is `perso:${string}` => typeof v === "string" && v.startsWith("perso:") && v.length > 6;
export const estPiste = (v: unknown): v is Piste => estMorceau(v) || estPerso(v);

export type Lieu = "central" | "missions" | "fetes" | "jeux" | "recap";

export const LIEUX: Record<Lieu, { nom: string; aide: string; defaut: CleMorceau }> = {
  central: { nom: "Dossier Central", aide: "Toutes les pages, en temps normal", defaut: "filature" },
  missions: { nom: "Missions et carte", aide: "Missions, carte du monde", defaut: "infiltration" },
  fetes: { nom: "Pendant les fêtes", aide: "Tout le site quand Noël est affiché, et le calendrier de l'avent", defaut: "veillee" },
  jeux: { nom: "Mini-jeux", aide: "Roue, défis, simulations, calendrier hors Noël", defaut: "salle-de-jeux" },
  recap: { nom: "Récap de l'année", aide: "Le dossier déclassifié", defaut: "declassifie" },
};

export const CLES_LIEUX = Object.keys(LIEUX) as Lieu[];

/** L'endroit d'une page ; `noel` : Noël affiché et musique des fêtes acceptée. */
export function lieuPour(chemin: string, noel: boolean): Lieu {
  if (chemin.startsWith("/dashboard/recap")) return "recap";
  if (chemin.startsWith("/dashboard/avent")) return noel ? "fetes" : "jeux";
  if (/^\/dashboard\/(defis|roue|simulations)(\/|$)/.test(chemin)) return "jeux";
  if (/^\/dashboard\/(quests|map)(\/|$)/.test(chemin)) return "missions";
  return noel ? "fetes" : "central";
}
