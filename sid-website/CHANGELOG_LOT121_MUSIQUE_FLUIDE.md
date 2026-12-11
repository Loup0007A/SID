# Lot 121 — Musique plus fluide

Aucune migration. Fichiers en version 5 (`<clé>.v5.mp3`) ; les v4 sont
retirés du dépôt.

## Notes liées (`scripts/musique/phrase.py`)

Jusqu'ici chaque note d'une mélodie était attaquée seule : la précédente
s'éteignait, la suivante repartait de zéro, avec un creux de 5 à 14 dB entre
les deux.

- Les notes des instruments qui chantent (violon, saxo, flûte, hautbois,
  clarinette, ocarina, sifflement, thérémine, harmonica, accordéon, cuivres,
  cor, trompette bouchée, cordes, chœur) attendent dans la partition et sont
  rendues ensemble, quand on sait quelle note suit laquelle.
- Une note qui enchaîne sans silence sur la précédente lui est **liée** : elle
  part de la hauteur réelle de la précédente (vibrato compris) et glisse vers
  la sienne, sans coup de langue ni d'archet. La précédente tient jusqu'à elle,
  fige son vibrato et glisse avec elle : les deux restent à l'unisson et en
  phase pendant un fondu complémentaire. Creux mesuré à la jonction : de -5 à
  -14 dB avant, environ -1,5 dB maintenant (flûte, saxo, clarinette,
  thérémine, hautbois), -2 dB pour le violon et les cuivres.
- Le plus souvent le passage est net (10 à 30 ms, un doigt qui change) ; de
  temps en temps c'est un vrai glissé (40 à 160 ms), plus souvent au saxo, au
  violon, au sifflement, toujours au thérémine.
- Toutes les notes ne sont pas liées : les notes répétées et les traits
  rapides restent articulés, et une partie des liaisons est rompue au hasard
  (plus souvent aux cuivres), comme un musicien qui reprend son souffle ou
  change d'archet.
- **Accords** (nappes de cordes, chœurs) : chaque voix rejoint la note la plus
  proche de l'accord suivant et les notes communes sont tenues : les accords
  passent de l'un à l'autre au lieu de regonfler à chaque mesure.

## Rubato

Dans vingt morceaux d'orchestre et ballades (Veillée, Lettre d'amour, Brume, Abysses, Bleuets,
Aube de la paix, Cimetière…), la phrase s'élargit à ses bords et avance en son
milieu, de 1 à 3 %. La boucle garde exactement sa durée.

## Reprise de la boucle

Quand une boucle finit nettement plus fort qu'elle ne reprend, sa dernière
mesure et demie redescend en douceur. Écart mesuré à la reprise : Aube de la
paix -4,0 → -2,4 dB, Carillon de printemps -3,7 → -2,8 dB, Guinguette
-2,8 → -1,9 dB.

## Lecteur (`src/lib/musique/moteur.ts`)

- **Dans une suite** (événement, sélection) : le morceau finit son tour, sa
  réverbération s'éteint d'elle-même, et le suivant, chargé pendant le dernier
  tour, part de son début 0,35 s après, sans fondu. Avant, les deux se
  croisaient en fondu 0,6 s avant la fin du tour, ce qui coupait la phrase et
  faisait entrer l'autre morceau au milieu.
- **Changement à la main** (page, « Morceau suivant », réglages) : fondu de
  1,8 s à puissance constante, sans le creux de volume au milieu du fondu
  linéaire.
