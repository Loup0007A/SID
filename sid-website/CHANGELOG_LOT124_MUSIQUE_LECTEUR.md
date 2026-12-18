# Lot 124 — Musique : ton choix d'abord, et un lecteur plus complet

Aucune migration.

## Correction

Choisir « Toujours le même » (ou « Ma sélection »), y compris avec un de ses
propres fichiers, ne servait à rien pendant un événement : la musique de
l'événement passait partout, réglages compris. Dans les réglages, on
n'entendait que l'extrait lancé par « Écouter », qui s'arrêtait en quittant la
page : à l'accueil, la musique de Noël revenait.

- La priorité de l'événement ne vaut plus que pour « Selon l'endroit ».
  « Toujours le même » et « Ma sélection » gardent le choix du membre, même
  pendant un événement.
- Un extrait qu'on choisit (« Choisir », case de la sélection, morceau d'un
  endroit) devient la musique sans couture : il continue au lieu de s'arrêter
  en quittant les réglages.
- Avec « Selon l'endroit » pendant un événement, les réglages le disent et
  proposent « Garder mes choix » (coupe la priorité).

## Nouveautés du lecteur

- **Cœur** à côté du titre : ajoute le morceau en cours à « Ma sélection », ou
  l'en retire.
- **Morceau précédent** à côté de « Morceau suivant », dans une sélection ou
  un événement (30 morceaux de mémoire, le temps de la visite).
- **Spectre** : 24 barres qui suivent le son, avant le volume. Immobile (une
  image par seconde) quand les animations sont réduites.
- **Couper dans 15, 30 ou 60 min** : fondu de 8 s, puis musique coupée.
- **Tes plus écoutés** (Réglages → Son) : temps d'écoute par morceau sur cet
  appareil, les extraits exclus, les cinq premiers avec « Écouter », et
  « Remettre à zéro ». Gardé dans le navigateur (`sid-musique-ecoutes-v1`).

Guide mis à jour.

## Vérifié

- Navigateur, pendant Noël (`e2e-lot124`, 19 points) : Néon dans les réglages
  et à l'accueil ; extrait choisi qui continue sans repartir du début, puis à
  l'accueil ; avis et « Garder mes choix » ; précédent, cœur, spectre dessiné,
  minuteur ; temps d'écoute enregistré et affiché.
- Minuteur à horloge accélérée : « 1 min » restante à 14 min, musique coupée
  à 15 min.
- Tests du lecteur des lots 119 et 121, affichage des réglages sur téléphone
  (360 px, texte très grand), compilation, contrôle des secrets.
