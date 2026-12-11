/**
 * Les musiques du Dossier Central : compositions originales, rendues par
 * scripts/musique (domaine public, CC0). Chaque fichier contient une boucle
 * suivie de sa queue ; `boucle` est la durée exacte de la boucle (mesures ×
 * temps × 60 / tempo), le lecteur relance le fichier à ce rythme.
 */

export type CleMorceau = "filature" | "veillee" | "salle-de-jeux" | "declassifie";

export type Morceau = { titre: string; lieu: string; fichier: string; boucle: number };

export const MORCEAUX: Record<CleMorceau, Morceau> = {
  filature: { titre: "Filature", lieu: "Le Dossier Central, en temps normal", fichier: "/musique/filature.v1.mp3", boucle: (16 * 4 * 60) / 88 },
  veillee: { titre: "Veillée", lieu: "Tout le site pendant Noël, et le calendrier de l'avent", fichier: "/musique/veillee.v1.mp3", boucle: (32 * 3 * 60) / 138 },
  "salle-de-jeux": { titre: "Salle de jeux", lieu: "Roue, défis, simulations et calendrier hors Noël", fichier: "/musique/salle-de-jeux.v1.mp3", boucle: (16 * 4 * 60) / 124 },
  declassifie: { titre: "Déclassifié", lieu: "Le récap de l'année", fichier: "/musique/declassifie.v1.mp3", boucle: (16 * 4 * 60) / 100 },
};

export const CLES_MORCEAUX = Object.keys(MORCEAUX) as CleMorceau[];

/** Le morceau d'une page ; `noel` : Noël affiché et musique des fêtes acceptée. */
export function morceauPour(chemin: string, noel: boolean): CleMorceau {
  if (chemin.startsWith("/dashboard/recap")) return "declassifie";
  if (chemin.startsWith("/dashboard/avent")) return noel ? "veillee" : "salle-de-jeux";
  if (/^\/dashboard\/(defis|roue|simulations)(\/|$)/.test(chemin)) return "salle-de-jeux";
  return noel ? "veillee" : "filature";
}
