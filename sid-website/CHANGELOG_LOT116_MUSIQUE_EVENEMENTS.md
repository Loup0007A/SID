# Lot 116 — Musique : un morceau par événement

Aucune migration.

## Dix morceaux de plus (vingt-quatre en tout)

| Événement | Morceau | Style |
| --- | --- | --- |
| Saint-Valentin | Roseraie | ballade, flûte et piano électrique |
| Grande Chasse | Brasombre | chasse épique en 6/8 : cors, galop des cordes, tambours, chœur |
| Poisson d'avril | Farce sous-marine | xylophone, bulles, sifflet à coulisse |
| Pâques | Les cloches reviennent | harpe, flûte, volée de cloches, oiseaux |
| 1er mai | Brin de muguet | valse lente, guitare, clochettes |
| Fête de la musique | Scène ouverte | funk : basse, guitare, cuivres |
| 14 juillet | Défilé | fanfare, tambours, feux d'artifice au loin |
| Halloween | Bal du manoir | valse macabre : xylophone, clavecin, orgue, thérémine |
| 11 novembre | Bleuets | recueilli : cor, cordes, sonnerie lointaine, cloche |
| Élection du Dictateur | Proclamation | apparat : trompettes, orgue, timbales, clavecin |

Noël garde Veillée. L'élection prise par la force joue Dernier assaut, et
n'apparaît dans les réglages que lorsqu'elle est affichée.

Compositions originales (`scripts/musique/evenements.py`), avec de nouveaux
sons : cor, xylophone, cloche d'église, orgue à tuyaux, clavecin, thérémine,
bulles, sifflet à coulisse, chants d'oiseaux, feux d'artifice. Domaine public
(CC0).

## En priorité pendant l'événement

- L'événement suivi est celui affiché sur le site (`html[data-theme]`) :
  le lecteur change de morceau dès que le thème change.
- Son morceau passe partout, quelle que soit la façon de choisir, sauf dans
  les mini-jeux et le récap (le calendrier de l'avent compte pour Noël).
- Une case « Musique de l'événement en priorité » (lecteur et réglages)
  l'enlève ; le morceau habituel revient.
- Pendant un événement, la liste du lecteur règle le morceau de cet
  événement.

## En accès libre

- Les dix morceaux sont dans le genre « Événements » (avec Veillée et Boîte à
  neige), choisissables partout et toute l'année.
- Réglages → Son → Événements : le morceau de chaque événement, modifiable.
  Les badges du catalogue indiquent l'événement de chaque morceau.
- L'ancien choix « Pendant les fêtes » devient le morceau de Noël.

## Divers

- Le lecteur ne dépasse plus le bas de l'écran (petits téléphones, texte
  agrandi) : il défile.

## Vérifié

- Niveaux, équilibre et coutures des dix boucles.
- Navigateur : chaque événement joue son morceau (y compris l'élection par la
  force), choix depuis le lecteur et les réglages, priorité retirée puis
  remise, morceau d'événement choisi hors saison, mini-jeux, reprise de
  l'ancien réglage. Le Lot 115 (fichiers du membre) repasse.
- Rien hors de l'écran à 360 px, texte normal et très grand.
- Tests d'affichage `/dashboard`, `/dashboard/settings`, `/dashboard/roue`,
  build, fichiers communs, secrets.
