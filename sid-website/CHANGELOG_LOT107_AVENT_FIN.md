# Lot 107 — Avent : les huit derniers jeux

Migration : `0144_avent_derniers_jeux.sql` (rejouable). Elle déclare les huit
jeux, leurs limites anti-triche, les place sur les cases 17 à 24 quand aucun
jeu n'y est encore choisi, et publie une note dans le journal.

Chaque jeu a une mécanique que les seize premiers n'ont pas, se joue d'abord
au doigt (gestes larges, zones de toucher généreuses) et garde le clavier et
la souris. Le code d'un jeu n'est toujours téléchargé qu'au moment d'y jouer.

| Case | Jeu | En bref | Durée |
| --- | --- | --- | --- |
| 17 | Les Boules du sapin | Lance-boules : vise (trajet en pointillés jusqu'au premier rebond), 3 de la même couleur se décrochent, ce qui ne tient plus tombe ; la chaussette échange la boule ; une rangée descend régulièrement et après des tirs ratés | 3 min au plus |
| 18 | Les Lutins farceurs | Des lutins sortent des paquets de l'atelier : doré rapide, casqué en deux tapes, Père Noël à éviter ; séries ×2, ×3, ×4 | 60 s |
| 19 | L'Ascension du sapin | Le lutin rebondit seul de branche en branche, il suit le doigt ; nuages d'un seul rebond (ils se reforment), glace qui casse, traîneaux qui glissent, ressorts, bonshommes de neige à écraser | 3 min au plus |
| 20 | La Fusion des cadeaux | 2048 de Noël : du flocon à l'étoile, puis la comète | 2 min 30 |
| 21 | La Découpe des friandises | Tranche au doigt ce qui vole dans la cuisine ; combos d'un même geste ; pétards à éviter ; 3 vies | 2 min au plus |
| 22 | Le Golf sur glace | 9 trous : lance-pierre au doigt, murs qui renvoient, congères, sucres d'orge rebondissants, trous dans la glace, moulin | 9 trous |
| 23 | La Défense du village | Le charbon tombe : chaque toucher envoie une boule de neige du fort le plus proche, son éclat arrête tout ce qui le traverse (réactions en chaîne) ; corbeaux, charbon qui se divise, comètes ; maisons rebâties toutes les deux vagues | 10 vagues |
| 24 | Le Chargement du traîneau | Puzzle de blocs : glisser les paquets dans le traîneau, lignes et colonnes pleines livrées ; si rien ne rentre, le traîneau part tel quel (−10 s) | 3 min |

## Équilibre

Des robots ont joué chaque jeu (graines fixes) à deux niveaux : « bon
joueur » (temps de réaction et précision humains) et « surhumain ». Les
limites de `avent_jeux` sont au-dessus du surhumain :

| Jeu | Bon joueur | Surhumain | `score_max` | `score_par_seconde` |
| --- | --- | --- | --- | --- |
| Boules du sapin | ~16 700 (100 pts/s) | ~9 400 | 40 000 | 160 |
| Lutins farceurs | ~3 600 | ~5 800 (112 pts/s) | 12 000 | 200 |
| Ascension du sapin | ~1 400 | ~1 800 (21 pts/s) | 9 000 | 45 |
| Fusion des cadeaux | ~5 200 | ~15 600 (104 pts/s) | 60 000 | 250 |
| Découpe des friandises | ~3 000 | ~3 600 (31 pts/s) | 12 000 | 70 |
| Golf sur glace | — | 1 800 au plus (9 trous en un) | 1 800 | 90 |
| Défense du village | ~14 900 (97 pts/s) | ~14 100 | 30 000 | 160 |
| Chargement du traîneau | ~3 300 | ~6 400 (57 pts/s) | 25 000 | 120 |

Corrections tirées de ces parties :

- **Ascension** : chaque branche est atteignable depuis la précédente
  (l'écart de côté dépend de la hauteur à franchir) ; un nuage crevé se
  reforme au bout de 3 s (avant, rater la suite après un nuage bloquait la
  partie pour de bon) ; les bonshommes de neige ne se posent plus en plein
  sur le chemin.
- **Défense** : 10 vagues au lieu de 12, charbon un peu plus rapide au début
  et moins nombreux, pour une partie complète d'environ 2 min 45.
- **Boules du sapin, Ascension, Découpe** : durée plafonnée (3 min, 3 min,
  2 min), pour qu'un très bon joueur ne joue pas sans fin.
- **Golf** : un robot a résolu les 9 trous (tous faisables, coup minimal 1 ou
  2) ; les par (2 à 4) laissent de la marge.

## Téléphone

- Les 24 jeux ont été joués au doigt dans un navigateur de téléphone simulé
  (iPhone SE 320 × 568, Pixel 5, Galaxy S8) : cadre entier à l'écran, aucun
  défilement pendant les gestes, glissements, tapes, glisser-déposer et
  lance-pierre reconnus, aucune erreur.
- Golf : la consigne de départ s'efface au premier coup (elle cachait le
  drapeau du premier trou).
- Téléphone couché : le jeu prend toute la hauteur libre (le mode d'emploi
  se masque) et le compte à rebours invite à le redresser ; plus de reflet
  gris au toucher ni de menu au toucher long sur le canevas.
- Les flèches d'échange de la chaussette sont dessinées (le glyphe n'était
  pas dans la police allégée).

## Lisibilité pendant Noël

Le thème de Noël met un fond rouge : en contraste renforcé, les libellés
roses et bleus posés dessus (« Dossier central », « Économie », « S.I.D. »,
« Discussions », « Tout marquer lu ») tombaient à 4,3:1. Ces couleurs
d'accent tirent maintenant vers le blanc en contraste renforcé (4,8:1). Sur
la page des titres, « À chercher maintenant, pendant Noël » était écrit en
vert d'eau fixe, illisible sur les cartes crème (1,3:1) : il prend le vert du
thème, foncé sur carte claire, clair sur fond sombre.
