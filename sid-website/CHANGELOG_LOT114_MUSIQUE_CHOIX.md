# Lot 114 — Musique : plus de morceaux, plus de choix

Aucune migration.

## Cinq morceaux de plus (neuf en tout)

| Morceau | Style |
| --- | --- |
| Planque | lo-fi au calme, piano électrique, basse ronde, vinyle |
| Bossa du quai | bossa nova, guitare nylon, flûte, shaker et clave |
| Brume | nappes et piano feutré, sans percussion |
| Boîte à neige | berceuse de Noël en 6/8, boîte à musique, cordes |
| Poursuite | action d'espionnage, riff de guitare, orgue, cuivres |

Toujours des compositions originales calculées par `scripts/musique`
(nouveaux instruments : flûte, orgue, piano feutré, boîte à musique, basse
ronde, basse au médiator, shaker, cymbale, pleurage de bande). Domaine public
(CC0).

## Trois façons de choisir

- **Selon l'endroit** : un morceau pour chaque endroit (Dossier Central,
  pendant les fêtes, mini-jeux, récap). Par défaut, les mêmes qu'avant.
- **Toujours le même** : un seul morceau partout.
- **Ma sélection** : les morceaux cochés, à la suite ou au hasard. On passe
  au suivant après 1, 2, 3 ou 5 tours de boucle. La place dans la sélection
  est gardée pendant la visite.

Un réglage « morceau imposé » du Lot 113 devient « Toujours le même ».

## Mini-lecteur

Le bouton aux notes de l'en-tête ouvre un petit lecteur :
- marche ou arrêt, le morceau en cours et son style ;
- le morceau d'ici (ou de partout), ou « Morceau suivant » dans une sélection ;
- volume ;
- façon de choisir ;
- lien vers tous les réglages.

Il se ferme par un clic ailleurs ou Échap. Sur téléphone, il prend la largeur
de l'écran.

## Réglages → Son

- Musique et volume.
- Façon de choisir, avec le choix par endroit, ou les options de la sélection
  (au hasard, nombre de tours).
- **Les morceaux** : les neuf, avec style et durée de la boucle.
  - « Écouter » joue un extrait depuis le début, même musique coupée.
    L'extrait s'arrête en quittant les réglages.
  - « Choisir » (toujours le même) ou « Dans ma sélection » (sélection).

## Vérifié

- Coutures des nouvelles boucles, niveaux.
- Navigateur : panneau, choix pour l'endroit, sélection et morceau suivant,
  passage automatique après un tour, extrait puis retour, toujours le même,
  reprise des anciens réglages.
- Rien hors de l'écran à 360 px, même en texte très grand.
- Tests d'affichage `/dashboard`, `/dashboard/settings` (16/16), build.
