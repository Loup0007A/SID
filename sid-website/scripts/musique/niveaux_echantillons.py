"""
Accorde le niveau des notes enregistrées sur celui des instruments de synthèse
qu'elles remplacent (même force moyenne), pour que les mixages des morceaux
restent équilibrés. Écrit echantillons_niveaux.json.

    python3 niveaux_echantillons.py
"""

import json
from pathlib import Path

import numpy as np

import echantillons
import synthe as S

DUREE, COURT = 1.0, 0.2
PAIRES = [
    ("piano_feutre", "piano", [110, 220, 440, 880], DUREE),
    ("cordes", "contrebasse_arco", [44, 55], DUREE),
    ("cordes", "violoncelles", [82, 130], DUREE),
    ("cordes", "altos", [196, 262], DUREE),
    ("cordes", "violons", [392, 660], DUREE),
    ("violon", "violon", [440, 660], DUREE),
    ("contrebasse", "contrebasse_pizz", [41, 55, 82], DUREE),
    ("cuivre", "tuba", [55, 73], DUREE),
    ("cuivre", "trombone", [110, 147], DUREE),
    ("cuivre", "cor", [220, 262], DUREE),
    ("cuivre", "trompette", [392, 523], DUREE),
    ("cuivre", "tuba_stac", [55, 73], COURT),
    ("cuivre", "trombone_stac", [110, 147], COURT),
    ("cuivre", "cor_stac", [220, 262], COURT),
    ("cuivre", "trompette_stac", [392, 523], COURT),
    ("cor", "cor", [175, 262], DUREE),
    ("cor", "cor_stac", [175, 262], COURT),
    ("tuba", "tuba", [44, 65], DUREE),
    ("tuba", "tuba_stac", [44, 65], COURT),
    ("trompette_sourdine", "trompette_sourdine", [392, 523], DUREE),
    ("flute", "flute", [523, 784], DUREE),
    ("flute", "flute_stac", [523, 784], COURT),
    ("hautbois", "hautbois", [440, 660], DUREE),
    ("clarinette", "clarinette", [220, 440], DUREE),
    ("saxo", "saxo", [147, 262, 392], DUREE),
    ("ocarina", "ocarina", [523, 698], DUREE),
    ("harmonica", "harmonica", [392, 523], DUREE),
    ("clavecin", "clavecin", [110, 262, 523], DUREE),
    ("grand_orgue", "orgue", [65, 131, 262, 523], DUREE),
    ("glockenspiel", "glockenspiel", [1047, 1568], DUREE),
    ("xylophone", "xylophone", [523, 1047], 0.5),
    ("vibraphone", "vibraphone", [262, 523], DUREE),
    ("cloche", "cloches_tubes", [262, 330], DUREE),
    ("timbale", "timbales", [65, 98], None),
    ("tom", "tom", [90, 110], None),
    ("caisse_claire", "caisse_claire", [None], None),
    ("charleston", "charleston", [None], None),
    ("charleston", "charleston_ouvert", [None], None),
    ("cymbale", "cymbale", [None], None),
    ("triangle", "triangle", [None], None),
    ("shaker", "shaker", [None], None),
]


def appel(fonction, nom, f, duree):
    fn = getattr(S, fonction)
    if fonction == "charleston":
        return fn(0.7, ouvert=nom == "charleston_ouvert")
    if f is None:
        return fn(0.7)
    if duree is None:
        return fn(f, 0.7)
    return fn(f, duree, 0.7)


def force(y, fenetre):
    y = y if y.ndim == 1 else y.mean(axis=0)
    y = y[: int(fenetre * S.SR)]
    return float(np.sqrt((y**2).mean()) + 1e-12)


niveaux = {}
S.NIVEAUX_ECH.clear()
for fonction, nom, hauteurs, duree in PAIRES:
    fenetre = 0.15 if (duree is not None and duree <= COURT) or hauteurs == [None] or fonction in ("timbale", "tom") else 0.5
    rapports = []
    for f in hauteurs:
        S.vivant(1)
        S._SYNTHE_SEULE[0] = True
        a = appel(fonction, nom, f, duree)
        S._SYNTHE_SEULE[0] = False
        S.vivant(1)
        b = appel(fonction, nom, f, duree)
        rapports.append(force(a, fenetre) / force(b, fenetre))
    g = float(np.clip(np.median(rapports), 10 ** (-18 / 20), 10 ** (18 / 20)))
    niveaux[f"{fonction}:{nom}"] = round(g, 4)
    print(f"{fonction:20s} {nom:20s} {20 * np.log10(g):+6.1f} dB")
Path(__file__).with_name("echantillons_niveaux.json").write_text(json.dumps(niveaux, indent=1, sort_keys=True) + "\n")
