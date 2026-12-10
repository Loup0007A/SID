# Lot 111 — Défis : essais, plusieurs adversaires, ménage

## À lancer

`supabase/migrations/0146_defis_essais_places.sql` (après la 0145). Rejouable.
Elle reprend les défis existants : manches jouées et en cours gardées, défis
annulés, expirés ou refusés effacés. Tant qu'elle n'est pas passée, la page Défis
affiche « Les défis se mettent à jour ».

## Trouver un jeu

- Recherche (nom, description, famille) et quatre familles : Réflexes, Adresse,
  Réflexion, Mémoire et rythme.
- Chaque jeu a une courte description (`resume` et `genre` dans
  `components/avent/jeux/index.ts`) et son record.
- Sur téléphone, le jeu choisi s'affiche au-dessus de la liste.

## Essais du lanceur

- On s'essaie au jeu avant de défier : 3 essais par jeu et par jour (réglable,
  1 à 20). Chaque essai a sa propre partie ; on défie avec le score de l'essai
  de son choix (le meilleur est signalé), le jour même ou le lendemain. Un essai
  sert à un seul défi.
- Plus d'essais : la page propose d'utiliser un objet « Essais de défi » déjà en
  poche, sinon de l'acheter (achat et utilisation en un geste,
  `defi_essais_acheter`).
- Nouvel effet d'objet `defi_essais` (+N essais, valables sur tous les jeux).
  La 0146 met en vente « Essais de défi » : +3 essais, 15 000 z, vendu par le
  S.I.D. ; prix et quantité se règlent dans la boutique.
- Contrôle des scores comme au calendrier ; un essai trop rapide ou pas fini
  (30 minutes) ne compte pas mais est décompté.

## Plusieurs adversaires

- Un défi lancé à tout le S.I.D. a un nombre de places (1 à 10, réglable) :
  chaque agent qui le relève mise autant et joue contre le score du lanceur.
- Le lanceur engage une mise par place. Chaque manche est réglée dès qu'elle est
  jouée (commission de 5 % sur le pot de la manche) ; les places non prises lui
  sont rendues à la clôture.
- Un défi lancé à un agent précis garde une seule place.
- La carte montre les places libres et les scores déjà faits.

## Ménage

- Un défi retiré, refusé ou expiré sans que personne l'ait relevé est effacé de
  la base (mise rendue, notification si besoin).
- Un défi déjà relevé peut être clos : plus personne ne le relève, les places
  non prises sont rendues.
- Les essais sont effacés après deux jours.

## Base

- Tables `defis_manches` (une par agent qui relève), `defis_essais`,
  `defis_credits`. `defis` perd les colonnes de l'ancienne manche unique et
  gagne `places`, `clos_at` ; statuts `ouvert` / `clos`.
- Réglages `essais_jour`, `places_max` (Administration → Économie → Défis, avec
  l'objet en vente et les essais de la semaine).
- La 0145 se relance après la 0146 (`_defi_json` en plpgsql, index sur
  `termine_at` conditionnel) ; les contraintes d'effets de la 0101 et de la 0137
  passent en `not valid` pour se relancer avec les effets ajoutés plus tard.
- Accueil, Gazette, palmarès, classement et records comptent par manche.

## Vérifié

- Rejeu des trois sites sur base vide : 184 migrations, 149 se relancent (la
  0146 comprise) ; audit de sécurité : 0 échec.
- Conversion d'une base 0145 avec des défis dans tous les états : soldes
  inchangés, manches gardées, le reste effacé.
- 65 contrôles SQL à six joueurs : essais et limite, achat, objet en poche,
  places, commission, égalité, retrait, refus, expiration avec ou sans manche,
  abandon, rejet, bac à sable, accueil, Gazette, administration, droits.
- Parcours dans Chromium (téléphone 390 px et écran large) : recherche, familles,
  trois essais, défi à deux places, achat d'essais, deux agents qui relèvent,
  clôture, résultats, suppression d'un défi sans réponse ; aucune erreur.
- Tests d'affichage (6 modes, 360 px) sur la page et sur la page avec un jeu
  choisi ; `tsc`, `eslint`, `next build`, fichiers communs, secrets.
