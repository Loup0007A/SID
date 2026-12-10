import type { CreerJeu } from "./moteur";

/**
 * Les mini-jeux du calendrier (clés = avent_jeux.jeu, migration 0134).
 * Le code d'un jeu n'est téléchargé qu'au moment d'y jouer (Lot 104).
 */
/** Familles de jeux, pour les retrouver (page Défis). */
export const GENRES = ["Réflexes", "Adresse", "Réflexion", "Mémoire et rythme"] as const;
export type Genre = (typeof GENRES)[number];

export const JEUX: Record<string, { charger: () => Promise<CreerJeu>; commandes: string; resume: string; genre: Genre }> = {
  babyfoot: { charger: () => import("./babyfoot").then((m) => m.babyfoot), commandes: "Chaque barre bouge seule : pose un doigt près d'une barre et glisse (plusieurs doigts possibles), ou survole-la à la souris. Clavier : ↑ ↓ ou 1, 2, 3 pour choisir, ← → pour bouger.", genre: "Réflexes", resume: "Baby-foot contre les lutins : marque plus de buts que tu n'en prends." },
  bowling: { charger: () => import("./bowling").then((m) => m.bowling), commandes: "Touche (ou espace) trois fois : départ, direction, puissance. Tiens compte du verglas.", genre: "Adresse", resume: "Trois appuis pour viser et lancer, sur une piste verglacée." },
  glouton: { charger: () => import("./glouton").then((m) => m.glouton), commandes: "Glisse le doigt dans une direction, ou flèches.", genre: "Réflexes", resume: "Labyrinthe façon Pac-Man : mange les chocolats, fuis les lutins." },
  cassebriques: { charger: () => import("./cassebriques").then((m) => m.cassebriques), commandes: "Déplace la luge au doigt, à la souris ou aux flèches ; touche ou espace pour lancer.", genre: "Adresse", resume: "Casse-briques : renvoie la boule avec la luge pour ouvrir les paquets." },
  traineau: { charger: () => import("./traineau").then((m) => m.traineau), commandes: "Glisse dans une direction ou flèches. Toucher à gauche ou à droite tourne aussi.", genre: "Réflexes", resume: "Le serpent de Noël : ramasse les cadeaux sans te mordre la queue." },
  boules: { charger: () => import("./boules").then((m) => m.boules), commandes: "Touche les lutins dès qu'ils sortent. Pas les bonshommes de neige.", genre: "Réflexes", resume: "Touche les lutins qui surgissent, épargne les bonshommes de neige." },
  pile: { charger: () => import("./pile").then((m) => m.pile), commandes: "Touche (ou espace) pour lâcher le paquet.", genre: "Adresse", resume: "Lâche chaque paquet au bon moment pour monter la pile la plus haute." },
  cheminees: { charger: () => import("./cheminees").then((m) => m.cheminees), commandes: "Touche (ou espace) pour lâcher un cadeau. L'ombre en pointillés montre où il tombera : dorée, c'est dans la cheminée.", genre: "Adresse", resume: "Depuis le traîneau, fais tomber les cadeaux dans les cheminées." },
  luge: { charger: () => import("./luge").then((m) => m.luge), commandes: "Touche (ou espace, ↑) pour sauter ; garde appuyé pour sauter plus haut. Reste au sol quand un corbeau passe.", genre: "Réflexes", resume: "Course sans fin : saute les obstacles, reste au sol sous les corbeaux." },
  memoire: { charger: () => import("./memoire").then((m) => m.memoire), commandes: "Touche deux cartes pour les retourner.", genre: "Mémoire et rythme", resume: "Retourne les cartes et retrouve les paires de boules de Noël." },
  carillon: { charger: () => import("./carillon").then((m) => m.carillon), commandes: "Touche les carrés dans l'ordre entendu (ou touches 1 à 9). Monte le son.", genre: "Mémoire et rythme", resume: "Rejoue la mélodie entendue ; une note de plus à chaque manche." },
  couronne: { charger: () => import("./couronne").then((m) => m.couronne), commandes: "Touche (ou espace) pour lancer une boule. Ne touche pas les boules déjà accrochées.", genre: "Adresse", resume: "Plante les boules dans la couronne qui tourne, sans en toucher une autre." },
  renne: { charger: () => import("./renne").then((m) => m.renne), commandes: "Touche (ou espace, ↑) pour donner un coup de sabots et remonter.", genre: "Réflexes", resume: "Façon Flappy Bird : fais voler le renne entre les cheminées." },
  hotte: { charger: () => import("./hotte").then((m) => m.hotte), commandes: "Déplace la hotte au doigt, à la souris ou aux flèches. Évite le charbon.", genre: "Réflexes", resume: "Attrape les cadeaux qui tombent dans la hotte, évite le charbon." },
  bonbons: { charger: () => import("./bonbons").then((m) => m.bonbons), commandes: "Glisse une friandise vers sa voisine, ou touche l'une puis l'autre. Clavier : flèches, espace puis une flèche pour échanger.", genre: "Réflexion", resume: "Échange les friandises pour en aligner trois pareilles." },
  chorale: { charger: () => import("./chorale").then((m) => m.chorale), commandes: "Touche le couloir quand la note passe sur la ligne dorée. Clavier : D F J K ou 1 2 3 4.", genre: "Mémoire et rythme", resume: "Jeu de rythme : touche les notes sur quatre couloirs, en mesure." },
  // Lot 107 : cases 17 à 24
  bulles: { charger: () => import("./bulles").then((m) => m.bulles), commandes: "Pose le doigt et glisse pour viser, lâche pour tirer. Touche la chaussette pour échanger les boules. Clavier : ← → pour viser, espace pour tirer, ↓ pour échanger.", genre: "Adresse", resume: "Vise et lance des boules : trois de même couleur se décrochent." },
  farceurs: { charger: () => import("./farceurs").then((m) => m.farceurs), commandes: "Touche les lutins (deux fois les casqués), jamais le Père Noël. Clavier : 1 à 9, disposés comme un pavé numérique.", genre: "Réflexes", resume: "Tape-taupe : tape les lutins farceurs, jamais le Père Noël." },
  ascension: { charger: () => import("./ascension").then((m) => m.ascension), commandes: "Garde le doigt du côté où le lutin doit aller : il suit ton doigt. Souris ou ← → aussi.", genre: "Adresse", resume: "Façon Doodle Jump : grimpe le sapin de branche en branche." },
  fusion: { charger: () => import("./fusion").then((m) => m.fusion), commandes: "Glisse le doigt (ou flèches) pour tout pousser d'un côté.", genre: "Réflexion", resume: "Façon 2048 : pousse et fusionne les cadeaux jusqu'à la comète." },
  tranche: { charger: () => import("./tranche").then((m) => m.tranche), commandes: "Glisse le doigt à travers les friandises (souris : bouton appuyé). Pas les pétards !", genre: "Réflexes", resume: "Façon Fruit Ninja : tranche les friandises au doigt, pas les pétards." },
  golf: { charger: () => import("./golf").then((m) => m.golf), commandes: "Tire le doigt en arrière n'importe où, puis lâche : plus tu tires, plus c'est fort. Clavier : ← → viser, ↑ ↓ force, espace jouer.", genre: "Adresse", resume: "Neuf trous de golf sur glace, au lance-pierre." },
  defense: { charger: () => import("./defense").then((m) => m.defense), commandes: "Touche le ciel : le fort le plus proche y lance une boule de neige qui éclate. Clavier : 1, 2, 3 tirent au-dessus d'un fort.", genre: "Réflexes", resume: "Protège le village des chutes de charbon à coups de boules de neige." },
  chargement: { charger: () => import("./chargement").then((m) => m.chargement), commandes: "Fais glisser un paquet dans le traîneau, ou touche-le puis touche sa place. Clavier : 1, 2, 3 pour choisir, flèches, espace pour poser.", genre: "Réflexion", resume: "Range les paquets dans le traîneau et complète des lignes." },
};
