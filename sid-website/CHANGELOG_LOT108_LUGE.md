# Lot 108 — Course de luge : plus de plateau à 64 km/h

Pas de migration.

La vitesse plafonnait à 64 km/h au bout d'une minute et la piste n'évoluait
plus : qui tenait cette vitesse pouvait glisser sans fin, et le classement de
la case 9 récompensait la patience plutôt que l'adresse.

- La première minute ne change pas (250 → 640 px/s). Ensuite la luge gagne
  1 km/h toutes les 4 secondes, jusqu'à 120 km/h.
- Passé la minute, des corbeaux volent à hauteur de saut (un obstacle sur
  quatre au plus, de plus en plus fréquents) : on reste au sol, ils passent
  au-dessus du lutin ; un saut long et bien placé passe aussi par-dessus. Le
  premier est annoncé (« Corbeau : reste au sol ! »). Aucune étoile n'est
  posée sur leur trajet.
- Calcul en pas fixes de 1/240 s : même saut sur un écran 60 ou 120 Hz, et
  plus aucun obstacle ne peut « traverser » la luge à grande vitesse.

Robot qui connaît la piste (aucun enchaînement impossible jusqu'à 120 km/h) et
robots « humains » selon leur temps de réaction :

| Réaction | Fin de course | Vitesse | Score |
| --- | --- | --- | --- |
| 0 (parfait) | vivant à 400 s | 120 km/h | ~35 000 (87 pts/s) |
| 0,20 s | ~185 s | ~95 km/h | ~12 300 |
| 0,25 s | ~125 s | ~80 km/h | ~7 200 |
| 0,30 s | ~70 s | ~67 km/h | ~3 500 |

Les limites de `avent_jeux` (120 points par seconde, 100 000 au plus) restent
au-dessus du robot parfait.
