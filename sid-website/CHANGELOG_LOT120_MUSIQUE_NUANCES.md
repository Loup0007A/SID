# Lot 120 — Musique : nuances et timbre plus naturel

Aucune migration. Fichiers en version 4 (`<clé>.v4.mp3`) ; les v3 sont
retirés du dépôt.

## Nuances

`scripts/musique/nuances.py`, appliqué à chaque note posée :

- **accent métrique** : premier temps appuyé, troisième temps un peu, contretemps
  allégés, doubles croches plus légères encore (6/8 et 3/4 compris) ;
- **arc de phrase** sur 2, 4 ou 8 mesures : la phrase monte, culmine vers les
  deux tiers, puis retombe ;
- **respiration de la boucle** : plus présente au milieu, plus douce aux bords,
  sans toucher à la couture ;
- **une note plus forte est plus brillante**, une plus douce plus feutrée ;
- **les notes tenues** (cordes, chœurs, nappes, cuivres) enflent légèrement et
  se retirent, avec un souffle lent ;
- **ampleur par morceau** : large pour l'orchestre, les chorals et les ballades,
  réduite pour l'électro, où la régularité fait partie du style. Le mastering
  compresse moins les morceaux expressifs.

Écart de niveau mesuré (LRA, EBU R128) : Veillée 1,6 → 3,5 LU, Guinguette
0,7 → 2,7 LU, Bleuets 3,1 → 4,4 LU ; Néon inchangé (3,2 LU).

## Timbre

Plus aucune note n'est la copie exacte de la précédente (`synthe.py`) :

- les oscillateurs dérivent de un à deux cents, comme un synthé analogique ;
- le vibrato change de vitesse, d'ampleur et de départ à chaque note, et flotte ;
- **piano** : trois cordes désaccordées au hasard, inharmonicité selon le
  registre, attaque plus brillante quand on joue fort ;
- **cuivres** : la note est attaquée un peu en dessous puis rejoint sa hauteur,
  bourdonnement des lèvres, éclat qui dépend de la force ;
- **flûte** : petit « chiff » d'attaque, souffle qui suit la note, plus
  d'harmoniques quand on souffle fort ;
- **cordes** : chaque archet désaccordé différemment, bruit d'archet, pression
  qui varie ;
- **cordes pincées et contrebasse** : position du doigt, brillance et
  amortissement changent à chaque pincement, la corde part un peu haut puis se
  détend, bruit de doigt ;
- **vibraphone, célesta, glockenspiel, xylophone** : frappe et partiels
  différents à chaque coup ;
- **orgue, chœur, nappes, batterie** : phases, clic de touche, peau de caisse
  claire et hauteur de grosse caisse varient d'un coup à l'autre.

Le hasard est tiré d'une graine par morceau : deux rendus donnent le même
fichier.
