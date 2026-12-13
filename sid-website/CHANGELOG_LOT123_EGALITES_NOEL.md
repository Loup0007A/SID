# Lot 123 — Égalités dans les mini-jeux de Noël

Migration : `supabase/migrations/0148_egalites_noel.sql` (rejouable). Tant
qu'elle n'est pas lancée, les pages gardent les anciennes règles.

## Calendrier de l'avent : ex æquo

Avant, à score égal sur une case, le score obtenu le premier passait devant.

- Même score, même place. Le suivant prend la place d'après : deux 2es, puis
  un 4e.
- Les ex æquo se partagent les points des places qu'ils occupent, arrondis en
  dessous. Deux 2es : (80 + 65) / 2 = 72 chacun. Trois 1ers : (100 + 80 + 65)
  / 3 = 81 chacun. Au-delà du barème, les places valent les points de
  participation.
- Classement de l'événement : mêmes points, même rang, donc même tranche de
  récompense à la distribution.
- Pages : « 2e= » sur la case et au classement, avec une légende ; « ex
  æquo » sous ton rang ; règle ajoutée en haut du calendrier.
- `_avent_places` et `avent_case_scores` rendent le nombre d'ex æquo
  (`ex_aequo`).

## Défis : manche décisive

Avant, à égalité, chacun reprenait sa mise.

- Le lanceur et l'agent rejouent une **manche décisive** : une nouvelle
  partie, la même pour les deux (nouvelle graine), sans nouvelle mise. Les
  mises restent en jeu, et le meilleur score emporte le pot comme une manche
  ordinaire, commission comprise.
- Encore égalité : une autre manche décisive, jusqu'à 3. Après la dernière,
  chacun reprend sa mise.
- Chacun a le délai des défis (48 h) pour jouer. Une partie commencée et pas
  finie en 30 min compte 0, une partie pas jouée à temps aussi. Si aucun des
  deux ne joue vraiment, les mises sont rendues.
- Chacun ne voit le score de l'autre qu'une fois la manche jouée des deux
  côtés.
- Pages :
  - section « Manches décisives » en haut de la salle des défis ;
  - fenêtre de jeu et bilan dédiés ;
  - « manche décisive à jouer » sur l'accueil ;
  - scores de la manche décisive dans « Mes résultats » et « Derniers
    duels » ;
  - règle dans l'en-tête et dans le guide.
- Notifications : égalité, à toi de jouer, encore égalité, résultat.
- Administration → Économie → Défis : « Manches décisives à égalité », de 0
  à 5. Avec 0, les mises sont rendues tout de suite, comme avant.
- Table `defis_decisives`, statut de manche `decisive`. Fonctions
  `defi_decisive_jouer`, `defi_decisive_terminer`, `defi_decisive_abandonner`.
  Échéances dans `_defis_echeances`.

## Vérifié

- SQL, en local, sur une base de test : places et points partagés à deux et
  à trois ex æquo ; deux manches décisives puis victoire (solde +1 900 z,
  défi clos) ; personne ne joue (mises rendues, pas de nouvelle manche) ; un
  seul joue (il gagne) ; réglage 0 (mises rendues).
- Navigateur (`e2e-egalites`, 17 points) : 2e= et +72 sur la case et dans
  « Scores du jour », légende, accueil, carte, partie commencée puis
  abandonnée, attente de l'autre, règlement, résultat « puis 0 – 120 en
  manche décisive », notification.
- Affichage du calendrier et des défis sur téléphone, compilation, contrôle
  des secrets.
