export type ProfileStatus = "pending" | "active" | "rejected" | "banned";

export interface Profile {
  id: string;
  first_name: string;
  last_name: string;
  nickname: string;
  weapons: string | null;
  equipment: string | null;
  description: string | null;
  age: number | null;
  avatar_url: string | null;
  desired_role: string | null;
  status: ProfileStatus;
  is_founder: boolean;
  member_rank: MemberRank;
  is_muted: boolean;
  reputation: number;
  power_score: number;
  last_seen_at: string | null;
  hidden_fields: string[];
  is_invisible: boolean;
  /** Lot 37 : apparaître dans « En ligne maintenant », et y montrer son activité. */
  presence_visible?: boolean;
  activity_visible?: boolean;
  /** Compte de test (bac à sable) : date d'expiration ; null pour un vrai compte. */
  sandbox_expires_at: string | null;
  /** Version des CGU acceptée (voir TERMS_VERSION) et date d'acceptation. */
  terms_version?: string | null;
  terms_accepted_at?: string | null;
  equipped_title?: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
}

export type PermissionKey =
  | "manage_roles"
  | "manage_org_chart"
  | "manage_quests"
  | "manage_shop"
  | "manage_teams"
  | "manage_economy"
  | "recruit"
  | "manage_users"
  | "entreprise";

export interface Role {
  id: string;
  name: string;
  description: string | null;
  color: string;
  rank: number;
  created_at: string;
}

export interface Group {
  id: string;
  name: string;
  description: string | null;
  type: "org_branch" | "quest_team" | "guild_team" | "other";
  is_independent_system: boolean;
  created_at: string;
}

export interface OrgNode {
  id: string;
  label: string;
  parent_id: string | null;
  holder_id: string | null;
  group_id: string | null;
  sort_order: number;
  description?: string | null;
}

export type QuestDifficulty = "E" | "D" | "C" | "B" | "A" | "S";
/** Rang d'un membre : E à S, puis « Divin » (niveau caché 101 de Donjons). */
export type MemberRank = QuestDifficulty | "Divin";
export type QuestStatus = "open" | "in_progress" | "completed" | "failed" | "cancelled";
export type QuestVisibility = "public" | "members" | "private";
export type ContractType =
  | "tuer"
  | "chasse"
  | "raid"
  | "autres"
  | "missions_exterieures"
  | "espionnage"
  | "politique_x"
  | "collecte_vol";

export interface Quest {
  id: string;
  title: string;
  description: string | null;
  reward: number;
  difficulty: QuestDifficulty;
  contract_type: ContractType;
  deadline: string | null;
  /** 0132 : date de publication programmée (null : publiée). */
  publish_at?: string | null;
  status: QuestStatus;
  visibility: QuestVisibility;
  max_participants: number | null;
  assigned_group_id: string | null;
  funded_by_creator: boolean;
  pending_expiry_confirmation: boolean;
  reputation_reward: number | null;
  place_id: string | null;
  /** Prérequis (0 = aucun) : facteurs et puissance globale minimum. */
  min_intelligence: number;
  min_strength: number;
  min_technique: number;
  min_power: number;
  /** Lot 85 : prérequis comptés sur l'ensemble des participants et leurs renforts. */
  global_power?: boolean;
  /** Ordre de mission (Lot 62) : qui la confie, et ce qu'il faut accomplir. */
  giver?: string | null;
  objectives?: string[];
  created_by: string | null;
  created_at: string;
}

export interface QuestParticipant {
  quest_id: string;
  user_id: string;
  status: "assigned" | "submitted" | "validated" | "rejected";
  reward_recipient_id: string | null;
  joined_at: string;
  /** Rapport de mission (Lot 62). */
  report?: string | null;
  report_at?: string | null;
}

export interface QuestParticipantView {
  user_id: string;
  nickname: string;
  status: "assigned" | "submitted" | "validated" | "rejected";
  reward_recipient_id: string | null;
  reward_recipient_nickname: string | null;
}

export interface ShopItem {
  id: string;
  name: string;
  description: string | null;
  price: number;
  sale_price: number | null;
  sale_ends_at: string | null;
  stock: number | null;
  image_url: string | null;
  visibility: "public" | "members";
  is_active: boolean;
  created_by: string | null;
  business_id: string | null;
  /** Effet de l'objet acheté (objets créés par l'administration). */
  effect: ShopItemEffect | null;
  /** Réglage de l'effet : heures de bouclier, points de renommée (Lot 84). */
  effect_value?: number | null;
  /** « box » : boîte chanceuse (Lot 84). */
  kind?: "item" | "box";
  /** Boîte chanceuse : nombre de personnes qui l'ont ouverte. */
  box_buyers?: number;
  /** Supprimé par son vendeur : masqué, gardé pour l'historique des achats. */
  hidden_at: string | null;
  created_at: string;
}

/** Effets d'objets (Lot 51, élargis au Lot 84) : voir src/lib/shopEffects.ts. */
export type ShopItemEffect = "reset_cooldowns" | "heal_injury" | "prank_shield" | "fame" | "envers_key" | "avent_essais" | "defi_essais";

export interface Wallet {
  user_id: string;
  balance: number;
  debt_principal: number;
  last_debt_interest_at: string | null;
}

export interface BankAccount {
  user_id: string;
  balance: number;
  last_interest_at: string;
  created_at: string;
}

export interface ChatChannel {
  id: string;
  type: "dm" | "group" | "application" | "admin";
  name: string | null;
  related_application_id: string | null;
  created_by: string | null;
  created_at: string;
}

export interface ChatMessage {
  id: string;
  channel_id: string;
  sender_id: string;
  content: string;
  edited_at: string | null;
  is_deleted: boolean;
  is_bold: boolean;
  is_italic: boolean;
  color: string | null;
  troll_tag?: { kind: string; by: string; phrase?: string; color?: string } | null;
  /** Lot 62 : parole, action (/me), hors-RP, narration (maîtres du jeu), lancer de dés. */
  kind?: ChatKind;
  /** Lancer de dés : détail tiré par le serveur. */
  meta?: { expr: string; rolls: number[]; mod: number; faces: number; total: number } | null;
  created_at: string;
}

export type ChatKind = "say" | "action" | "hrp" | "narration" | "roll";

export interface DmPartner {
  channel_id: string;
  partner_id: string;
  partner_nickname: string;
}

export type SalaryFrequency = "daily" | "weekly" | "biweekly" | "monthly";

export interface SalaryView {
  user_id: string;
  nickname: string;
  amount: number;
  frequency: SalaryFrequency;
  is_active: boolean;
  next_payment_at: string;
}

export interface LeaderboardEntry {
  user_id: string;
  nickname: string;
  balance: number;
  reputation: number;
  /** Puissance globale : moyenne des trois facteurs (100 max). */
  power_score: number;
  quests_completed: number;
  intelligence?: number;
  strength?: number;
  technique?: number;
}
