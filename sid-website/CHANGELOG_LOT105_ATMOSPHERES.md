# Lot 105 — Atmosphères des événements

Aucune migration.

Pendant une fête, le motif plat du fond (formes en transparence) et les
particules CSS sont remplacés par une **scène peinte**, propre à chaque
événement, et des **particules en profondeur** : les proches sont plus
grandes, plus rapides et floues, les lointaines petites et pâles, un vent
par rafales les pousse toutes. Les décors existants (guirlandes, traîneau,
Cupidon, Brasombre, cérémonie de l'élection…) restent par-dessus.

| Événement | Scène |
| --- | --- |
| Noël | Crépuscule d'hiver : sommets rosis (ombres sur les faces), nuages effilés éclairés par en dessous ; village autour de son église (vitraux, clocher), maisons aux toits chargés de neige dont les cheminées fument et où un feu danse derrière certaines fenêtres ; grand sapin de la place aux guirlandes qui clignotent et à l'étoile qui pulse, réverbères ; étang gelé qui reflète les lumières ; étoile du berger, étoiles qui scintillent, étoile filante de temps en temps ; neige en trois profondeurs qui scintille au sol |
| Halloween | Lune des moissons voilée de nuages, manoir, cimetière, citrouilles dont la bougie vacille ; brume qui rampe, feuilles mortes |
| Saint-Valentin | Roseraie au soir, lumières floues, toits dans la brume rose ; pétales de rose qui tournoient, cœurs flous |
| Poisson d'avril | Sous la mer : rayons de soleil qui ondulent, algues, récif ; bulles, plancton, banc de poissons de passage |
| Pâques | Matin de printemps : nuages qui passent, clocher, prairie fleurie et œufs cachés ; pétales de cerisier, papillons |
| 1er mai | Sous-bois : troncs dans la brume, rais de lumière, muguet ; pollen dans la lumière, clochettes |
| Fête de la musique | Concert de nuit : projecteurs qui balaient au rythme, foule, téléphones levés, ville ; notes |
| 14 juillet | Feu d'artifice sur Paris : vraies trajectoires (gravité, frottement, traînées), gerbes bleu-blanc-rouge, saules dorés, fumée, reflets dans la Seine, phare de la tour Eiffel |
| 11 novembre | Sobre : ciel couvert, monument au loin, champ de coquelicots et de bleuets ; quelques pétales |
| Grande Chasse | Terres brûlées au pied d'un volcan : fumée, coulées de lave qui palpitent ; braises, cendres |
| Élection | Salle d'apparat : rideaux de velours, colonnes, lustre, poursuite ; confettis qui virevoltent |
| Élection par la force | Ville en état de siège : projecteurs de recherche, gyrophares, cendres |

## Lisibilité, réglages, poids

- **Lisibilité** : la luminance des zones claires (neige, nuages, lune) est
  compressée en douceur, teinte gardée, pour que le texte crème posé sur le
  fond reste lisible partout (`plafonner`).
- **Réglages → Affichage** : rien en mode épuré, contraste fort ou décors
  des fêtes coupés (le fond d'avant reste) ; image fixe en mode calme ;
  scène assombrie en mode sombre.
- **Poids** : environ 16 Ko compressés, téléchargés seulement pendant un
  événement ; rien hors saison. Tout est dessiné par le code, aucune image.
- **Performances** : le paysage est peint une fois (et au changement de
  taille) ; l'animation tourne à 60 images/s (30 sur téléphone), s'arrête
  quand l'onglet est caché, moins de particules sur petit écran.

## Fichiers

- `src/components/fond/Atmosphere.tsx` : composant (suit `html[data-theme]`
  et les classes de confort).
- `src/components/fond/atmosphere/` : `outils.ts` (ciel, reliefs, sapins,
  arbres, brume, grain, sprites), `champ.ts` (particules en profondeur),
  `scenes1.ts` et `scenes2.ts` (les scènes), `scenes.ts` (thème → scène).
- `src/app/globals.css` : `.atmo-couche`, `html.atmo`.
- `src/lib/events.ts` : descriptions de la Modération mises à jour.

Seul le Dossier Central est concerné ; la Cartographie et le Wiki gardent
leurs décors.
