/** Défis entre agents (Lot 110 / 111 / 123, migrations 0145, 0146 et 0148). */

export type DefiAgent = { id: string; nickname: string; avatar_url: string | null };

/** Manche décisive d'une manche à égalité (Lot 123). Scores donnés une fois jouée des deux côtés. */
export type MancheDecisive = {
  numero: number;
  statut: "en_attente" | "terminee";
  gagnant: string | null;
  expire_at: string;
  score_lanceur: number | null;
  score_agent: number | null;
  lanceur_a_joue: boolean;
  agent_a_joue: boolean;
};

/** La manche d'un agent qui a relevé un défi. */
export type Manche = {
  id: string;
  /** « decisive » : égalité, les deux rejouent une manche décisive. */
  statut: "en_cours" | "decisive" | "terminee";
  score: number | null;
  /** null : égalité (ou manche en cours). */
  gagnant: string | null;
  gain: number | null;
  /** Raison d'une manche non comptée (pour ses deux joueurs seulement). */
  motif: string | null;
  fin: string | null;
  decisives?: MancheDecisive[];
  agent: DefiAgent;
};

export type Defi = {
  id: string;
  jeu: string;
  nom: string;
  lanceur: DefiAgent;
  adversaire: DefiAgent | null;
  mise: number;
  places: number;
  message: string | null;
  statut: "ouvert" | "clos";
  score_lanceur: number;
  expire_at: string;
  created_at: string;
  clos_at: string | null;
  /** Places prises (manches jouées ou en cours). */
  prises: number;
  manches: Manche[];
};

export type DefiJeu = {
  jeu: string;
  nom: string;
  consigne: string;
  record: { score: number; nickname: string } | null;
  mon_record: number | null;
  /** Essais gratuits qui restent aujourd'hui sur ce jeu. */
  restants: number;
};

export type Essai = {
  id: string;
  jeu: string;
  score: number | null;
  statut: "terminee" | "rejetee";
  motif: string | null;
  fin: string | null;
  jour: string;
  credit: boolean;
  utilisable: boolean;
};

export type Resultat = {
  manche: string;
  defi: string;
  jeu: string;
  nom: string;
  mise: number;
  /** J'avais lancé ce défi. */
  lanceur: boolean;
  autre: DefiAgent | null;
  mon_score: number | null;
  son_score: number | null;
  gagnant: string | null;
  gain: number | null;
  motif: string | null;
  fin: string;
  /** Réglée en manche décisive (0148) : la dernière jouée. */
  decisive?: { numero: number; mon_score: number | null; son_score: number | null } | null;
};

export type Dernier = {
  manche: string;
  nom: string;
  mise: number;
  lanceur: string;
  agent: string;
  score_lanceur: number;
  score_agent: number;
  gagnant: "lanceur" | "agent" | null;
  fin: string;
  decisive?: { numero: number; score_lanceur: number | null; score_agent: number | null } | null;
};

export type Palmares = { victoires: number; defaites: number; nuls: number; gains: number };

export type DefisEtat = {
  config: {
    actif: boolean;
    mise_max: number;
    commission: number;
    delai_heures: number;
    ouverts_max: number;
    essais_jour: number;
    places_max: number;
    decisives_max?: number;
  };
  moi: { id: string; bac_a_sable: boolean; solde: number | null; credits: number; palmares: Palmares };
  jeux: DefiJeu[];
  essais: Essai[];
  boutique: { id: string; name: string; price: number; essais: number } | null;
  en_poche: { power: number; quantity: number }[];
  agents: DefiAgent[];
  a_relever: Defi[];
  mes_defis: Defi[];
  manches_en_cours: { manche: string; debut: string; defi: Defi }[];
  /** Mes manches décisives pas encore réglées (absent sans la 0148). */
  decisives?: Decisive[];
  resultats: Resultat[];
  derniers: Dernier[];
  classement: (DefiAgent & Palmares)[];
};

/** Une manche décisive où je joue. */
export type Decisive = {
  id: string;
  numero: number;
  expire_at: string;
  /** J'avais lancé le défi. */
  lanceur: boolean;
  autre: DefiAgent | null;
  /** Le score égal de la première manche. */
  score_egal: number;
  debut: string | null;
  mon_score: number | null;
  j_ai_joue: boolean;
  il_a_joue: boolean;
  defi: Defi;
};

/** Réponse de defi_decisive_terminer / defi_decisive_abandonner. */
export type DecisiveResultat = {
  termine: boolean;
  /** Jouée de mon côté, l'autre n'a pas encore joué. */
  attente: boolean;
  gagnant?: string | null;
  gain?: number;
  egalite?: boolean;
  /** Encore égalité : la manche décisive suivante. */
  decisive?: string | null;
  numero: number;
  score: number;
  score_lanceur?: number;
  score_agent?: number;
  motif: string | null;
  expire_at?: string;
};

/** Réponse de defi_terminer / defi_manche_abandonner. */
export type MancheResultat = {
  gagnant: string | null;
  gain: number;
  egalite: boolean;
  /** Égalité : la manche décisive ouverte (0148). */
  decisive?: string | null;
  score: number;
  a_battre: number;
  motif: string | null;
  lanceur: string;
};

/** Réponse de defi_essai_terminer. */
export type EssaiResultat = { essai: string; ok: boolean; motif: string | null; score: number; restants: number; credits: number };

export const nombre = (n: number | null | undefined) => Math.round(Number(n ?? 0)).toLocaleString("fr-FR");
export const zenis = (n: number | null | undefined) => `${nombre(n)} z`;

/** « dans 31 h », « dans 12 min ». */
export function dans(iso: string | null, maintenant = Date.now()) {
  if (!iso) return "";
  const ms = new Date(iso).getTime() - maintenant;
  if (ms <= 0) return "maintenant";
  const min = Math.ceil(ms / 60_000);
  if (min < 60) return `dans ${min} min`;
  const h = Math.floor(min / 60);
  return h <= 72 ? `dans ${h} h` : `dans ${Math.round(h / 24)} jours`;
}

/** Sans accents ni majuscules, pour la recherche. */
export const plat = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();
