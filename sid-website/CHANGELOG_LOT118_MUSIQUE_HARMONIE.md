# Lot 118 — Musique : une harmonie plus riche pour les cinquante morceaux

Aucune migration. Les fichiers passent en version 2 (`<clé>.v2.mp3`), pour
que les navigateurs ne gardent pas les anciens en cache ; les fichiers v1 sont
retirés du dépôt.

## Ce qui change dans chaque morceau

`scripts/musique/harmonie.py` reprend l'harmonie de tous les morceaux, sans
toucher aux mélodies : une substitution n'est gardée que si les notes de la
mélodie sur les temps forts, ou tenues, restent dans le nouvel accord.

- **Accords plus rares**, mesure par mesure :
  - dominantes secondaires (le V7 de l'accord qui suit) ;
  - substitution tritonique (la dominante remplacée par celle à la quarte
    augmentée) ;
  - dominante « par la porte de derrière » (bVII7) ;
  - accords d'emprunt au mode parallèle (iv mineur et iv6 en majeur, bVI,
    bIII, v mineur) ;
  - sixte napolitaine (bII) avant la dominante en mineur ;
  - retards 7sus4, cadences rompues vers bVI ;
  - ii avant une dominante.
- **Clichés de ligne** sur un accord tenu plusieurs mesures : une voix
  intérieure descend par demi-tons (Cm, Cm(maj7), Cm7, Cm6 ; C, Cmaj7, C6).
- **Couleurs** selon le style du morceau (jazz, pop, classique, modal,
  sombre, folk, 8 bits) : septièmes, neuvièmes, onzièmes, treizièmes ; b9 et
  #9 sur les dominantes qui vont vers un accord mineur.
- **Voicings enchaînés** : sans fondamentale quand la basse la joue, chaque
  voix bouge le moins possible d'un accord à l'autre.
- **Contre-chant** sur les notes-guides (tierces et septièmes) dans la
  plupart des morceaux, avec des retards : la note de l'accord précédent est
  tenue sur le premier temps, puis résolue d'un degré vers le bas.

Jamais deux mesures substituées de suite : l'harmonie d'origine reste la
charpente, chaque substitution se résout sur l'accord prévu. Les
substitutions gardent une quinte juste au-dessus de la basse, pour que les
lignes de basse qui jouent la quinte restent justes. Le contre-chant se règle
seul à 11 dB sous la partie la plus forte du morceau. Les mesures qui
ouvrent une section (1, 9, 17…) et celles qui portent un son grave fixe
(braams, sonnerie) ne changent pas d'accord.

Les mélodies écrites par motifs (Lot 117) sont réécrites sur les nouveaux
accords : leurs notes de passage suivent la gamme de chaque mesure.

## Vérifié

- Aucune note de mélodie hors accord (`verifie`) sur les cinquante morceaux ;
  2 à 10 mesures réharmonisées par morceau, en plus des couleurs et des
  clichés de ligne.
- Niveaux, coutures des boucles, crêtes.
- Navigateur : les cinquante fichiers v2 se chargent ; lecture, suites
  d'événements, morceau imposé, passage automatique, réglages.
- Tests d'affichage `/dashboard/settings`, build, fichiers communs, secrets.
