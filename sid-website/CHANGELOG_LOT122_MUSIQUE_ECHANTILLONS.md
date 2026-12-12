# Lot 122 — Musique : de vrais instruments enregistrés

Aucune migration. Fichiers en version 6 (`<clé>.v6.mp3`) ; les v5 sont
retirés du dépôt.

## Ce qui change à l'oreille

Les instruments acoustiques ne sont plus calculés : ils jouent des notes
enregistrées par de vrais musiciens.

- **Piano** : Steinway B, trois nuances.
- **Cordes** : pupitres de violons, d'altos et de violoncelles (selon le
  registre), contrebasse à l'archet dans le grave, violon solo, contrebasse
  pizzicato.
- **Cuivres** : trompette, cor, trombone et tuba selon le registre, en notes
  tenues ou détachées ; trompette bouchée.
- **Bois et anches** : flûte, hautbois, clarinette, saxophone ténor, ocarina,
  harmonica.
- **Claviers et maillets** : clavecin, grand orgue, glockenspiel, xylophone,
  vibraphone, cloches tubes, timbales.
- **Batterie acoustique** (caisse claire, charleston, cymbale, tom, triangle,
  shaker), seulement dans les morceaux acoustiques : l'électro garde sa
  batterie de synthèse.

Restent synthétisés : les sons électroniques, le chœur, les nappes, la guitare
et les cordes pincées, le piano électrique, ainsi que toute note trop loin de
la tessiture enregistrée.

## Comment

`scripts/musique/echantillons.py` :

- **téléchargement** des seuls dossiers utiles des deux banques, à un commit
  fixé (3,5 Go, hors du dépôt) ;
- **préparation** : chaque note est calée sur son attaque, ramenée au même
  niveau, et sa hauteur est mesurée (les banques ne numérotent pas les octaves
  de la même façon, et quelques notes sont mal nommées) : notes justes à
  quelques cents près ;
- **jeu** : la couche de nuance suit la force de la note, la note enregistrée
  la plus proche est transposée (interpolation cubique), une note tenue plus
  longue que l'enregistrement boucle sur sa partie stable, avec des fondus
  croisés et un niveau constant. Les notes liées (Lot 121) entrent dans la
  partie tenue de l'enregistrement en glissant depuis la note précédente.
- **niveaux** (`niveaux_echantillons.py`) : chaque instrument enregistré prend
  le niveau de la synthèse qu'il remplace, les mixages restent équilibrés.

## Licence

Les deux banques sont de Versilian Studios et sont dans le domaine public
(CC0) : [VS Chamber Orchestra 2 CE](https://github.com/sgossner/VSCO-2-CE) et
la [Versilian Community Sample Library](https://github.com/sgossner/VCSL). Les
morceaux restent donc en CC0. `public/musique/LICENCE.txt`, le README et la
page des réglages les citent, par reconnaissance (la CC0 ne l'exige pas).
`LICENSE` (MIT, pour le code) ne change pas.
