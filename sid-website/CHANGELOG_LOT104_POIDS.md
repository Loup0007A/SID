# Lot 104 — Pages plus légères

Aucune migration.

## Mesures (site local, compression gzip, membre connecté)

| Page | Avant | Après |
| --- | --- | --- |
| Accueil public | 505 Ko | 348 Ko |
| Tableau de bord | 759 Ko, 159 requêtes | 501 Ko, 119 requêtes |
| Calendrier de l'avent | 710 Ko | 482 Ko |

En production, Vercel sert le code en Brotli : les scripts y sont encore un
peu plus légers.

## Ce qui a changé

- **Plus de préchargement automatique des liens.** `next/link` téléchargeait
  le code et les données de chaque page dont un lien était visible : une
  vingtaine de pages à l'ouverture du tableau de bord (environ 200 Ko).
  Tous les liens passent par `src/components/Lien.tsx` : la page n'est
  préchargée qu'au survol, au focus ou au premier contact du doigt.
- **Polices allégées** (132 Ko → 47 Ko sur le tableau de bord, 233 Ko → 80 Ko
  sur l'accueil). Archivo n'utilise que la largeur normale et les graisses
  400 à 800 : l'axe de largeur est retiré et les graisses limitées. Les
  ligatures de code de JetBrains Mono et les tables inutiles sont retirées.
  Nouveaux noms de fichiers (`archivo-normal.woff2`…) pour passer le cache
  d'un an.
- **Photos de profil réduites.** Une photo de téléphone (2 à 5 Mo) était
  téléchargée par tous les membres qui voyaient son auteur en ligne. Elle
  est maintenant recadrée, réduite à 320 px et enregistrée en WebP
  (`src/lib/avatar.ts`) à l'inscription et au changement de photo. Les
  anciennes photos sont réduites automatiquement à la prochaine visite de
  leur propriétaire (une fois). Un GIF animé de moins de 300 Ko garde son
  animation.
- **Images du comptoir** (objets, boîtes) : 640 px au plus, en WebP, à
  l'envoi. Les images déjà en ligne ne changent pas.
- **Mini-jeux de l'avent chargés à la demande** : le code d'un jeu n'arrive
  qu'au moment d'y jouer (environ 25 Ko de moins sur la page du calendrier).
- **CSS** : l'organigramme et la messagerie ont leur propre feuille, chargée
  seulement sur leurs pages.

## Pas fait

- Le client Supabase (environ 50 Ko) est chargé en entier, temps réel
  compris : la cloche de notifications s'en sert sur toutes les pages.
- React, Next.js et le client Supabase représentent l'essentiel de ce qui
  reste (environ 200 Ko), et ne se réduisent pas sans tout réécrire.
