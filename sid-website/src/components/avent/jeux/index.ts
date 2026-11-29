import type { CreerJeu } from "./moteur";

/**
 * Les mini-jeux du calendrier (clés = avent_jeux.jeu, migration 0134).
 * Le code d'un jeu n'est téléchargé qu'au moment d'y jouer (Lot 104).
 */
export const JEUX: Record<string, { charger: () => Promise<CreerJeu>; commandes: string }> = {
  babyfoot: { charger: () => import("./babyfoot").then((m) => m.babyfoot), commandes: "Chaque barre bouge seule : pose un doigt près d'une barre et glisse (plusieurs doigts possibles), ou survole-la à la souris. Clavier : ↑ ↓ ou 1, 2, 3 pour choisir, ← → pour bouger." },
  bowling: { charger: () => import("./bowling").then((m) => m.bowling), commandes: "Touche (ou espace) trois fois : départ, direction, puissance. Tiens compte du verglas." },
  glouton: { charger: () => import("./glouton").then((m) => m.glouton), commandes: "Glisse le doigt dans une direction, ou flèches." },
  cassebriques: { charger: () => import("./cassebriques").then((m) => m.cassebriques), commandes: "Déplace la luge au doigt, à la souris ou aux flèches ; touche ou espace pour lancer." },
  traineau: { charger: () => import("./traineau").then((m) => m.traineau), commandes: "Glisse dans une direction ou flèches. Toucher à gauche ou à droite tourne aussi." },
  boules: { charger: () => import("./boules").then((m) => m.boules), commandes: "Touche les lutins dès qu'ils sortent. Pas les bonshommes de neige." },
  pile: { charger: () => import("./pile").then((m) => m.pile), commandes: "Touche (ou espace) pour lâcher le paquet." },
  cheminees: { charger: () => import("./cheminees").then((m) => m.cheminees), commandes: "Touche (ou espace) pour lâcher un cadeau. L'ombre en pointillés montre où il tombera : dorée, c'est dans la cheminée." },
  luge: { charger: () => import("./luge").then((m) => m.luge), commandes: "Touche (ou espace, ↑) pour sauter ; garde appuyé pour sauter plus haut." },
  memoire: { charger: () => import("./memoire").then((m) => m.memoire), commandes: "Touche deux cartes pour les retourner." },
  carillon: { charger: () => import("./carillon").then((m) => m.carillon), commandes: "Touche les carrés dans l'ordre entendu (ou touches 1 à 9). Monte le son." },
  couronne: { charger: () => import("./couronne").then((m) => m.couronne), commandes: "Touche (ou espace) pour lancer une boule. Ne touche pas les boules déjà accrochées." },
  renne: { charger: () => import("./renne").then((m) => m.renne), commandes: "Touche (ou espace, ↑) pour donner un coup de sabots et remonter." },
  hotte: { charger: () => import("./hotte").then((m) => m.hotte), commandes: "Déplace la hotte au doigt, à la souris ou aux flèches. Évite le charbon." },
  bonbons: { charger: () => import("./bonbons").then((m) => m.bonbons), commandes: "Glisse une friandise vers sa voisine, ou touche l'une puis l'autre. Clavier : flèches, espace puis une flèche pour échanger." },
  chorale: { charger: () => import("./chorale").then((m) => m.chorale), commandes: "Touche le couloir quand la note passe sur la ligne dorée. Clavier : D F J K ou 1 2 3 4." },
};
