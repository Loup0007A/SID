# Lot 112 — Récap de l'année

## À lancer

`supabase/migrations/0147_recap_annee.sql` (après la 0146). Rejouable, ne modifie
aucune donnée : deux fonctions de lecture et une entrée du devlog. Tant qu'elle
n'est pas passée, la page affiche « Le récap arrive avec la migration 0147 ».

## Où

- Mon espace → **Récap de l'année** (`/dashboard/recap`).
- Bandeau sur l'accueil de décembre à fin janvier ; en janvier, il ouvre l'année
  qui vient de finir. Masqué avec la rubrique (Modération → Sites et rubriques).
- Sélecteur d'année : depuis 2025, ou depuis l'arrivée de l'agent.

## Les planches

Le dossier de l'agent, déclassifié planche par planche, comme une story :

1. Couverture : chemise kraft, année, photo agrafée, tampon « Déclassifié ».
2. Présence : heures sur le site, radar heure par heure, jours, record.
3. Missions : accomplies, rang le plus haut, la plus dure, rapports.
4. Zénis : gagnés, dépensés (hors mouvements internes), solde mois par mois,
   plus gros achat en ticket de caisse.
5. Renommée et titres obtenus.
6. Messages : nombre, part de chaque genre (dialogue, action, hors-RP,
   narration, dés), salon favori, jour favori.
7. Terrain : lieux visités, découvertes, routes, fiches du wiki, propositions.
8. Recrutement : tirages, meilleure recrue (carte holographique), dex.
9. Salle de jeux : roue, calendrier de l'avent, défis, simulations, raids.
10. Farces (faites, subies, pouvoir préféré), mariage, sondages.
11. Profil d'agent.
12. Fiche d'agent à garder.

Une planche n'apparaît que si elle a quelque chose à montrer.

- Comparaisons anonymes : « Dans les 10 % … », seulement pour la moitié haute
  du classement, jamais les chiffres des autres. Comptes du bac à sable exclus.
- Profil : la catégorie où l'agent se classe le mieux (Agent de terrain,
  Éclaireur, Joueur invétéré, Recruteur, Financier, Informateur, sinon Agent
  dormant), avec « Oiseau de nuit » ou « Lève-tôt » si au moins 35 % de son
  temps tombe la nuit (22 h – 6 h) ou le matin (6 h – 10 h).

## Lecteur

- Plein écran sur téléphone, carte 9:16 sur ordinateur, flèches à côté.
- Toucher à droite pour avancer, à gauche pour revenir, glisser, appui long
  pour une pause, glisser vers le bas pour fermer. Clavier : flèches, Espace
  (pause), Échap. Pause automatique quand l'onglet est caché.
- Le focus reste dans le lecteur ; chaque planche a un texte pour les lecteurs
  d'écran.
- Animations : barres de caviardage qui se retirent, chiffres qui défilent,
  tampons encreurs (la carte tressaille, courte vibration sur téléphone),
  chaque planche posée sur la précédente. Avec les animations calmes
  (Réglages → Affichage), tout s'affiche d'un coup.

## Fiche finale

- Année, photo, profil et six chiffres de l'année.
- « Enregistrer l'image » : PNG 1080 × 1920 (tampon à l'encre usée, grain du
  papier). « Partager » quand l'appareil sait partager une image.
- L'image est dessinée dans le navigateur ; rien n'est envoyé.

## Fichiers

- `src/app/dashboard/recap/` : page et `recap.css`.
- `src/components/recap/` : `planches.tsx`, `briques.tsx` (caviardage,
  compteurs, tampons, radar, barres, carte), `Lecteur.tsx`, `FinDossier.tsx`,
  `fiche.ts` (image), `RecapBandeau.tsx`.
- `src/types/recap.ts`.
- Police pochoir Big Shoulders Stencil, licence OFL
  (`public/fonts/big-shoulders-stencil.woff2`, `OFL-big-shoulders.txt`),
  téléchargée seulement là où elle sert.

## RPC

- `recap_annee(p_annee int default null)` : dossier du membre connecté (année en
  cours par défaut).
- `recap_dispo()` : années disponibles.

## Vérifié

- 0147 passée deux fois, rejeu complet sur base vide, audit de sécurité sans
  échec.
- Navigateur (téléphone 390 px, ordinateur, animations calmes, agent sans
  activité) : 12 planches sans débordement, gestes et clavier, image générée.
- Tests d'affichage `/dashboard` et `/dashboard/recap` (16/16), build.
