/** Défis entre agents (Lot 110, migration 0145). */

export type DefiAgent = { id: string; nickname: string; avatar_url: string | null };

export type DefiStatut = "manche1" | "ouvert" | "manche2" | "termine" | "annule" | "expire" | "refuse";

export type Defi = {
  id: string;
  jeu: string;
  nom: string;
  lanceur: DefiAgent;
  adversaire: DefiAgent | null;
  mise: number;
  message: string | null;
  statut: DefiStatut;
  score_lanceur: number | null;
  score_adversaire: number | null;
  /** Raison d'une manche non comptée (seulement pour ses joueurs). */
  motif: string | null;
  gagnant: string | null;
  gain: number | null;
  expire_at: string | null;
  created_at: string;
  termine_at: string | null;
};

export type DefiJeu = {
  jeu: string;
  nom: string;
  consigne: string;
  record: { score: number; nickname: string } | null;
  mon_record: number | null;
};

export type Palmares = { victoires: number; defaites: number; nuls: number; gains: number };

export type DefisEtat = {
  config: { actif: boolean; mise_max: number; commission: number; delai_heures: number; ouverts_max: number };
  moi: { id: string; bac_a_sable: boolean; solde: number | null; palmares: Palmares };
  jeux: DefiJeu[];
  agents: DefiAgent[];
  a_relever: Defi[];
  en_cours: Defi[];
  mes_resultats: Defi[];
  derniers: Defi[];
  classement: (DefiAgent & Palmares)[];
};

/** Réponse de defi_score / defi_abandonner. */
export type DefiResultat = {
  ok?: boolean;
  motif?: string | null;
  score?: number;
  statut: DefiStatut;
  expire_at?: string;
  gagnant?: string | null;
  gain?: number;
  egalite?: boolean;
  score_lanceur?: number;
  score_adversaire?: number;
};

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
