# Lot 109 — Passage en revue du site

Pas de migration. Repérages faits sur le site en ligne (compte de test, ordinateur
et téléphone 375 px) et dans le code ; corrections dans les trois dépôts.

## Dossier Central

- **Titre de l'onglet** : chaque page posait bien son titre (« Banque · S.I.D. »),
  mais Next remettait « S.I.D. — Dossier Central » quelques secondes après
  l'ouverture, en appliquant ses métadonnées arrivées en différé. Le titre de la
  page est maintenant reposé aussitôt. Les pages de connexion, de candidature et
  de mot de passe ont aussi le leur.
- **Champs de formulaire liés à leur étiquette dans le code** (environ 70 champs :
  banque, dossier, entreprise, quêtes, carte, candidature, connexion, mot de
  passe, pages d'administration, éditeur de style). Jusqu'ici un script les
  reliait après coup ; un lecteur d'écran qui lisait la page avant lui annonçait
  « zone de saisie » sans dire laquelle.
- **Téléphone** :
  - Économie : le tableau « Le panier » débordait de l'écran (27 px de
    défilement de côté, chiffres coupés sur deux lignes). Nom de l'objet plus
    court, chiffres sur une ligne, défilement interne au tableau si besoin.
  - Réglages → Apparence : « Organigramme » et « Trombinoscope » sortaient de
    leur tuile.
  - Cibles trop petites au doigt (24 px de haut) : filtres des quêtes, périodes
    du graphique de bourse (1J… MAX), liens « Ouvrir » du guide, dépliants de
    l'organigramme. Environ 32 px sur écran tactile, sans changement à la souris.
- **Accueil** : la liste « en ligne maintenant » était chargée deux fois à
  l'ouverture ; une seule requête désormais.
- **Réglages d'affichage** (fichier commun aux trois sites) : sans session, la
  page de connexion demandait quand même les réglages du compte et recevait une
  erreur 401. La demande n'est plus faite sans session.
- **Ménage** : environ 180 lignes de décors abandonnés depuis les ambiances du
  Lot 105 (étoile du berger, neige en couches, lune, feu de camp, fond de
  chasse), une variable inutile, des directives eslint sans objet ; le calcul
  du montant estimé d'un ordre de bourse n'est plus refait à chaque rendu.
- `scripts/fichiers-communs.mjs` : `brand/glitch.ts` n'est commun qu'au Wiki et
  à la Cartographie (le Dossier Central passe par `@/components/Lien`). Avant,
  `--copier` l'aurait recopié dans les deux autres sites et cassé leur build.

## Wiki

- Page de connexion : le proxy renvoyait vers `/login` les images des décors
  (`/fonds/*.svg`) tant qu'on n'était pas connecté. Le navigateur recevait la
  page HTML (28 Ko, cinq fois) au lieu des décors de fête. `fonds/` est
  maintenant servi directement.
- Réglages d'affichage : même correction que le Dossier Central (plus de 401).

## Cartographie

- Réglages d'affichage : même correction (plus de 401 sur la page de connexion).
