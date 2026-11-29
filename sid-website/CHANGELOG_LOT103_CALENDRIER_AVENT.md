# Lot 103 : calendrier de l'avent

Migrations : `0134_calendrier_avent.sql`, `0135_devlog_calendrier_avent.sql`
(après 0133). Rejouables.

## Pour les membres (Le S.I.D. → Calendrier de l'avent)

- 24 cases, une par jour à partir du 1er décembre (heure de Paris). Une case
  ouverte reste jouable jusqu'à la clôture (25 décembre, 0 h).
- Chaque case lance un mini-jeu à score, dessiné aux couleurs du thème
  choisi. Les 7 premières :
  1. Baby-foot des lutins (match de 90 s)
  2. Bowling des bonshommes de neige (5 manches)
  3. Le Glouton du réveillon (labyrinthe, 3 vies)
  4. Casse-cadeaux (casse-briques, 3 vies)
  5. Le Traîneau (serpent)
  6. Bataille de boules de neige (45 s)
  7. Pile de cadeaux (empilement)
- Doigt, souris ou clavier. 3 essais par case et par jour ; une partie
  abandonnée compte.
- Points d'une case : 1 000 × ton meilleur score ÷ le meilleur score de la
  case, plus 100 si tu l'as jouée le jour de son ouverture. Le classement
  additionne les cases. Les comptes en bac à sable jouent sans être classés.
- La page montre le classement, les récompenses prévues, le podium de
  chaque case et les avantages en cours.
- Notification « Calendrier de l'avent » (réglable) : case du jour ouverte,
  récompense reçue.

## Pour les admins Économie (Administration → Avent)

- Date d'ouverture de la case 1, heure de clôture, essais par jour, bonus du
  jour, calendrier ouvert ou en pause.
- Jeu de chaque case (un jeu peut resservir ; sans jeu : « Bientôt »).
- Récompenses par tranche de rangs, sans chevauchement :
  - zénis (suivent les réformes monétaires) ;
  - renommée ;
  - un avantage temporaire, de 1 h à 90 jours :
    - bouclier anti-farces ;
    - roue doublée : les gains en zénis de la roue du jour sont doublés ;
    - renommée majorée : chaque gain de renommée reçoit un supplément
      de 5 à 200 %.
- Distribution en un clic après la clôture, une seule fois par édition.
  Les gagnants sont prévenus ; les admins sont prévenus à la clôture.
- Parties rejetées par le contrôle des scores, avec le motif.

## Contrôle des scores

Chaque partie est ouverte et fermée par le serveur. Selon le jeu : durée
minimale (sauf score nul), score maximal, score par seconde de jeu. Un
score impossible est refusé et noté.

## Édition suivante

Changer l'année de la date d'ouverture démarre une nouvelle édition :
scores, annonces et distribution repartent de zéro (les anciens restent en
base).

## Ajouts (salle d'essai, graphismes)

- **Salle d'essai** (Administration → Avent) : chaque mini-jeu se lance sans
  passer par le serveur, même pour une case pas encore ouverte. Aucun essai
  consommé, aucun score enregistré, aucun effet sur le classement. Le
  meilleur score d'essai s'affiche à côté du jeu jusqu'au rechargement.
- **Graphismes** : décors (ciel étoilé, collines, village, guirlande, toit),
  sprites redessinés (lutins, bonshommes de neige, rennes, Père Noël,
  paquets à nœud, glouton et lutins du labyrinthe), particules, textes de
  points, secousses et éclairs aux moments forts. Moteur commun dans
  `moteur.ts` (`Effets`, `ciel`, `collines`, `sapin`, `bille`, `etoile`).
  Les règles et les scores ne changent pas.

## Réglages de difficulté (migration 0136)

- **Bowling** : trois appuis (départ, direction, puissance), verglas qui
  fait dériver la boule à chaque lancer (flèche sur la piste), gestes plus
  rapides à chaque manche, quilles qui ne tombent que si elles sont heurtées
  assez fort. 10 points par quille, strike +100, spare +50 (1 000 au plus).
- **Baby-foot** : chaque barre bouge seule (un doigt par barre, la barre la
  plus proche de la souris, ou ↑ ↓ / 1 2 3 puis ← → au clavier).
- **Bataille de boules de neige** : chaque lutin touché accélère le jeu de
  4,5 % (croissance exponentielle, ×4 au plus) ; un bonhomme touché la fait
  redescendre un peu.
- **Glouton** : vitesse exponentielle d'un niveau à l'autre (glouton ×1,10,
  lutins ×1,15, peur ×0,82).
- **Casse-cadeaux** : 2 à 12 points par paquet (+50 par niveau), paquets à
  2 ou 3 coups en haut, boule qui accélère à chaque renvoi, luge qui
  rétrécit.
- **Pile de cadeaux** : 25 points par paquet, 40 pour un dépôt parfait.
- **Traîneau** : consigne de départ lisible (pastille sombre sur la neige).

## Nouveaux jeux et entraînement (migration 0137)

- **4 nouveaux jeux**, placés dans les cases 8 à 11 (si elles étaient
  vides) :
  - **Livraison par la cheminée** (60 s) : lâcher les cadeaux depuis le
    traîneau dans les cheminées qui défilent ; 50 points + 10 par livraison
    d'affilée ; une cheminée qui fume coûte 30 points.
  - **Course de luge** : sauter (plus haut en gardant appuyé) par-dessus
    rochers et bonshommes de neige ; 1 point tous les 12 px, 25 par étoile.
  - **Mémoire des boules de Noël** (75 s) : paires de boules, 100 points
    + 20 par paire d'affilée (+200 au plus), −10 par erreur, +200 par
    plateau ; les plateaux grandissent.
  - **Le Carillon** : rejouer la mélodie des cloches, une note de plus par
    manche ; 25 points par note ; deux fausses notes permises. Avec du son.
- **Glouton** : environ 2,5 fois plus de points (chocolat 25, étoile 120,
  lutins 500 à 4 000, niveau 1 200).
- **Entraînement des membres** (page du calendrier) : 3 essais hors
  classement par jeu du calendrier (réglable dans Administration → Avent),
  comptés par le serveur. Au-delà, des **essais d'entraînement** obtenus en
  utilisant un objet de la boutique doté du nouvel effet « Essais
  d'entraînement (avent) » (1 à 50 essais par exemplaire, valables sur tous
  les jeux). La salle d'essai des admins reste sans limite.

## Glouton : points divisés par 6 (migration 0138)

Chocolat 4, étoile 20, lutins 80, 160, 320 et 640, niveau vidé 200 (au lieu
de 25, 120, 500 à 4 000 et 1 200). Contrôle des scores : 25 000 au plus,
140 par seconde.

## Points par place (migration 0139)

Chaque case devient un petit classement. Les places rapportent des points
fixes selon un barème réglable dans Administration → Avent : par défaut
100, 80, 65, 55, 48, 42, 37, 33, 30, 27, 24, 21, 18, 16, 14, 12, 10, 8, 6,
5 pour les 20 premiers, puis 2 points de participation. Ex aequo : le score
obtenu le premier passe devant. Un score nul ne rapporte rien. Le bonus du
jour s'ajoute ; il passe de 100 à 10 s'il était resté à sa valeur
d'origine. Le classement de l'événement additionne les cases ; les
récompenses restent distribuées à la clôture. La fenêtre d'une case montre
ta place et les points de chaque place du podium.

## Scores du jour (migration 0140)

Sur la page du calendrier, l'encadré « Scores du jour » montre le score et
les points de tous les joueurs de la case du jour (100 premiers, ta ligne
en plus si tu es plus bas). Un menu permet d'afficher une autre case déjà
ouverte. La liste se met à jour après chaque partie.

## Carillon plus dur (migration 0141)

Le Carillon devient une grille de carrés. À chaque manche : mélodie
entièrement nouvelle, une note de plus (3 à la 1re manche), lecture plus
rapide, un carré de plus (4 au départ, 20 au plus, chacun avec sa couleur,
son symbole et sa note). Une seule fausse note permise : la manche
recommence alors avec une autre mélodie. 25 points par note d'une mélodie
réussie.

## Cinq jeux de plus et cheminée revue (migration 0142)

Cases 12 à 16 :

- **La Couronne de l'avent** (12) : lancer des boules sur une couronne qui
  tourne sans toucher celles déjà accrochées. Niveaux de plus en plus
  rapides, rotation variable puis inversée, boules déjà posées, sucres
  d'orge à décrocher (+25), bonus de 50 × niveau.
- **Le Renne volant** (13) : passer entre cheminées et stalactites. 10 par
  passage, 5 par étoile ; ça accélère et se resserre.
- **La Hotte du Père Noël** (14) : attraper cadeaux (10) et étoiles (30),
  éviter le charbon (3 vies). Série ×2 dès 10, ×3 dès 25.
- **Les Friandises de Noël** (15) : alignements de 3 sur 90 s, cascades
  multiplicatrices, mélange automatique quand plus aucun coup n'existe.
- **La Chorale des lutins** (16) : notes sur 4 couloirs (D F J K), Parfait
  20 / Bien 10 × série (jusqu'à ×4), concert de 2 minutes, 300 points par
  vie restante.

Livraison par la cheminée : ombre de visée en pointillés (dorée quand le
cadeau tombera dans la cheminée), le cadeau doit franchir le rebord
(toit ou flanc : −10), +25 en plein centre, maisons illuminées à points
doubles, décor redessiné. Le moteur gagne de petits sons (`note`).

Les plafonds anti-triche des six jeux sont mis à jour ; une entrée de
devlog annonce les nouveautés.
