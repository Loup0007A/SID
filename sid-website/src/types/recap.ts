/** Récap de l'année (Lot 112, migration 0147). */

export type Recap = {
  annee: number;
  jusqu_au: string;
  complete: boolean;
  agents: number;
  agent: { nickname: string; avatar_url: string | null; depuis: string; titre: string | null };
  presence: {
    heures: number;
    jours: number;
    sessions: number;
    record: { jour: string; minutes: number } | null;
    heures_jour: number[];
    mois: number[];
    appareil: "mobile" | "tablette" | "ordinateur" | null;
    nuit: number;
    matin: number;
  };
  missions: {
    accomplies: number;
    rapports: number;
    rang_max: string | null;
    prime_max: number;
    meilleure: { titre: string; rang: string; prime: number | null } | null;
    echouees: number;
  };
  argent: {
    gagne: number;
    depense: number;
    mois: number[];
    achats: number;
    achat_max: { nom: string; prix: number } | null;
    encheres: number;
    bourse: number;
    solde: number | null;
  };
  renommee: { gain: number; total: number | null; titres: { nom: string; pouvoir: string | null; le: string }[] };
  messages: {
    envoyes: number;
    mois: number[];
    jour_semaine: number | null;
    genres: { say: number; action: number; hrp: number; narration: number; roll: number };
    canal: string | null;
    prive: boolean | null;
  };
  terrain: { lieux: number; routes: number; decouvertes: number; wiki: number; propositions: number };
  recrutement: { tirages: number; meilleur: { rang: string; nom: string } | null; dex: number; divins: number };
  jeux: {
    roue: { tours: number; gains: number; serie_max: number; lot_max: string | null };
    avent: { rang: number; points: number; cases: number; joueurs: number } | null;
    defis: { victoires: number; defaites: number; nuls: number };
    simulations: { parties: number; reussies: number; points: number; favorite: string | null };
    raids: number;
  };
  farces: { faites: number; subies: number; favorite: string | null };
  social: { mariage: { avec: string; le: string } | null; sondages: number };
  /** Place dans le haut du classement, en % (1 = en tête). */
  tops: Partial<Record<"heures" | "missions" | "gains" | "messages" | "terrain" | "recrutement" | "jeux" | "economie", number | null>>;
  profil: { cle: Profil; trait: "nuit" | "matin" | null };
};

export type Profil = "missions" | "terrain" | "jeux" | "recrutement" | "economie" | "messages" | "dormant";

export const PROFILS: Record<Profil, { nom: string; phrase: string }> = {
  missions: { nom: "Agent de terrain", phrase: "Toujours le premier sur le tableau des missions. Le S.I.D. sait sur qui compter." },
  terrain: { nom: "Éclaireur", phrase: "La carte n'a presque plus de zones d'ombre, et c'est un peu grâce à toi." },
  jeux: { nom: "Joueur invétéré", phrase: "La roue, l'avent, les défis : rien ne t'échappe dans la salle de jeux." },
  recrutement: { nom: "Recruteur", phrase: "Ton dex déborde. Tu connais chaque recrue par son prénom." },
  economie: { nom: "Financier", phrase: "Achats, bourse, enchères : tes zénis ne dorment jamais." },
  messages: { nom: "Informateur", phrase: "Rien ne circule sur la messagerie sans passer par toi." },
  dormant: { nom: "Agent dormant", phrase: "Discret, très discret. L'année prochaine sera la tienne." },
};

export const TRAITS = {
  nuit: { nom: "Oiseau de nuit", phrase: (p: number) => `${Math.round(p * 100)} % de ton temps entre 22 h et 6 h.` },
  matin: { nom: "Lève-tôt", phrase: (p: number) => `${Math.round(p * 100)} % de ton temps entre 6 h et 10 h.` },
} as const;

export const JOURS = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"];
export const MOIS_COURTS = ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"];

/** « 12 345 » ; espace insécable ordinaire (la fine manque à la police pochoir). */
export const nb = (n: number | null | undefined) => Math.round(Number(n ?? 0)).toLocaleString("fr-FR").replace(/\u202f/g, "\u00a0");
export const z = (n: number | null | undefined) => `${nb(n)} z`;

/** « 15 juillet ». */
export const date = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString("fr-FR", { day: "numeric", month: "long" }).replace(" ", "\u00a0");

/** « 3 h 29 » ou « 42 min ». */
export const duree = (minutes: number) =>
  minutes >= 60 ? `${Math.floor(minutes / 60)}\u00a0h\u00a0${String(Math.round(minutes % 60)).padStart(2, "0")}` : `${Math.round(minutes)}\u00a0min`;
