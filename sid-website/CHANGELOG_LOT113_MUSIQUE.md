# Lot 113 — Musique du site

Aucune migration.

## Les morceaux

Quatre boucles originales, composées pour le S.I.D. et calculées par le
synthétiseur de `scripts/musique` (aucun échantillon ni enregistrement tiers).
Domaine public (CC0, `public/musique/LICENCE.txt`).

| Morceau | Où | Style |
| --- | --- | --- |
| Filature | le Dossier Central | jazz feutré en ré mineur, vibraphone et piano électrique, balais |
| Veillée | tout le site pendant Noël, calendrier de l'avent | valse en fa majeur, célesta, pizzicati, harpe, grelots |
| Salle de jeux | roue, défis, simulations (et l'avent hors Noël) | 8 bits adouci en do majeur |
| Déclassifié | récap de l'année | cinéma en do mineur, cordes, cuivres, tambours, tic-tac |

MP3 de 550 à 760 Ko, gardés un an en cache (version dans le nom du fichier).

## Le lecteur

- Bouton aux notes dans l'en-tête : met ou coupe la musique. Égaliseur quand
  elle joue, barre rouge quand elle est coupée.
- Coupée par défaut. Une bulle propose « Écouter » ou « Plus tard » une seule
  fois par appareil. Rien ne se télécharge tant qu'elle reste coupée.
- Réglages → **Son** : marche/arrêt, volume, musique des fêtes, morceau selon
  la page ou toujours le même. Gardé sur l'appareil.
- Boucles sans couture : le fichier est relancé à chaque tour, sa queue
  recouvre la reprise.
- Fondu enchaîné quand la page change de morceau ; chaque morceau reprend là
  où on l'avait laissé.
- Coupée quand l'onglet est caché, reprise au retour.
- Baissée pendant un mini-jeu, coupée pendant la Chorale et le Carillon (jeux
  de notes).
- Après un rechargement, le navigateur attend un geste : elle repart au premier
  clic ou toucher.

## Fichiers

- `src/lib/musique/pistes.ts` (morceaux, page → morceau), `moteur.ts` (Web Audio).
- `src/components/musique/Musique.tsx` (bouton, invitation, choix du morceau,
  sourdine), `src/components/settings/SonSettings.tsx`.
- `scripts/musique/` : `synthe.py`, `morceaux.py`, `rendre.py`, README.
- Guide : question « Comment mettre ou couper la musique ? ».

## Vérifié

- Boucles rejouées comme sur le site : pas de saut aux coutures, pas de
  saturation.
- Navigateur : coupée par défaut sans téléchargement, invitation, lecture,
  changement de morceau, reprise après rechargement, volume, morceau imposé,
  arrêt.
- Tests d'affichage `/dashboard`, `/dashboard/settings`, `/dashboard/roue`
  (24/24), build.
