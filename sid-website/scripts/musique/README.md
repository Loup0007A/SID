# Musiques du S.I.D.

Vingt-quatre boucles originales, écrites note par note et calculées ici (aucun échantillon) :

| Morceau | Clé | Style |
| --- | --- | --- |
| Filature | `filature` | jazz feutré, ré mineur, 88 bpm, swing |
| Planque | `planque` | lo-fi, mi bémol majeur, 78 bpm |
| Bossa du quai | `bossa` | bossa nova, mi mineur, 136 bpm |
| Brume | `brume` | nappes et piano feutré, ré majeur, 64 bpm |
| Veillée | `veillee` | valse de Noël, fa majeur, 138 bpm |
| Boîte à neige | `neige` | berceuse de Noël en 6/8, sol majeur |
| Salle de jeux | `salle-de-jeux` | 8 bits adouci, do majeur, 124 bpm |
| Poursuite | `poursuite` | action d'espionnage, mi mineur, 148 bpm |
| Déclassifié | `declassifie` | cinéma, do mineur, 100 bpm |
| Infiltration | `infiltration` | pulsation sourde, chœur, cuivres graves, ré mineur, 96 bpm |
| Néon | `neon` | synthwave nocturne, la mineur, 104 bpm |
| Compte à rebours | `rebours` | minuterie et cordes coupées, mi mineur, 126 bpm |
| Dernier assaut | `assaut` | bataille, tambours et chœur, ré mineur, 144 bpm |
| Chambre forte | `chambre-forte` | lent et lourd, cuivres saturés, do mineur, 70 bpm |

Un morceau par événement (`evenements.py`, Lot 116) :

| Événement | Morceau | Clé | Style |
| --- | --- | --- | --- |
| Saint-Valentin | Roseraie | `roseraie` | ballade, ré bémol majeur, 72 bpm |
| Grande Chasse | Brasombre | `brasombre` | chasse épique en 6/8, sol mineur |
| Poisson d'avril | Farce sous-marine | `farce` | xylophone, bulles, fa majeur, 112 bpm |
| Pâques | Les cloches reviennent | `cloches` | pastoral, ré majeur, 92 bpm |
| 1er mai | Brin de muguet | `muguet` | valse lente, la majeur, 108 bpm |
| Fête de la musique | Scène ouverte | `scene` | funk, mi dorien, 116 bpm |
| 14 juillet | Défilé | `defile` | fanfare, si bémol majeur, 116 bpm |
| Halloween | Bal du manoir | `manoir` | valse macabre, si mineur, 144 bpm |
| 11 novembre | Bleuets | `bleuets` | recueilli, fa mineur, 66 bpm |
| Élection | Proclamation | `proclamation` | apparat, ré majeur, 92 bpm |

Noël garde Veillée ; l'élection prise par la force joue Dernier assaut.

Domaine public (CC0), voir `public/musique/LICENCE.txt`.

## Refaire les fichiers

```bash
pip install numpy scipy   # et ffmpeg avec libmp3lame
cd sid-website/scripts/musique
python3 rendre.py                      # tous les morceaux
python3 rendre.py veillee              # un seul
python3 rendre.py --apercu /tmp/ecoute # écrit aussi deux tours enchaînés, comme sur le site
```

- `synthe.py` : instruments (piano électrique, vibraphone, célesta, cordes pincées, cuivres, chœur, supersaw, cor, xylophone, clavecin, orgue à tuyaux, thérémine, cloches, 8 bits, batterie, montées et impacts…), effets, mastering.
- `morceaux.py` et `evenements.py` : les partitions. `verifie()` signale une note longue ou sur un temps fort qui sort de l'accord.
- Après une modification, augmenter `VERSION` dans `rendre.py` et les noms de fichiers dans `src/lib/musique/pistes.ts` (les fichiers sont gardés un an en cache).

Chaque fichier contient la boucle puis sa queue (réverbération) ; le lecteur du site (`src/lib/musique/moteur.ts`) le relance toutes les `boucle` secondes et la queue recouvre la reprise.
