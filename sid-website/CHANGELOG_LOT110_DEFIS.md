# Lot 110 — Défis entre agents

## À lancer

`supabase/migrations/0145_defis.sql` (après la 0144). Rejouable. Sans elle, la page
Défis affiche « Les défis arrivent bientôt » et le reste du site ne change pas.

## Défis (`/dashboard/defis`)

- Un agent en défie un autre, ou tout le S.I.D., sur un des 24 mini-jeux du
  calendrier, avec une mise facultative (0 : pour l'honneur).
- Le lanceur joue sa manche tout de suite ; son score est affiché. L'adversaire a
  48 h pour relever le défi en misant autant, et joue une seule manche sur la même
  graine.
- Le meilleur score emporte les deux mises, moins 5 % versés à la caisse commune.
  Égalité : chacun reprend sa mise. Refus, annulation ou délai passé : mise rendue
  au lanceur.
- Abandon : pour le lanceur, défi annulé et mise rendue ; pour l'adversaire, 0.
  Une manche pas finie au bout de 30 minutes compte comme abandonnée (tâches
  automatiques).
- Scores contrôlés comme au calendrier (`avent_jeux` : durée minimale, maximum,
  score par seconde). Un score rejeté annule le défi du lanceur, compte 0 pour
  l'adversaire.
- Page : défis à relever (score à battre), lancer un défi, défis en attente,
  résultats avec bouton « Revanche », classement des duellistes, derniers duels,
  records des 24 jeux (calendrier et défis confondus).
- « Le défier » sur le dossier d'un agent : la page s'ouvre avec lui comme
  adversaire (`?contre=<id>`, et `?jeu=<clé>`).
- Comptes en bac à sable : défis sans mise, entre comptes de test, hors palmarès,
  records et Gazette.

## Ailleurs

- Accueil, « À faire » : case du jour de l'avent pas encore jouée, défis qui
  t'attendent, défis ouverts à tous (`accueil_a_faire()`).
- Gazette : rubrique « Duels » (plus grosses mises, duelliste de la semaine) ; un
  duel avec mise peut faire la une.
- Notifications « Défis » (défi reçu, résultat, refus, expiration), réglables dans
  Réglages → Notifications. Pas de doublon « Argent reçu » pour un gain de défi.
- Administration → Économie → Défis : ouverts ou non, mise maximale (1 000 000 z),
  commission (5 %, 25 % au plus), délai (48 h), défis en attente par agent (5),
  chiffres de la semaine. Changements notés au journal d'audit.
- Guide : chapitre « Les défis », entrée « Défi » au lexique. Devlog : entrée du lot.

## Mini-jeux : même graine, même partie

Les éclats, secousses et traînées puisaient dans le hasard de la partie : deux
joueurs avec la même graine voyaient des obstacles différents dès le premier effet
(luge : 0 obstacle sur 85 en commun entre 60 et 144 images/s). `Effets` a
maintenant son propre hasard (`fx.decor()`), et les tirages purement décoratifs
des jeux y passent (ascension, boules du sapin, chargement, cheminées, luge,
découpe). Luge, même graine, cadences et gestes différents : 85 obstacles sur 85
identiques. Rien ne change pour l'équilibre des jeux.

## Divers

- Contraste renforcé : le bandeau des conditions d'utilisation passe sur fond uni
  (4,2:1 sur le fond de Noël).
- `tests/pages.ts` : la page Défis entre dans les tests d'affichage.

## Vérifié

- Migrations des trois sites rejouées sur base vide (183, la 0145 se relance) ;
  audit de sécurité de la base : 0 échec.
- 53 contrôles SQL à cinq joueurs (mises, règlement, commission, égalité,
  refus, annulation, limites, solde, bac à sable, échéances, abandon, Gazette,
  administration, droits).
- Parcours complet dans Chromium sur le build de production, téléphone 390 px et
  écran large, contre une API locale : lancer, être prévenu à l'accueil, relever,
  gagner, égalité, revanche, adversaire choisi d'avance ; aucune erreur.
- Tests d'affichage (6 modes, 360 px) : Défis, accueil, Gazette.
- `tsc`, `eslint`, `next build`, fichiers communs, secrets.
