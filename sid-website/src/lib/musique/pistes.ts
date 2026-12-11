/**
 * Les musiques du Dossier Central : compositions originales, rendues par
 * scripts/musique (domaine public, CC0). Chaque fichier contient une boucle
 * suivie de sa queue ; `boucle` est la durée exacte de la boucle (mesures ×
 * temps × 60 / tempo), le lecteur relance le fichier à ce rythme.
 */

export type CleMorceau = "filature" | "planque" | "bossa" | "brume" | "veillee" | "neige" | "salle-de-jeux" | "poursuite" | "declassifie";

export type Morceau = { titre: string; style: string; fichier: string; boucle: number; fetes?: boolean };

/** Dans l'ordre d'affichage. */
export const MORCEAUX: Record<CleMorceau, Morceau> = {
  filature: { titre: "Filature", style: "Jazz feutré, vibraphone et balais", fichier: "/musique/filature.v1.mp3", boucle: (16 * 4 * 60) / 88 },
  planque: { titre: "Planque", style: "Lo-fi au calme, piano électrique et vinyle", fichier: "/musique/planque.v1.mp3", boucle: (16 * 4 * 60) / 78 },
  bossa: { titre: "Bossa du quai", style: "Bossa nova, guitare et flûte", fichier: "/musique/bossa.v1.mp3", boucle: (16 * 4 * 60) / 136 },
  brume: { titre: "Brume", style: "Nappes et piano feutré, sans percussion", fichier: "/musique/brume.v1.mp3", boucle: (12 * 4 * 60) / 64 },
  veillee: { titre: "Veillée", style: "Valse de Noël, célesta et grelots", fichier: "/musique/veillee.v1.mp3", boucle: (32 * 3 * 60) / 138, fetes: true },
  neige: { titre: "Boîte à neige", style: "Berceuse de Noël, boîte à musique", fichier: "/musique/neige.v1.mp3", boucle: (16 * 6 * 60) / 180, fetes: true },
  "salle-de-jeux": { titre: "Salle de jeux", style: "8 bits adouci, joyeux", fichier: "/musique/salle-de-jeux.v1.mp3", boucle: (16 * 4 * 60) / 124 },
  poursuite: { titre: "Poursuite", style: "Action d'espionnage, guitare et cuivres", fichier: "/musique/poursuite.v1.mp3", boucle: (16 * 4 * 60) / 148 },
  declassifie: { titre: "Déclassifié", style: "Cinéma, cordes et tambours", fichier: "/musique/declassifie.v1.mp3", boucle: (16 * 4 * 60) / 100 },
};

export const CLES_MORCEAUX = Object.keys(MORCEAUX) as CleMorceau[];
export const estMorceau = (v: unknown): v is CleMorceau => typeof v === "string" && v in MORCEAUX;

export type Lieu = "central" | "fetes" | "jeux" | "recap";

export const LIEUX: Record<Lieu, { nom: string; aide: string; defaut: CleMorceau }> = {
  central: { nom: "Dossier Central", aide: "Toutes les pages, en temps normal", defaut: "filature" },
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
  return noel ? "fetes" : "central";
}
