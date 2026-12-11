# Musiques du S.I.D.

Quatre boucles originales, écrites note par note et calculées ici (aucun échantillon) :

| Morceau | Où | Tonalité, tempo |
| --- | --- | --- |
| Filature | le Dossier Central | ré mineur, jazz feutré, 88 bpm, swing |
| Veillée | Noël, calendrier de l'avent | fa majeur, valse, 138 bpm |
| Salle de jeux | roue, défis, simulations | do majeur, 8 bits adouci, 124 bpm |
| Déclassifié | récap de l'année | do mineur, cinéma, 100 bpm |

Domaine public (CC0), voir `public/musique/LICENCE.txt`.

## Refaire les fichiers

```bash
pip install numpy scipy   # et ffmpeg avec libmp3lame
cd sid-website/scripts/musique
python3 rendre.py                      # tous les morceaux
python3 rendre.py veillee              # un seul
python3 rendre.py --apercu /tmp/ecoute # écrit aussi deux tours enchaînés, comme sur le site
```

- `synthe.py` : instruments (piano électrique, vibraphone, célesta, cordes pincées, cuivres, 8 bits, batterie…), effets, mastering.
- `morceaux.py` : les partitions. `verifie()` signale une note longue ou sur un temps fort qui sort de l'accord.
- Après une modification, augmenter `VERSION` dans `rendre.py` et les noms de fichiers dans `src/lib/musique/pistes.ts` (les fichiers sont gardés un an en cache).

Chaque fichier contient la boucle puis sa queue (réverbération) ; le lecteur du site (`src/lib/musique/moteur.ts`) le relance toutes les `boucle` secondes et la queue recouvre la reprise.
