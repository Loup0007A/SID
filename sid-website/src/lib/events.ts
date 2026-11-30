import type { IconName } from "@/components/icons/sidIcons";
/**
 * Les événements du S.I.D. : même clé que le réglage d'affichage en base
 * (site_decor / set_site_decor, Modération → Affichage événementiel) et que
 * la colonne `event` des titres.
 */
export type EventKey =
  | "halloween"
  | "noel"
  | "saint_valentin"
  | "poisson_avril"
  | "paques"
  | "premier_mai"
  | "fete_musique"
  | "quatorze_juillet"
  | "armistice"
  | "grande_chasse"
  | "election";

export type EventInfo = {
  key: EventKey;
  name: string;
  emoji: string;
  icon: IconName;
  /** Période automatique, en clair. */
  period: string;
  /** Couleur du libellé « affiché en ce moment » (Modération). */
  color: string;
  /** Ce qui s'affiche, pour la Modération. */
  description: string;
};

export const EVENT_LIST: EventInfo[] = [
  {
    key: "saint_valentin",
    name: "Saint-Valentin",
    emoji: "💘",
    icon: "heartArrow",
    period: "du 10 au 14 février",
    color: "#ff7aa8",
    description:
      "Dossier : roseraie au soir (lumières floues, pétales de rose qui tombent), cœurs qui montent, guirlande de cœurs, Cupidon qui passe, lettre d'amour du pied de page. Carte et wiki : guirlande de cœurs, Cupidon, cœurs sur les vagues.",
  },
  {
    key: "poisson_avril",
    name: "Poisson d'avril",
    emoji: "🐟",
    icon: "fish",
    period: "le 1er avril",
    color: "#7fd8ff",
    description:
      "Dossier : sous la mer (rayons de soleil, algues, banc de poissons), bulles qui montent, poissons en papier qui nagent, guirlande de poissons, un poisson collé sur le « S.I.D. », blagues du pied de page. Carte et wiki : poissons en papier, sceau-poisson.",
  },
  {
    key: "paques",
    name: "Pâques",
    emoji: "🥚",
    icon: "egg",
    period: "du Vendredi saint au lundi de Pâques",
    color: "#ffd86b",
    description:
      "Dossier : matin de printemps (nuages, clocher, prairie fleurie et œufs cachés), pétales de cerisier, cloches qui reviennent de Rome, guirlande d'œufs, œuf qui éclot au pied de page. Carte et wiki : cloches, œufs sur les vagues.",
  },
  {
    key: "premier_mai",
    name: "1er mai",
    emoji: "🌿",
    icon: "muguet",
    period: "le 1er mai",
    color: "#b7f5c9",
    description:
      "Dossier : sous-bois (troncs dans la brume, rais de lumière, muguet, pollen), clochettes qui tombent, guirlande de clochettes, pigeon porte-bonheur, brin de muguet au pied de page. Carte et wiki : guirlande de muguet, brins sur les vagues.",
  },
  {
    key: "fete_musique",
    name: "Fête de la musique",
    emoji: "🎵",
    icon: "notes",
    period: "le 21 juin",
    color: "#c9a6ff",
    description:
      "Dossier : concert de nuit (projecteurs qui balaient, foule, ville), notes qui montent, guirlande de notes, guitare au pied de page. Carte et wiki : notes, guirlande, projecteurs.",
  },
  {
    key: "quatorze_juillet",
    name: "14 juillet",
    emoji: "🎆",
    icon: "firework",
    period: "les 13 et 14 juillet",
    color: "#7fb2ff",
    description:
      "Dossier : feu d'artifice sur Paris (tour Eiffel illuminée, reflets sur la Seine), fanions bleu-blanc-rouge, Patrouille de France, fusée au pied de page. Carte et wiki : fanions, Patrouille de France, feux d'artifice.",
  },
  {
    key: "armistice",
    name: "11 novembre",
    emoji: "🕊️",
    icon: "dove",
    period: "le 11 novembre",
    color: "#9db7e8",
    description:
      "Sobre : ciel couvert, monument au loin, champ de coquelicots et de bleuets, quelques pétales, colombe, bleuet du souvenir au pied de page (un court texte). Carte et wiki : bleuets et colombe.",
  },
  {
    key: "grande_chasse",
    name: "La Grande Chasse",
    emoji: "🏹",
    icon: "bow",
    period: "du 9 au 15 mars",
    color: "#ffb35c",
    description:
      "Semaine des chasseurs : terres brûlées au pied d'un volcan (fumée, coulées de lave), braises qui montent, Brasombre (la wyverne des cendres) qui survole la page avec son ombre, fanions de chasse, cor au pied de page, tableau de chasse sur l'accueil. Carte et wiki : fanions, survol, braises, « proie du jour » sur le wiki.",
  },
  {
    key: "election",
    name: "Élection du Dictateur",
    emoji: "👑",
    icon: "crown",
    period: "du début à la fin réglés ci-dessous",
    color: "#f0c27a",
    description:
      "Dossier : salle d'apparat (rideaux de velours, colonnes, lustre, poursuite), confettis, fanions pourpre et or, compte à rebours sur l'accueil, puis la cérémonie de proclamation (une fois pour chaque membre) et le portrait du nouveau Dictateur. Carte et wiki : fanions et confettis. Variante « par la force » (coup d'État, secrète jusqu'à la proclamation) : ville en état de siège (projecteurs, gyrophares, cendres), alarme sur les bords, bande d'alerte sous la barre du haut, cérémonie de coup d'État ; l'annonce envoyée à tous devient une alerte. L'élu reçoit le titre « Dictateur », aucun grade, dans les deux cas.",
  },
  {
    key: "halloween",
    name: "Halloween",
    emoji: "🎃",
    icon: "pumpkin",
    period: "du 15 octobre au 2 novembre",
    color: "#ff9a3c",
    description:
      "Dossier : lune des moissons, manoir, cimetière et citrouilles qui vacillent, brume, feuilles mortes, chauves-souris qui passent, toile d'araignée, citrouille du pied de page. Carte : toile, chauves-souris, sceau en citrouille, bords teintés. Wiki : lune, citrouilles sur les vagues, mer orangée.",
  },
  {
    key: "noel",
    name: "Noël",
    emoji: "🎄",
    icon: "fir",
    period: "du 1er décembre au 6 janvier",
    color: "#9fe3cf",
    description:
      "Dossier : crépuscule d'hiver (sommets rosis, village allumé, fumée des cheminées), neige en trois profondeurs, guirlande sous la barre du haut, traîneau, cadeau du pied de page. Carte : guirlande, givre sur les bords, sceau en sapin, traîneau. Wiki : neige, étoile, mer givrée, cadeaux sur les vagues.",
  },
];

/** Dans l'ordre de l'année (pour la Modération). */
export const EVENT_ORDER: EventKey[] = [
  "saint_valentin",
  "grande_chasse",
  "poisson_avril",
  "paques",
  "premier_mai",
  "fete_musique",
  "quatorze_juillet",
  "halloween",
  "armistice",
  "noel",
  "election",
];

export const EVENTS = Object.fromEntries(EVENT_LIST.map((e) => [e.key, e])) as Record<EventKey, EventInfo>;
