# Lot 117 — Musique : trois ou quatre morceaux par événement

Aucune migration.

## Vingt-six morceaux de plus (cinquante en tout)

| Événement | Morceaux |
| --- | --- |
| Saint-Valentin | Roseraie, **Lettre d'amour** (valse musette), **Slow du bal** (doo-wop) |
| Grande Chasse | Brasombre, **Traque** (pistage), **Retour de chasse** (trompes en 6/8) |
| Poisson d'avril | Farce sous-marine, **Abysses** (rêverie sous-marine), **Canular** (ragtime) |
| Pâques | Les cloches reviennent, **Chasse aux œufs** (pizzicati, clarinette), **Carillon de printemps** (cloches, orgue) |
| 1er mai | Brin de muguet, **Sous-bois** (matin en forêt), **Pique-nique** (folk) |
| Fête de la musique | Scène ouverte, **Électro de minuit** (house), **Rock du kiosque**, **Guinguette** (swing manouche) |
| 14 juillet | Défilé, **Bal des pompiers** (polka), **Bouquet final** (orchestre et feux d'artifice) |
| Halloween | Bal du manoir, **Citrouilles** (swing, thérémine), **Cimetière** (nappes sombres), **Chauves-souris** (8 bits) |
| 11 novembre | Bleuets, **Lettres du front** (piano et violoncelle), **Aube de la paix** |
| Noël | Veillée, Boîte à neige, **Traîneau** (big band et grelots), **Village sous la neige** (cantique) |
| Élection | Proclamation, **Campagne électorale** (jingle de meeting), **Dépouillement** (l'attente) |
| Élection par la force | Dernier assaut, **Couvre-feu** (industriel), **Loi martiale** (marche lente) |

Couvre-feu et Loi martiale sont rangés avec les musiques de tension, comme
Dernier assaut : la liste ne trahit pas un coup d'État avant la proclamation.

Compositions originales (`scripts/musique/evenements2.py`), écrites par
motifs posés sur les accords (`ecriture.py`). Nouveaux sons : accordéon,
clarinette, guitare saturée, vent, sirène. Domaine public (CC0).

## Pendant un événement

- Ses morceaux passent à la suite, deux tours de boucle chacun. Le premier
  est tiré au hasard, puis la suite reprend là où elle en était (le temps de
  la visite).
- « Morceau suivant » dans le lecteur.
- Dans le lecteur ou Réglages → Son → Événements, on peut imposer un seul
  morceau pour un événement, ou revenir à « ses morceaux, à la suite ».
- La priorité de l'événement (case du Lot 116) ne change pas.

## Réglages → Son

- Les morceaux des événements sont rangés par événement, en groupes
  repliables ; celui en cours est ouvert.
- Dans les listes, un groupe par événement.

## Vérifié

- Niveaux, équilibre et coutures des vingt-six boucles.
- Navigateur : les quatre morceaux de Noël en quatre « suivant », place
  gardée, morceau imposé pour Halloween puis retour à la suite, élection par
  la force, passage automatique après deux tours, groupes des réglages,
  extrait depuis un groupe, cinquante morceaux au catalogue. Les fichiers du
  membre (Lot 115) et la sélection repassent.
- Rien hors de l'écran à 360 px, texte normal et très grand.
- Tests d'affichage `/dashboard`, `/dashboard/settings`, build, fichiers
  communs, secrets.
