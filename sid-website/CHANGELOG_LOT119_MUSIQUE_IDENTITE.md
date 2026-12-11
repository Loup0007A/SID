# Lot 119 — Musique : une identité claire pour chaque morceau

Aucune migration. Fichiers en version 3 (`<clé>.v3.mp3`) ; les v2 sont
retirés du dépôt.

## Pourquoi

Les cinquante morceaux passaient par la même réverbération, le même
mastering, les mêmes nappes, et depuis le Lot 118 par le même contre-chant :
on ne sentait pas assez quand la musique changeait.

## Ce qui change

`scripts/musique/identite.py` donne à chaque morceau un profil :

- **Une vraie basse**, générée sur ses accords, ou la sienne renforcée (grave
  remonté, harmoniques pour qu'elle s'entende aussi sur un téléphone), à 1 à
  6 dB de la partie la plus forte :
  - 808 qui glisse d'une note à l'autre : Infiltration, Dépouillement ;
  - reese qui gronde : Chambre forte, Couvre-feu, Cimetière (en bourdon) ;
  - slap : Scène ouverte ; basse de synthé : Néon (octaves), Électro de minuit
    (contretemps), Compte à rebours (doubles croches) ;
  - basse ronde lo-fi : Planque ;
  - sous-grave tenu : Brume, Abysses, Sous-bois, Boîte à neige, et sous
    l'orchestre de Dernier assaut, Brasombre, Bouquet final ;
  - pédale d'orgue : Village sous la neige, Carillon de printemps,
    Proclamation ; tuba : Retour de chasse, Farce sous-marine, Canular ;
    contrebasse à l'archet : Lettres du front ; impulsions graves : Traque ;
  - basses renforcées : contrebasses de jazz, tubas de fanfare, guitares
    basses de rock, basses 8 bits…
- **Une pièce** : pièce sèche (8 bits, Compte à rebours), cave, bistrot,
  club, salle de bal, plaque, cathédrale, caverne, sous l'eau, plein air avec
  écho (fanfares), avenue, palais…
- **Une teinte et un grain** (ceux d'époque gardent le grave) : chaud,
  brillant, sombre, d'époque, cinéma, saturé ; vinyle (Filature, Traîneau, Guinguette…), lo-fi (Planque), radio
  (Slow du bal, Bal des pompiers), bande (Néon, Poursuite), 78 tours
  (Canular), 8 bits (Salle de jeux, Chauves-souris).
- **Une largeur** : presque mono pour les sons d'époque, très large pour
  les ambiances ; le grave reste toujours au centre.
- **Des voix solistes plus variées** : saxophone (Roseraie, Slow du bal),
  trompette bouchée (Planque), hautbois (Les cloches reviennent), sifflement
  (Brin de muguet), ocarina (Sous-bois), harmonica (Pique-nique), steel drum
  (Farce sous-marine), violon (Guinguette, Village sous la neige).
- **Le contre-chant** du Lot 118 ne reste que dans les morceaux d'orchestre
  (Veillée, Village, Carillon, Bleuets, Lettres du front, Aube, Déclassifié,
  Proclamation, Bouquet final, Brasombre). Les épopées repassent en accords
  parfaits, Compte à rebours en harmonie sobre.

## Vérifié

- Aucune note de mélodie hors accord ; niveaux, coutures, crêtes.
- Traits mesurés sur les cinquante fichiers, v2 puis v3 :
  - part du grave (20-120 Hz) : -9,4 dB en moyenne, puis -6,6 dB ; aucun
    morceau ne descend plus sous -11 dB (Boîte à neige était à -31 dB) ;
  - écart entre morceaux : brillance 220 puis 292 Hz, largeur stéréo 0,12
    puis 0,29 ;
  - distance moyenne entre deux morceaux (traits normalisés) : 1,93 puis
    2,28.
- Navigateur : les cinquante fichiers v3 se chargent ; lecture, suites
  d'événements.
- Build, fichiers communs, secrets.
