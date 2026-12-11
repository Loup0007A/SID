# Musiques du S.I.D.

Cinquante boucles originales, écrites note par note et calculées ici (aucun échantillon) :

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

Puis deux ou trois de plus par événement (`evenements2.py`, Lot 117), pour trois ou quatre chacun :

| Événement | Morceaux |
| --- | --- |
| Saint-Valentin | Lettre d'amour (`lettre`, valse musette), Slow du bal (`slow`, doo-wop) |
| Grande Chasse | Traque (`traque`), Retour de chasse (`trompes`, trompes en 6/8) |
| Poisson d'avril | Abysses (`abysses`), Canular (`canular`, ragtime) |
| Pâques | Chasse aux œufs (`oeufs`), Carillon de printemps (`carillon`) |
| 1er mai | Sous-bois (`sous-bois`), Pique-nique (`pique-nique`, folk) |
| Fête de la musique | Électro de minuit (`minuit`, house), Rock du kiosque (`kiosque`), Guinguette (`guinguette`, swing manouche) |
| 14 juillet | Bal des pompiers (`pompiers`, polka), Bouquet final (`bouquet`) |
| Halloween | Citrouilles (`citrouilles`, swing), Cimetière (`cimetiere`), Chauves-souris (`chauves-souris`, 8 bits) |
| 11 novembre | Lettres du front (`lettres`), Aube de la paix (`aube`) |
| Noël | Veillée, Boîte à neige, Traîneau (`traineau`, big band), Village sous la neige (`village`) |
| Élection | Campagne électorale (`campagne`), Dépouillement (`depouillement`) |
| Élection par la force | Dernier assaut, Couvre-feu (`couvre-feu`), Loi martiale (`loi-martiale`) |

Ces mélodies sont écrites par motifs (`ecriture.py`) : un motif par mesure, posé sur une note de l'accord.

Domaine public (CC0), voir `public/musique/LICENCE.txt`.

## Refaire les fichiers

```bash
pip install numpy scipy   # et ffmpeg avec libmp3lame
cd sid-website/scripts/musique
python3 rendre.py                      # tous les morceaux
python3 rendre.py veillee              # un seul
python3 rendre.py --apercu /tmp/ecoute # écrit aussi deux tours enchaînés, comme sur le site
```

- `synthe.py` : instruments (piano électrique, vibraphone, célesta, cordes pincées, cuivres, chœur, supersaw, cor, xylophone, clavecin, orgue à tuyaux, thérémine, cloches, accordéon, clarinette, guitare saturée, 8 bits, batterie, montées et impacts…), effets, mastering.
- `morceaux.py`, `evenements.py` et `evenements2.py` : les partitions ; `ecriture.py` : mélodies par motifs et rythmes en grilles. `verifie()` signale une note longue ou sur un temps fort qui sort de l'accord.
- `harmonie.py` (Lot 118) : enrichit l'harmonie de tous les morceaux sans toucher aux mélodies (dominantes secondaires, substitution tritonique, emprunts, napolitaine, clichés de ligne, septièmes et tensions, voicings enchaînés au plus près) et ajoute un contre-chant sur les notes-guides, avec retards. Un réglage par morceau (`STYLES`) : couleur, densité des substitutions, contre-chant.
- `identite.py` (Lot 119) : l'identité sonore de chaque morceau (`PROFILS`) : une vraie ligne de basse générée sur ses accords (808, reese, slap, synthé, sous-grave, pédale d'orgue, tuba, contrebasse à l'archet) ou la sienne renforcée, la pièce (de la pièce sèche à la cathédrale, plein air avec écho, sous l'eau), la teinte, le grain (vinyle, lo-fi, radio, bande, 78 tours, 8 bits) et la largeur stéréo, grave au centre. Appelée par `mixe()`.
- `nuances.py` (Lot 120) : la force de chaque note posée par `Partition.joue` (accent métrique, arc de phrase, respiration de la boucle ; une note plus forte est plus brillante, une note tenue enfle puis se retire), avec une ampleur par morceau (`EXPRESSION`). Le timbre vit aussi dans `synthe.py` : chaque note tire son propre hasard (`vivant`, `alea`, `derive`), si bien que deux notes identiques ne sonnent jamais exactement pareil, et le rendu reste le même d'une fois sur l'autre.
- `phrase.py` (Lot 121) : le phrasé lié. Les notes des instruments qui savent lier (`@lie` dans `synthe.py` : violon, saxo, flûte, hautbois, clarinette, cuivres, cordes, chœur…) attendent dans la partition et sont rendues ensemble : une note qui enchaîne sur la précédente part de sa hauteur réelle et y glisse, les deux restent à l'unisson et en phase pendant un fondu complémentaire ; dans une piste d'accords, chaque voix rejoint la note la plus proche de l'accord suivant. `nuances.py` y ajoute le rubato des morceaux lents (`RUBATO`) et la retombée de fin de boucle.
- Après une modification, augmenter `VERSION` dans `rendre.py` et les noms de fichiers dans `src/lib/musique/pistes.ts` (les fichiers sont gardés un an en cache).

Chaque fichier contient la boucle puis sa queue (réverbération) ; le lecteur du site (`src/lib/musique/moteur.ts`) le relance toutes les `boucle` secondes et la queue recouvre la reprise.
