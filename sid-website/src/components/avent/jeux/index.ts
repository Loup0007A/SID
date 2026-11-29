import type { CreerJeu } from "./moteur";
import { babyfoot } from "./babyfoot";
import { bowling } from "./bowling";
import { glouton } from "./glouton";
import { cassebriques } from "./cassebriques";
import { traineau } from "./traineau";
import { boules } from "./boules";
import { pile } from "./pile";
import { cheminees } from "./cheminees";
import { luge } from "./luge";
import { memoire } from "./memoire";
import { carillon } from "./carillon";
import { couronne } from "./couronne";
import { renne } from "./renne";
import { hotte } from "./hotte";
import { bonbons } from "./bonbons";
import { chorale } from "./chorale";

/** Les mini-jeux du calendrier (clés = avent_jeux.jeu, migration 0134). */
export const JEUX: Record<string, { creer: CreerJeu; commandes: string }> = {
  babyfoot: { creer: babyfoot, commandes: "Chaque barre bouge seule : pose un doigt près d'une barre et glisse (plusieurs doigts possibles), ou survole-la à la souris. Clavier : ↑ ↓ ou 1, 2, 3 pour choisir, ← → pour bouger." },
  bowling: { creer: bowling, commandes: "Touche (ou espace) trois fois : départ, direction, puissance. Tiens compte du verglas." },
  glouton: { creer: glouton, commandes: "Glisse le doigt dans une direction, ou flèches." },
  cassebriques: { creer: cassebriques, commandes: "Déplace la luge au doigt, à la souris ou aux flèches ; touche ou espace pour lancer." },
  traineau: { creer: traineau, commandes: "Glisse dans une direction ou flèches. Toucher à gauche ou à droite tourne aussi." },
  boules: { creer: boules, commandes: "Touche les lutins dès qu'ils sortent. Pas les bonshommes de neige." },
  pile: { creer: pile, commandes: "Touche (ou espace) pour lâcher le paquet." },
  cheminees: { creer: cheminees, commandes: "Touche (ou espace) pour lâcher un cadeau. L'ombre en pointillés montre où il tombera : dorée, c'est dans la cheminée." },
  luge: { creer: luge, commandes: "Touche (ou espace, ↑) pour sauter ; garde appuyé pour sauter plus haut." },
  memoire: { creer: memoire, commandes: "Touche deux cartes pour les retourner." },
  carillon: { creer: carillon, commandes: "Touche les carrés dans l'ordre entendu (ou touches 1 à 9). Monte le son." },
  couronne: { creer: couronne, commandes: "Touche (ou espace) pour lancer une boule. Ne touche pas les boules déjà accrochées." },
  renne: { creer: renne, commandes: "Touche (ou espace, ↑) pour donner un coup de sabots et remonter." },
  hotte: { creer: hotte, commandes: "Déplace la hotte au doigt, à la souris ou aux flèches. Évite le charbon." },
  bonbons: { creer: bonbons, commandes: "Glisse une friandise vers sa voisine, ou touche l'une puis l'autre. Clavier : flèches, espace puis une flèche pour échanger." },
  chorale: { creer: chorale, commandes: "Touche le couloir quand la note passe sur la ligne dorée. Clavier : D F J K ou 1 2 3 4." },
};
