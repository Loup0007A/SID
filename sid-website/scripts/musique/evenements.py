"""
Musiques des événements du S.I.D. (Lot 116) : une par événement, jouée en
priorité pendant qu'il est affiché. Compositions originales (CC0).
"""

from __future__ import annotations

import numpy as np

from morceaux import Accord, Partition, maitrise, mixe, pc, verifie
from synthe import (
    sifflement,
    hautbois,
    steel,
    saxo,
    balais,
    basse_douce,
    basse_mediator,
    bulle,
    caisse_claire,
    celesta,
    charleston,
    choeur,
    claquement,
    clavecin,
    cloche,
    contrebasse,
    cor,
    cordes,
    cuivre,
    cymbale,
    feu_artifice,
    flute,
    glockenspiel,
    grand_orgue,
    grosse_caisse,
    impact,
    montee,
    mtof,
    nappe,
    oiseau,
    orgue,
    passe_bande,
    piano_electrique,
    piano_feutre,
    pincee,
    rimshot,
    saturation,
    shaker,
    sifflet,
    theremine,
    timbale,
    tom,
    triangle,
    xylophone,
    braam,
)


def _voix_basse(note: int, acc: Accord) -> int:
    """Seconde voix : la note de l'accord juste en dessous (tierce ou quarte), sinon l'octave."""
    for ecart in (3, 4, 5, 2):
        if (note - ecart) % 12 in pc(*acc.voix, acc.basse):
            return note - ecart
    return note - 12


# ===========================================================================
# Saint-Valentin — Roseraie (ré bémol majeur, ballade, 72 bpm)
# ===========================================================================

DB9 = Accord(37, [53, 56, 60, 63], pc(1, 5, 8, 0, 3))
BBM9 = Accord(34, [53, 56, 60, 61], pc(10, 1, 5, 8, 0))
EBM9 = Accord(39, [54, 58, 61, 65], pc(3, 6, 10, 1, 5))
AB13 = Accord(32, [54, 60, 65], pc(8, 0, 3, 6, 5, 10))
FM7 = Accord(41, [56, 60, 63], pc(5, 8, 0, 3, 7))
GB9 = Accord(42, [58, 61, 65, 68], pc(6, 10, 1, 5, 8))
AB7SUS = Accord(32, [56, 61, 63, 66], pc(8, 1, 3, 6, 10, 0))
BB7B9 = Accord(34, [56, 59, 62, 65], pc(10, 2, 5, 8, 11))

ROSERAIE_ACCORDS = [DB9, BBM9, EBM9, AB13, FM7, BBM9, GB9, AB7SUS, DB9, BB7B9, EBM9, AB13]
ROSERAIE_THEME = [
    (1, 1, 0.5, 68), (1, 1.5, 0.5, 70), (1, 2, 1.5, 72), (1, 3.5, 0.5, 73),
    (2, 0, 2, 77), (2, 2, 1, 73), (2, 3, 1, 72),
    (3, 0, 1.5, 70), (3, 1.5, 0.5, 73), (3, 2, 2, 75),
    (4, 0, 1, 77), (4, 1, 1, 75), (4, 2, 1, 72), (4, 3, 1, 68),
    (5, 0, 3, 72), (5, 3, 0.5, 70), (5, 3.5, 0.5, 72),
    (6, 0, 1.5, 73), (6, 1.5, 0.5, 72), (6, 2, 2, 70),
    (7, 0, 1, 68), (7, 1, 1, 70), (7, 2, 1.5, 73), (7, 3.5, 0.5, 77),
    (8, 0, 3, 75), (8, 3, 1, 72),
    (9, 0, 1.5, 80), (9, 1.5, 0.5, 77), (9, 2, 1.5, 77), (9, 3.5, 0.5, 75),
    (10, 0, 2, 74), (10, 2, 1, 77), (10, 3, 1, 71),
    (11, 0, 1.5, 70), (11, 1.5, 0.5, 73), (11, 2, 2, 78),
    (12, 0, 2, 77), (12, 2, 1, 75), (12, 3, 1, 72),
]


def roseraie() -> tuple[np.ndarray, float]:
    p = Partition(72, 4, 12, swing=0.6, graine=161)
    A = ROSERAIE_ACCORDS
    verifie("roseraie", ROSERAIE_THEME, A, 4)
    b = p.sec(1)
    for m in range(1, 13):
        acc = A[m - 1]
        # Piano électrique : l'accord sur le temps, rappelé à contretemps.
        for pos, v in ((0.0, 0.55), (2.5, 0.4)):
            for i, note in enumerate(acc.voix):
                p.joue("rhodes", piano_electrique(mtof(note), (2.4 if pos == 0 else 1.4) * b, p.vel(v)), m, pos + 0.012 * i, pan=-0.25 + 0.12 * i)
        p.joue("basse", contrebasse(mtof(acc.basse), 1.9 * b, p.vel(0.7)), m, 0.0)
        p.joue("basse", contrebasse(mtof(acc.basse + 7 if acc.basse + 7 < 46 else acc.basse - 5), 1.8 * b, p.vel(0.6)), m, 2.0)
        for pos in range(4):
            p.joue("balais", balais(p.vel(0.35 if pos % 2 else 0.25), graine=m * 7 + pos), m, pos, pan=0.3)
        p.joue("rim", rimshot(p.vel(0.25), graine=m), m, 3.0, pan=-0.2)
        if m >= 5:
            for note in acc.voix[:3]:
                p.joue("cordes", cordes(mtof(note + 12), 4 * b * 0.98, 0.4, attaque=0.8, relache=1.0, brillance=2400), m, 0.0, humain=0)
        if m >= 9:
            arp = [acc.basse + 24, acc.voix[0] + 12, acc.voix[1] + 12, acc.voix[2] + 12]
            for i, note in enumerate(arp + arp[::-1]):
                p.joue("harpe", pincee(mtof(note), 1.4 * b, p.vel(0.4), brillance=1.0, amorti=1.4, position=0.15), m, i * 0.5, pan=0.45 - 0.1 * i)
    for m, pos, d, note in ROSERAIE_THEME:
        p.joue("saxo", saxo(mtof(note), d * b * 0.97, p.vel(0.7)), m, pos, pan=0.1)
        if m >= 9:
            p.joue("cuivre", cuivre(mtof(note - 12), d * b * 0.95, p.vel(0.45)), m, pos, pan=-0.15)
    mix = mixe(
        p,
        {
            "rhodes": (0.45, 0.3, 0.15), "basse": (0.9, 0.1, 0.0), "balais": (1.2, 0.2, 0.0), "rim": (1.5, 0.3, 0.0),
            "cordes": (0.35, 0.5, 0.0), "harpe": (0.55, 0.45, 0.1), "saxo": (0.3, 0.4, 0.2), "cuivre": (0.3, 0.4, 0.0),
        },
        {"duree": 2.8, "sombre": 0.55, "predelai": 0.03, "echo": p.sec(0.75), "retour": 0.3},
    )
    return maitrise(mix, rms_cible_db=-20.0), p.boucle


# ===========================================================================
# La Grande Chasse — Brasombre (sol mineur, 6/8, chasse épique)
# ===========================================================================

GM_C = Accord(31, [55, 58, 62], pc(7, 10, 2, 5, 9))
EB_C = Accord(39, [55, 58, 63], pc(3, 7, 10, 2, 5))
CM_C = Accord(36, [55, 60, 63], pc(0, 3, 7, 10, 2))
D_C = Accord(38, [54, 57, 62], pc(2, 6, 9, 0, 7))
F_C = Accord(41, [57, 60, 65], pc(5, 9, 0, 3, 7))

BRASOMBRE_ACCORDS = [GM_C, GM_C, EB_C, EB_C, CM_C, CM_C, D_C, D_C, GM_C, F_C, EB_C, D_C, GM_C, F_C, CM_C, D_C, EB_C, F_C, GM_C, GM_C, CM_C, D_C, GM_C, D_C]
# Temps en croches (six par mesure).
BRASOMBRE_THEME = [
    (3, 0, 3, 70), (3, 3, 1, 67), (3, 4, 2, 70),
    (4, 0, 5, 75), (4, 5, 1, 74),
    (5, 0, 2, 72), (5, 2, 1, 70), (5, 3, 3, 67),
    (6, 0, 3, 63), (6, 3, 1, 67), (6, 4, 1, 70), (6, 5, 1, 72),
    (7, 0, 3, 74), (7, 3, 2, 69), (7, 5, 1, 72),
    (8, 0, 6, 66),
    (9, 0, 2, 74), (9, 2, 1, 74), (9, 3, 2, 79), (9, 5, 1, 77),
    (10, 0, 3, 77), (10, 3, 2, 72), (10, 5, 1, 74),
    (11, 0, 3, 75), (11, 3, 2, 70), (11, 5, 1, 67),
    (12, 0, 6, 69),
    (13, 0, 2, 74), (13, 2, 1, 72), (13, 3, 2, 70), (13, 5, 1, 74),
    (14, 0, 3, 72), (14, 3, 2, 69), (14, 5, 1, 65),
    (15, 0, 3, 67), (15, 3, 2, 70), (15, 5, 1, 72),
    (16, 0, 3, 74), (16, 3, 3, 66),
    (17, 0, 3, 67), (17, 3, 2, 70), (17, 5, 1, 72),
    (18, 0, 3, 72), (18, 3, 2, 69), (18, 5, 1, 70),
    (19, 0, 4, 74), (19, 4, 2, 70),
    (20, 0, 3, 79), (20, 3, 3, 74),
    (21, 0, 3, 75), (21, 3, 2, 72), (21, 5, 1, 70),
    (22, 0, 3, 69), (22, 3, 2, 66), (22, 5, 1, 69),
    (23, 0, 6, 67),
    (24, 0, 3, 66), (24, 3, 3, 62),
]


def brasombre() -> tuple[np.ndarray, float]:
    p = Partition(264, 6, 24, graine=171)
    A = BRASOMBRE_ACCORDS
    verifie("brasombre", BRASOMBRE_THEME, A, 6)
    c = p.sec(1)  # une croche
    for m in range(1, 25):
        acc = A[m - 1]
        r = acc.basse + 12 if acc.basse < 36 else acc.basse
        # Galop des cordes : noire-croche, noire-croche.
        for pos, d, v in ((0, 1.6, 1.0), (2, 0.8, 0.6), (3, 1.6, 0.85), (5, 0.8, 0.6)):
            for note in (r, r + 7):
                p.joue("galop", cordes(mtof(note), d * c, 0.6 * v, attaque=0.006, relache=0.08, brillance=3200), m, pos, humain=0.002)
            p.joue("galop", cordes(mtof(acc.voix[-1]), d * c, 0.35 * v, attaque=0.006, relache=0.08, brillance=3600), m, pos, pan=0.3, humain=0.002)
        p.joue("sub", basse_douce(mtof(acc.basse), 5.6 * c, 0.7), m, 0.0, humain=0)
        p.joue("tambours", tom(52, p.vel(0.95), graine=m), m, 0)
        p.joue("tambours", tom(52, p.vel(0.8), graine=m + 3), m, 3)
        p.joue("tambours", tom(80, p.vel(0.55), graine=m + 7), m, 5, pan=0.25)
        if m % 2 == 1:
            p.joue("timbale", timbale(mtof(acc.basse + 12 if acc.basse < 36 else acc.basse), 0.85), m, 0)
        if m >= 9:
            for pos in (1, 4):
                p.joue("cc", caisse_claire(p.vel(0.4), graine=m * 5 + pos), m, pos, pan=-0.1)
        if m in (8, 16, 24):
            for i in range(12):
                p.joue("cc", caisse_claire(0.25 + 0.05 * i, graine=500 + m + i), m, i * 0.5, pan=-0.1)
        if m in (1, 9, 17):
            p.joue("cymbale", cymbale(0.6, graine=m), m, 0, pan=0.2)
        if m >= 17:
            for note in acc.voix:
                p.joue("choeur", choeur(mtof(note), 6 * c, 0.5, voyelle="a", attaque=0.3, relache=0.8, graine=m), m, 0, humain=0)
    p.table.pose("braam", braam(mtof(31), 2.6, 0.9), p.t(1, 0))
    p.table.pose("braam", braam(mtof(31), 2.6, 0.85), p.t(9, 0))
    p.table.pose("impact", impact(0.85), p.t(17, 0))
    p.table.pose("montee", montee(p.sec(6), 0.5), p.t(16, 0))
    for m, pos, d, note in BRASOMBRE_THEME:
        acc = A[m - 1]
        p.joue("cors", cor(mtof(note), d * c * 0.95, p.vel(0.85)), m, pos, pan=-0.2)
        p.joue("cors", cor(mtof(_voix_basse(note, acc)), d * c * 0.95, p.vel(0.7)), m, pos, pan=0.2)
        if m >= 17:
            p.joue("violons", cordes(mtof(note + 12), d * c * 0.95, 0.5, attaque=0.04, relache=0.2, brillance=4200), m, pos, humain=0)
    mix = mixe(
        p,
        {
            "galop": (0.5, 0.25, 0.0), "sub": (0.2, 0.0, 0.0), "tambours": (0.45, 0.3, 0.0), "timbale": (0.45, 0.3, 0.0), "cc": (0.4, 0.3, 0.0),
            "cymbale": (0.5, 0.3, 0.0), "choeur": (0.33, 0.45, 0.0), "braam": (0.33, 0.35, 0.0), "impact": (0.45, 0.25, 0.0), "montee": (0.8, 0.3, 0.0),
            "cors": (0.32, 0.4, 0.0), "violons": (0.4, 0.4, 0.0),
        },
        {"duree": 2.6, "sombre": 0.5, "predelai": 0.025},
    )
    return maitrise(saturation(mix, 1.15), rms_cible_db=-18.5), p.boucle


# ===========================================================================
# Poisson d'avril — Farce sous-marine (fa majeur, 112 bpm, swing)
# ===========================================================================

F_P = Accord(41, [57, 60, 64], pc(5, 9, 0, 4, 2, 7))
D7_P = Accord(38, [54, 57, 60], pc(2, 6, 9, 0, 4))
GM7_P = Accord(43, [53, 58, 62], pc(7, 10, 2, 5, 9, 0))
C7_P = Accord(36, [55, 58, 64], pc(0, 4, 7, 10, 2, 9, 5))
BB_P = Accord(34, [53, 58, 62], pc(10, 2, 5, 0, 9, 7))
BBM6_P = Accord(34, [53, 55, 61], pc(10, 1, 5, 7, 0))
F_A_P = Accord(33, [57, 60, 65], pc(5, 9, 0, 7, 2))

FARCE_ACCORDS = [F_P, D7_P, GM7_P, C7_P, F_P, D7_P, GM7_P, C7_P, BB_P, BBM6_P, F_A_P, D7_P, GM7_P, C7_P, F_P, C7_P]
FARCE_THEME = [
    (1, 0, 0.5, 72), (1, 0.5, 0.5, 69), (1, 1, 0.5, 72), (1, 1.5, 0.5, 77), (1, 2, 1, 76), (1, 3, 0.5, 74), (1, 3.5, 0.5, 72),
    (2, 0, 1, 69), (2, 1, 0.5, 66), (2, 1.5, 0.5, 69), (2, 2, 1.5, 72), (2, 3.5, 0.5, 74),
    (3, 0, 0.5, 77), (3, 0.5, 0.5, 74), (3, 1, 0.5, 70), (3, 1.5, 0.5, 74), (3, 2, 1, 79), (3, 3, 1, 77),
    (4, 0, 0.5, 76), (4, 0.5, 0.5, 79), (4, 1, 0.5, 82), (4, 1.5, 0.5, 79), (4, 2, 2, 76),
    (5, 0, 0.5, 72), (5, 0.5, 0.5, 69), (5, 1, 0.5, 72), (5, 1.5, 0.5, 77), (5, 2, 1, 81), (5, 3, 0.5, 79), (5, 3.5, 0.5, 77),
    (6, 0, 1, 78), (6, 1, 1, 74), (6, 2, 1, 72), (6, 3, 1, 69),
    (7, 0, 1.5, 70), (7, 1.5, 0.5, 72), (7, 2, 1, 74), (7, 3, 0.5, 77), (7, 3.5, 0.5, 76),
    (8, 0, 1, 72), (8, 2, 0.5, 67), (8, 2.5, 0.5, 64), (8, 3, 0.5, 60),
    (9, 0, 1, 74), (9, 1, 0.5, 77), (9, 1.5, 0.5, 74), (9, 2, 1, 70), (9, 3, 1, 77),
    (10, 0, 1, 73), (10, 1, 0.5, 70), (10, 1.5, 0.5, 73), (10, 2, 2, 77),
    (11, 0, 1, 72), (11, 1, 0.5, 69), (11, 1.5, 0.5, 72), (11, 2, 1, 77), (11, 3, 1, 81),
    (12, 0, 1.5, 78), (12, 1.5, 0.5, 76), (12, 2, 2, 74),
    (13, 0, 0.5, 79), (13, 0.5, 0.5, 77), (13, 1, 0.5, 74), (13, 1.5, 0.5, 70), (13, 2, 1, 74), (13, 3, 1, 77),
    (14, 0, 0.5, 76), (14, 0.5, 0.5, 74), (14, 1, 0.5, 72), (14, 1.5, 0.5, 70), (14, 2, 1, 67), (14, 3, 1, 70),
    (15, 0, 1, 69), (15, 1, 1, 72), (15, 2, 1, 77), (15, 3, 1, 81),
    (16, 0, 2, 84), (16, 2, 0.5, 82), (16, 2.5, 0.5, 79), (16, 3, 1, 76),
]


def farce() -> tuple[np.ndarray, float]:
    p = Partition(112, 4, 16, swing=0.62, graine=181)
    A = FARCE_ACCORDS
    verifie("farce", FARCE_THEME, A, 4)
    b = p.sec(1)
    rng = np.random.default_rng(182)
    for m in range(1, 17):
        acc = A[m - 1]
        p.joue("basse", contrebasse(mtof(acc.basse), 0.9 * b, p.vel(0.75)), m, 0.0)
        p.joue("basse", contrebasse(mtof(acc.basse + 7 if acc.basse + 7 < 47 else acc.basse - 5), 0.9 * b, p.vel(0.65)), m, 2.0)
        # Petite guitare à contretemps, étouffée.
        for pos in (1.0, 3.0, 3.5):
            for i, note in enumerate(acc.voix):
                p.joue("ukulele", pincee(mtof(note + 12), 0.18 * b, p.vel(0.5), brillance=1.2, amorti=9.0, position=0.2), m, pos + 0.01 * i, pan=0.35)
        for pos in (1.0, 3.0):
            p.joue("bois", rimshot(p.vel(0.4), graine=m * 3 + int(pos)), m, pos, pan=-0.3)
        p.joue("gc", grosse_caisse(p.vel(0.55), graine=m), m, 0.0)
        p.joue("gc", grosse_caisse(p.vel(0.4), graine=m + 50), m, 2.0)
        for i in range(8):
            p.joue("shaker", shaker(0.32 if i % 2 else 0.18, graine=m * 17 + i), m, i * 0.5, pan=0.4)
        for _ in range(3):
            p.table.pose("bulles", bulle(float(rng.uniform(0.15, 0.4)), graine=int(rng.integers(1e6))), p.t(m, float(rng.uniform(0, 4))), pan=float(rng.uniform(-0.7, 0.7)))
    p.table.pose("sifflet", sifflet(mtof(67), mtof(88), p.sec(1), 0.45), p.t(8, 3.0), pan=0.2)
    p.table.pose("sifflet", sifflet(mtof(91), mtof(67), p.sec(1.5), 0.4), p.t(16, 2.0), pan=-0.2)
    for m, pos, d, note in FARCE_THEME:
        p.joue("xylo", xylophone(mtof(note), d * b, p.vel(0.75)), m, pos, pan=-0.1)
        if m >= 9:
            p.joue("steel", steel(mtof(note), d * b * 0.9, p.vel(0.55)), m, pos, pan=0.15)
        if pos in (0.0, 2.0):
            p.joue("glock", glockenspiel(mtof(note + 12), d * b, p.vel(0.3)), m, pos, pan=0.3)
    mix = mixe(
        p,
        {
            "basse": (0.7, 0.1, 0.0), "ukulele": (0.8, 0.2, 0.0), "bois": (1.0, 0.2, 0.0), "gc": (0.45, 0.05, 0.0), "shaker": (0.8, 0.1, 0.0),
            "bulles": (0.55, 0.5, 0.3), "sifflet": (0.35, 0.35, 0.0), "xylo": (0.62, 0.25, 0.1), "steel": (0.25, 0.35, 0.1), "glock": (0.2, 0.4, 0.0),
        },
        {"duree": 2.2, "sombre": 0.4, "echo": p.sec(0.75), "retour": 0.3},
    )
    return maitrise(mix, rms_cible_db=-19.5), p.boucle


# ===========================================================================
# Pâques — Les cloches reviennent (ré majeur, 92 bpm, pastoral)
# ===========================================================================

D_Q = Accord(38, [57, 62, 66], pc(2, 6, 9, 4, 11))
A_CS = Accord(37, [57, 61, 64], pc(9, 1, 4, 11, 6))
BM_Q = Accord(35, [59, 62, 66], pc(11, 2, 6, 9, 4))
G_Q = Accord(43, [59, 62, 67], pc(7, 11, 2, 9, 4))
D_FS = Accord(42, [57, 62, 66], pc(2, 6, 9, 4, 11))
EM7_Q = Accord(40, [59, 62, 67], pc(4, 7, 11, 2, 9))
A7SUS_Q = Accord(33, [57, 62, 67], pc(9, 2, 4, 7, 11))
A7_Q = Accord(33, [57, 61, 67], pc(9, 1, 4, 7, 11, 2))
A_Q = Accord(33, [57, 61, 64], pc(9, 1, 4, 6, 11))

CLOCHES_ACCORDS = [D_Q, A_CS, BM_Q, G_Q, D_FS, EM7_Q, A7SUS_Q, A7_Q, G_Q, D_FS, EM7_Q, A_Q, BM_Q, G_Q, EM7_Q, A7_Q]
CLOCHES_THEME = [
    (1, 0, 1.5, 74), (1, 1.5, 0.5, 76), (1, 2, 1, 78), (1, 3, 1, 81),
    (2, 0, 2, 81), (2, 2, 1, 76), (2, 3, 1, 73),
    (3, 0, 1.5, 74), (3, 1.5, 0.5, 76), (3, 2, 1, 78), (3, 3, 1, 83),
    (4, 0, 3, 83), (4, 3, 1, 81),
    (5, 0, 1, 81), (5, 1, 1, 78), (5, 2, 1, 74), (5, 3, 1, 78),
    (6, 0, 1.5, 79), (6, 1.5, 0.5, 78), (6, 2, 2, 76),
    (7, 0, 1, 74), (7, 1, 1, 76), (7, 2, 1, 79), (7, 3, 1, 81),
    (8, 0, 3, 73), (8, 3, 1, 76),
    (9, 0, 1.5, 79), (9, 1.5, 0.5, 81), (9, 2, 1, 83), (9, 3, 1, 86),
    (10, 0, 2, 86), (10, 2, 1, 81), (10, 3, 1, 78),
    (11, 0, 1.5, 79), (11, 1.5, 0.5, 81), (11, 2, 1, 83), (11, 3, 1, 79),
    (12, 0, 2, 76), (12, 2, 1, 73), (12, 3, 1, 76),
    (13, 0, 1.5, 78), (13, 1.5, 0.5, 76), (13, 2, 1, 74), (13, 3, 1, 71),
    (14, 0, 1.5, 74), (14, 1.5, 0.5, 76), (14, 2, 2, 79),
    (15, 0, 1, 76), (15, 1, 1, 79), (15, 2, 1, 83), (15, 3, 1, 81),
    (16, 0, 2, 79), (16, 2, 1, 76), (16, 3, 1, 73),
]


def cloches_de_paques() -> tuple[np.ndarray, float]:
    p = Partition(92, 4, 16, graine=191)
    A = CLOCHES_ACCORDS
    verifie("cloches", CLOCHES_THEME, A, 4)
    b = p.sec(1)
    rng = np.random.default_rng(192)
    for m in range(1, 17):
        acc = A[m - 1]
        arp = [acc.basse + 12, acc.voix[0], acc.voix[1], acc.voix[2], acc.voix[1] + 12, acc.voix[2], acc.voix[1], acc.voix[0]]
        for i, note in enumerate(arp):
            p.joue("harpe", pincee(mtof(note), 1.3 * b, p.vel(0.45 if i else 0.6), brillance=1.0, amorti=1.8, position=0.15), m, i * 0.5, pan=-0.35 + 0.08 * i)
        p.joue("pizz", pincee(mtof(acc.basse), 0.9 * b, p.vel(0.7), brillance=0.6, amorti=3.0, position=0.3), m, 0.0)
        p.joue("pizz", pincee(mtof(acc.basse + 7 if acc.basse + 7 < 47 else acc.basse - 5), 0.9 * b, p.vel(0.55), brillance=0.6, amorti=3.0, position=0.3), m, 2.0)
        if m >= 5:
            for note in acc.voix:
                p.joue("cordes", cordes(mtof(note), 4 * b * 0.98, 0.42, attaque=0.6, relache=0.9, brillance=2600), m, 0.0, humain=0)
        if m >= 9:
            for i in range(8):
                p.joue("shaker", shaker(0.22 if i % 2 else 0.12, graine=m * 11 + i), m, i * 0.5, pan=0.4)
        if rng.uniform() < 0.6:
            p.table.pose("oiseaux", oiseau(float(rng.uniform(0.2, 0.4)), graine=int(rng.integers(1e6))), p.t(m, float(rng.uniform(0, 3.5))), pan=float(rng.uniform(-0.8, 0.8)))
    # Les cloches reviennent : volée descendante au début, puis à la reprise.
    for debut in (1, 9):
        for i, note in enumerate([74, 71, 69, 66, 62]):
            p.table.pose("cloches", cloche(mtof(note), 0.5 - 0.05 * i, duree=5.0), p.t(debut, i * 0.5), pan=(-0.5 + 0.25 * i))
    p.joue("triangle", triangle(0.45), 1, 0.0, pan=0.5)
    p.joue("triangle", triangle(0.45), 9, 0.0, pan=0.5)
    for m, pos, d, note in CLOCHES_THEME:
        p.joue("hautbois", hautbois(mtof(note), d * b * 0.96, p.vel(0.7)), m, pos, pan=0.1)
        if m >= 9 and pos in (0.0, 2.0):
            p.joue("glock", glockenspiel(mtof(note), d * b, p.vel(0.35)), m, pos, pan=-0.2)
    mix = mixe(
        p,
        {
            "harpe": (0.6, 0.35, 0.0), "pizz": (0.7, 0.15, 0.0), "cordes": (0.35, 0.45, 0.0), "shaker": (0.9, 0.1, 0.0), "oiseaux": (0.4, 0.5, 0.0),
            "cloches": (0.5, 0.6, 0.0), "triangle": (0.5, 0.4, 0.0), "hautbois": (0.27, 0.35, 0.15), "glock": (0.35, 0.4, 0.0),
        },
        {"duree": 2.6, "sombre": 0.4, "predelai": 0.03, "echo": p.sec(1.5), "retour": 0.25},
    )
    return maitrise(mix, rms_cible_db=-20.0), p.boucle


# ===========================================================================
# 1er mai — Brin de muguet (la majeur, valse lente, 108 bpm)
# ===========================================================================

A_M1 = Accord(45, [61, 64, 69], pc(9, 1, 4, 11, 6))
E_GS = Accord(44, [59, 64, 68], pc(4, 8, 11, 6, 1))
FSM_M = Accord(42, [57, 61, 66], pc(6, 9, 1, 4, 11))
CSM_E = Accord(40, [56, 61, 64], pc(1, 4, 8, 11, 6))
D_M1 = Accord(38, [57, 62, 66], pc(2, 6, 9, 4, 11))
A_CS1 = Accord(37, [57, 61, 64], pc(9, 1, 4, 11, 6))
BM7_M = Accord(35, [57, 62, 66], pc(11, 2, 6, 9, 4))
E_M1 = Accord(40, [56, 59, 64], pc(4, 8, 11, 6, 2))
E7_M = Accord(40, [56, 62, 64], pc(4, 8, 11, 2, 6))

MUGUET_ACCORDS = [A_M1, E_GS, FSM_M, CSM_E, D_M1, A_CS1, BM7_M, E_M1, A_M1, E_GS, FSM_M, CSM_E, D_M1, E_M1, A_M1, A_M1,
                  D_M1, E_M1, CSM_E, FSM_M, BM7_M, E_M1, A_M1, E7_M]
MUGUET_THEME = [
    (1, 0, 2, 76), (1, 2, 1, 73),
    (2, 0, 1, 71), (2, 1, 1, 76), (2, 2, 1, 80),
    (3, 0, 2, 81), (3, 2, 0.5, 78), (3, 2.5, 0.5, 76),
    (4, 0, 2, 73), (4, 2, 1, 76),
    (5, 0, 1, 78), (5, 1, 1, 81), (5, 2, 1, 86),
    (6, 0, 2, 85), (6, 2, 1, 81),
    (7, 0, 1, 83), (7, 1, 1, 78), (7, 2, 1, 74),
    (8, 0, 3, 76),
    (9, 0, 1, 73), (9, 1, 1, 76), (9, 2, 1, 81),
    (10, 0, 2, 80), (10, 2, 1, 76),
    (11, 0, 1, 78), (11, 1, 1, 81), (11, 2, 1, 85),
    (12, 0, 2, 80), (12, 2, 0.5, 78), (12, 2.5, 0.5, 76),
    (13, 0, 1, 74), (13, 1, 1, 78), (13, 2, 1, 81),
    (14, 0, 2, 83), (14, 2, 1, 80),
    (15, 0, 3, 81),
    (16, 0, 2, 73), (16, 2, 0.5, 74), (16, 2.5, 0.5, 76),
    (17, 0, 2, 78), (17, 2, 1, 74),
    (18, 0, 1, 76), (18, 1, 1, 80), (18, 2, 1, 83),
    (19, 0, 2, 85), (19, 2, 1, 80),
    (20, 0, 2, 81), (20, 2, 1, 78),
    (21, 0, 1, 74), (21, 1, 1, 78), (21, 2, 1, 81),
    (22, 0, 2, 80), (22, 2, 1, 83),
    (23, 0, 2, 81), (23, 2, 1, 76),
    (24, 0, 1, 80), (24, 1, 1, 74), (24, 2, 1, 71),
]


def brin_de_muguet() -> tuple[np.ndarray, float]:
    p = Partition(108, 3, 24, graine=201)
    A = MUGUET_ACCORDS
    verifie("muguet", MUGUET_THEME, A, 3)
    b = p.sec(1)
    rng = np.random.default_rng(202)
    for m in range(1, 25):
        acc = A[m - 1]
        # Guitare en arpèges : basse, puis les trois voix qui montent et redescendent.
        motif = [acc.basse, acc.voix[0], acc.voix[1], acc.voix[2], acc.voix[1], acc.voix[0]]
        for i, note in enumerate(motif):
            p.joue("guitare", pincee(mtof(note), 1.6 * b, p.vel(0.6 if i == 0 else 0.42), brillance=0.85, amorti=1.6, position=0.17), m, i * 0.5, pan=-0.25 + 0.06 * i)
        if m >= 9:
            p.joue("basse", contrebasse(mtof(acc.basse - 12), 2.6 * b, p.vel(0.5)), m, 0.0)
            for note in acc.voix:
                p.joue("cordes", cordes(mtof(note), 3 * b * 0.98, 0.36, attaque=0.5, relache=0.8, brillance=2300), m, 0.0, humain=0)
        # Clochettes de muguet : quelques notes de l'accord, très aiguës.
        if rng.uniform() < 0.55:
            note = int(rng.choice(acc.voix)) + 24
            p.joue("clochettes", glockenspiel(mtof(note), 0.5, p.vel(0.3)), m, float(rng.choice([1.0, 1.5, 2.0, 2.5])), pan=float(rng.uniform(-0.6, 0.6)))
    for m in (1, 9, 17):
        p.joue("triangle", triangle(0.35), m, 0.0, pan=0.5)
    for m, pos, d, note in MUGUET_THEME:
        if 9 <= m <= 16:
            p.joue("celesta", celesta(mtof(note), d * b, p.vel(0.7)), m, pos, pan=0.1)
            if pos == 0:
                p.joue("clochettes", glockenspiel(mtof(note + 12), d * b, p.vel(0.32)), m, pos, pan=-0.2)
        else:
            p.joue("sifflement", sifflement(mtof(note), d * b * 0.96, p.vel(0.68)), m, pos, pan=0.1)
    mix = mixe(
        p,
        {
            "guitare": (0.7, 0.3, 0.0), "basse": (0.55, 0.1, 0.0), "cordes": (0.3, 0.45, 0.0), "clochettes": (0.3, 0.5, 0.2),
            "triangle": (0.4, 0.4, 0.0), "celesta": (0.6, 0.35, 0.15), "sifflement": (0.32, 0.35, 0.15),
        },
        {"duree": 2.5, "sombre": 0.45, "predelai": 0.03, "echo": p.sec(1.5), "retour": 0.25},
    )
    return maitrise(mix, rms_cible_db=-20.5), p.boucle


# ===========================================================================
# Fête de la musique — Scène ouverte (mi dorien, funk, 116 bpm)
# ===========================================================================

EM9_S = Accord(40, [55, 59, 62, 66], pc(4, 7, 11, 2, 6, 9))
A13_S = Accord(33, [55, 61, 66], pc(9, 1, 4, 7, 6, 11, 2))
CMAJ7_S = Accord(36, [55, 59, 64], pc(0, 4, 7, 11, 2, 9))
B7_S = Accord(35, [57, 63, 66], pc(11, 3, 6, 9, 2, 7))
D9_S = Accord(38, [54, 60, 64], pc(2, 6, 9, 0, 4))
B7S9_S = Accord(35, [57, 62, 63], pc(11, 3, 6, 9, 2))

SCENE_ACCORDS = [EM9_S, A13_S, EM9_S, A13_S, EM9_S, A13_S, CMAJ7_S, B7_S, EM9_S, A13_S, EM9_S, A13_S, CMAJ7_S, D9_S, EM9_S, B7S9_S]
SCENE_THEME = [
    (9, 0, 0.5, 71), (9, 0.5, 0.5, 74), (9, 1, 0.5, 76), (9, 1.5, 0.5, 74), (9, 2, 1, 71), (9, 3, 0.5, 69), (9, 3.5, 0.5, 67),
    (10, 0, 1.5, 69), (10, 1.5, 0.5, 67), (10, 2, 1, 66), (10, 3, 1, 64),
    (11, 0, 0.5, 79), (11, 0.5, 0.5, 78), (11, 1, 0.5, 76), (11, 1.5, 0.5, 74), (11, 2, 1.5, 76), (11, 3.5, 0.5, 74),
    (12, 0, 2, 73), (12, 2, 1, 69), (12, 3, 1, 73),
    (13, 0, 1, 71), (13, 1, 0.5, 72), (13, 1.5, 0.5, 74), (13, 2, 1, 76), (13, 3, 1, 79),
    (14, 0, 1.5, 78), (14, 1.5, 0.5, 76), (14, 2, 1, 74), (14, 3, 1, 72),
    (15, 0, 0.5, 71), (15, 0.5, 0.5, 74), (15, 1, 0.5, 71), (15, 1.5, 0.5, 67), (15, 2, 2, 71),
    (16, 0, 1, 75), (16, 1, 1, 74), (16, 2, 1, 71), (16, 3, 1, 69),
]


def scene_ouverte() -> tuple[np.ndarray, float]:
    p = Partition(116, 4, 16, graine=211)
    A = SCENE_ACCORDS
    verifie("scene", SCENE_THEME, A, 4)
    b = p.sec(1)
    for m in range(1, 17):
        acc = A[m - 1]
        r = acc.basse
        sept = 11 if (r + 11) % 12 in {n % 12 for n in acc.voix} else 10
        for pos, ecart, d, v in ((0, 0, 0.45, 0.9), (0.75, 12, 0.2, 0.6), (1.5, sept, 0.2, 0.55), (2, 0, 0.4, 0.8), (2.75, 7, 0.2, 0.6), (3, 12, 0.2, 0.55), (3.5, sept, 0.4, 0.7)):
            p.joue("basse", basse_mediator(mtof(r + ecart), d * b, p.vel(v)), m, pos, humain=0.002)
        for pos in (0.5, 1.25, 1.5, 2.5, 3.25, 3.5):
            for i, note in enumerate(acc.voix[:3]):
                p.joue("guitare", pincee(mtof(note + 12), 0.12 * b, p.vel(0.55), brillance=1.5, amorti=14.0, position=0.12), m, pos + 0.006 * i, pan=0.45)
        for pos, d in ((0.0, 1.8), (2.75, 1.0)):
            for i, note in enumerate(acc.voix):
                p.joue("rhodes", piano_electrique(mtof(note), d * b, p.vel(0.45)), m, pos + 0.01 * i, pan=-0.35)
        for note in acc.voix[:3]:
            p.joue("orgue", orgue(mtof(note), 4 * b * 0.97, 0.35), m, 0.0, humain=0)
        for pos in (0.0, 1.75, 2.5):
            p.joue("gc", grosse_caisse(p.vel(0.85), douce=False, graine=m + int(pos * 4)), m, pos, humain=0.002)
        for pos in (1.0, 3.0):
            p.joue("cc", caisse_claire(p.vel(0.75), graine=m * 2 + int(pos)), m, pos)
            if m >= 9:
                p.joue("claps", claquement(p.vel(0.55), graine=m * 3 + int(pos)), m, pos, pan=0.1)
        p.joue("cc", caisse_claire(0.2, graine=m + 90), m, 2.75, pan=-0.1)
        for i in range(16):
            p.joue("hh", charleston(0.28 if i % 2 == 0 else 0.14, ouvert=(i == 14), graine=m * 19 + i), m, i * 0.25, pan=0.3, humain=0.002)
        # Section de cuivres : ponctuations dans la première moitié.
        if m <= 8:
            frappes = [(1.5, 0.2), (1.75, 0.35), (3.0, 0.4)] if m % 2 else [(0.75, 0.25), (2.5, 0.5)]
            for pos, d in frappes:
                for note in acc.voix[1:]:
                    p.joue("cuivres", cuivre(mtof(note + 12), d * b, p.vel(0.75)), m, pos, pan=0.1)
        if m in (1, 9):
            p.joue("cymbale", cymbale(0.55, graine=m), m, 0.0, pan=-0.2)
    for m, pos, d, note in SCENE_THEME:
        acc = A[m - 1]
        p.joue("cuivres", cuivre(mtof(note), d * b * 0.9, p.vel(0.85)), m, pos, pan=0.1)
        p.joue("cuivres", cuivre(mtof(_voix_basse(note, acc)), d * b * 0.9, p.vel(0.65)), m, pos, pan=-0.1)
    mix = mixe(
        p,
        {
            "basse": (1.1, 0.0, 0.0), "guitare": (0.8, 0.1, 0.0), "rhodes": (0.2, 0.2, 0.0), "orgue": (0.18, 0.2, 0.0), "gc": (0.42, 0.0, 0.0),
            "cc": (1.0, 0.2, 0.0), "claps": (1.2, 0.25, 0.0), "hh": (0.6, 0.05, 0.0), "cuivres": (0.35, 0.25, 0.0), "cymbale": (0.5, 0.2, 0.0),
        },
        {"duree": 1.6, "sombre": 0.45},
    )
    return maitrise(saturation(mix, 1.1), rms_cible_db=-18.5), p.boucle


# ===========================================================================
# 14 juillet — Défilé (si bémol majeur, marche, 116 bpm)
# ===========================================================================

BB_D = Accord(34, [58, 62, 65], pc(10, 2, 5, 0, 7))
F7_D = Accord(29, [57, 60, 63], pc(5, 9, 0, 3, 7))
EB_D = Accord(39, [58, 63, 67], pc(3, 7, 10, 5, 0))
BB_F = Accord(41, [58, 62, 65], pc(10, 2, 5, 0, 7))
F_D = Accord(29, [57, 60, 65], pc(5, 9, 0, 7, 2))
C7_D = Accord(36, [58, 64, 67], pc(0, 4, 7, 10, 2))

DEFILE_ACCORDS = [BB_D, F7_D, BB_D, EB_D, BB_F, F7_D, BB_D, F_D, EB_D, BB_D, C7_D, F_D, BB_D, EB_D, F7_D, BB_D]
DEFILE_THEME = [
    (1, 0, 1, 70), (1, 1, 0.75, 74), (1, 1.75, 0.25, 74), (1, 2, 1, 77), (1, 3, 1, 74),
    (2, 0, 1.5, 72), (2, 1.5, 0.5, 69), (2, 2, 1, 75), (2, 3, 1, 72),
    (3, 0, 0.75, 74), (3, 0.75, 0.25, 72), (3, 1, 0.75, 70), (3, 1.75, 0.25, 74), (3, 2, 1, 77), (3, 3, 1, 82),
    (4, 0, 2, 79), (4, 2, 1, 75), (4, 3, 1, 70),
    (5, 0, 1, 77), (5, 1, 0.75, 74), (5, 1.75, 0.25, 74), (5, 2, 1, 77), (5, 3, 1, 82),
    (6, 0, 1.5, 81), (6, 1.5, 0.5, 79), (6, 2, 1, 77), (6, 3, 1, 75),
    (7, 0, 1, 74), (7, 1, 1, 77), (7, 2, 1, 70), (7, 3, 1, 74),
    (8, 0, 3, 72), (8, 3, 1, 69),
    (9, 0, 1, 79), (9, 1, 0.75, 75), (9, 1.75, 0.25, 79), (9, 2, 1, 82), (9, 3, 1, 79),
    (10, 0, 1.5, 77), (10, 1.5, 0.5, 74), (10, 2, 2, 70),
    (11, 0, 1, 76), (11, 1, 0.75, 79), (11, 1.75, 0.25, 76), (11, 2, 1, 72), (11, 3, 1, 70),
    (12, 0, 2, 69), (12, 2, 1, 72), (12, 3, 1, 77),
    (13, 0, 1, 82), (13, 1, 0.75, 81), (13, 1.75, 0.25, 79), (13, 2, 1, 77), (13, 3, 1, 74),
    (14, 0, 1, 75), (14, 1, 1, 79), (14, 2, 1, 82), (14, 3, 1, 79),
    (15, 0, 1.5, 81), (15, 1.5, 0.5, 79), (15, 2, 1, 75), (15, 3, 1, 72),
    (16, 0, 2, 70), (16, 2, 1, 65), (16, 3, 1, 62),
]


def defile() -> tuple[np.ndarray, float]:
    p = Partition(116, 4, 16, graine=221)
    A = DEFILE_ACCORDS
    verifie("defile", DEFILE_THEME, A, 4)
    b = p.sec(1)
    tambour = [(0, 0.8), (0.75, 0.45), (1, 0.6), (1.5, 0.4), (1.75, 0.45), (2, 0.75), (2.5, 0.4), (2.75, 0.45), (3, 0.6), (3.5, 0.5)]
    for m in range(1, 17):
        acc = A[m - 1]
        # Oum-pa : tuba sur 1 et 3, accords des cors sur 2 et 4.
        for pos, note in ((0.0, acc.basse), (2.0, acc.basse + 7 if acc.basse + 7 <= 41 else acc.basse - 5)):
            p.joue("tuba", cuivre(mtof(note), 0.8 * b, p.vel(0.8)), m, pos)
        for pos in (1.0, 3.0):
            for i, note in enumerate(acc.voix):
                p.joue("cors", cor(mtof(note), 0.45 * b, p.vel(0.6)), m, pos + 0.008 * i, pan=-0.3 + 0.2 * i)
        for pos, v in tambour:
            p.joue("tambour", caisse_claire(p.vel(v * 0.75), graine=m * 23 + int(pos * 4)), m, pos, pan=0.15)
        if m in (8, 16):
            for i in range(8):
                p.joue("tambour", caisse_claire(0.3 + 0.06 * i, graine=900 + m + i), m, 2.0 + i * 0.25, pan=0.15)
        for pos in (0.0, 2.0):
            p.joue("gc", grosse_caisse(p.vel(0.8), graine=m + int(pos)), m, pos)
            p.joue("plateaux", cymbale(p.vel(0.4), graine=m * 2 + int(pos)), m, pos, pan=-0.25)
    for m, debut in ((4, 1.0), (12, 2.0)):
        p.table.pose("artifice", feu_artifice(0.5, graine=m), p.t(m, debut), pan=0.5 if m == 4 else -0.5)
    for m, pos, d, note in DEFILE_THEME:
        acc = A[m - 1]
        p.joue("trompettes", cuivre(mtof(note), d * b * 0.9, p.vel(0.85)), m, pos, pan=0.15)
        p.joue("trompettes", cuivre(mtof(_voix_basse(note, acc)), d * b * 0.9, p.vel(0.65)), m, pos, pan=-0.1)
        if m >= 9:
            p.joue("piccolo", flute(mtof(note + 12), d * b * 0.85, p.vel(0.5)), m, pos, pan=0.3)
            if pos in (0.0, 2.0):
                p.joue("glock", glockenspiel(mtof(note + 12), d * b, p.vel(0.35)), m, pos, pan=-0.3)
    mix = mixe(
        p,
        {
            "tuba": (0.45, 0.15, 0.0), "cors": (0.35, 0.3, 0.0), "tambour": (0.8, 0.25, 0.0), "gc": (0.45, 0.15, 0.0), "plateaux": (0.3, 0.3, 0.0),
            "artifice": (1.0, 0.6, 0.0), "trompettes": (0.34, 0.3, 0.0), "piccolo": (0.2, 0.3, 0.0), "glock": (0.18, 0.35, 0.0),
        },
        {"duree": 2.2, "sombre": 0.45, "predelai": 0.02},
    )
    return maitrise(mix, rms_cible_db=-19.0), p.boucle


def passe_lointain(y: np.ndarray) -> np.ndarray:
    """Son lointain : ni graves ni aigus."""
    return passe_bande(y, 400, 3000)


# ===========================================================================
# 11 novembre — Bleuets (fa mineur, 66 bpm, recueilli)
# ===========================================================================

FM_B = Accord(29, [56, 60, 65], pc(5, 8, 0, 7, 3))
DB_B = Accord(37, [56, 61, 65], pc(1, 5, 8, 0, 3))
AB_B = Accord(32, [56, 60, 63], pc(8, 0, 3, 10, 5))
EB_B = Accord(39, [55, 58, 63], pc(3, 7, 10, 5, 8))
BBM_B = Accord(34, [58, 61, 65], pc(10, 1, 5, 8, 0))
C_B = Accord(36, [55, 60, 64], pc(0, 4, 7, 5, 10))

BLEUETS_ACCORDS = [FM_B, DB_B, AB_B, EB_B, BBM_B, FM_B, DB_B, C_B, AB_B, EB_B, DB_B, C_B]
BLEUETS_COR = [
    (1, 0, 2, 65), (1, 2, 1, 68), (1, 3, 1, 72),
    (2, 0, 3, 73), (2, 3, 1, 72),
    (3, 0, 2, 72), (3, 2, 1, 70), (3, 3, 1, 68),
    (4, 0, 3, 67), (4, 3, 1, 70),
    (5, 0, 2, 73), (5, 2, 1, 72), (5, 3, 1, 70),
    (6, 0, 2, 68), (6, 2, 1, 72), (6, 3, 1, 65),
    (7, 0, 2, 68), (7, 2, 1, 65), (7, 3, 1, 61),
    (8, 0, 4, 64),
]
BLEUETS_VIOLON = [
    (9, 0, 2, 75), (9, 2, 1, 72), (9, 3, 1, 75),
    (10, 0, 3, 79), (10, 3, 1, 75),
    (11, 0, 2, 77), (11, 2, 1, 73), (11, 3, 1, 72),
    (12, 0, 4, 72),
]
SONNERIE = [(9, 0, 1, 63), (9, 1, 0.5, 68), (9, 1.5, 0.5, 72), (9, 2, 2, 75), (10, 0, 2, 75)]


def bleuets() -> tuple[np.ndarray, float]:
    p = Partition(66, 4, 12, graine=231, queue=5.0)
    A = BLEUETS_ACCORDS
    verifie("bleuets", BLEUETS_COR + BLEUETS_VIOLON, A, 4)
    b = p.sec(1)
    for m in range(1, 13):
        acc = A[m - 1]
        p.joue("graves", cordes(mtof(acc.basse), 4 * b * 0.98, 0.55, attaque=0.6, relache=1.2, brillance=900), m, 0.0, humain=0)
        p.joue("graves", cordes(mtof(acc.basse + 12), 4 * b * 0.98, 0.4, attaque=0.6, relache=1.2, brillance=1400), m, 0.0, humain=0)
        for note in acc.voix:
            p.joue("cordes", cordes(mtof(note), 4 * b * 0.98, 0.38, attaque=0.9, relache=1.4, brillance=2000), m, 0.0, humain=0)
        arp = [acc.basse + 24, acc.voix[0], acc.voix[1], acc.voix[2]]
        for i, note in enumerate(arp):
            p.joue("piano", piano_feutre(mtof(note), 2.2 * b, p.vel(0.4 if i else 0.5)), m, float(i), pan=-0.2)
        if m >= 9:
            for pos in (0.0, 0.75, 1.0, 2.0, 2.75, 3.0):
                p.joue("tambour", caisse_claire(p.vel(0.16 if pos % 1 else 0.24), graine=m * 13 + int(pos * 4)), m, pos, pan=0.25)
        if m in (8, 12):
            for i in range(12):
                p.joue("timbale", timbale(mtof(36 if m == 8 else 36), 0.15 + 0.04 * i, graine=600 + m + i), m, 1.0 + i * 0.25)
    p.table.pose("cloche", cloche(mtof(53), 0.45, duree=7.0), p.t(1, 0), pan=-0.4)
    for m, pos, d, note in BLEUETS_COR:
        p.joue("cor", cor(mtof(note), d * b * 0.97, p.vel(0.7)), m, pos, pan=0.1)
    for m, pos, d, note in BLEUETS_VIOLON:
        p.joue("violon", cordes(mtof(note), d * b * 0.97, 0.55, attaque=0.15, relache=0.6, brillance=3600), m, pos, pan=0.15, humain=0)
        p.joue("cor", cor(mtof(note - 12), d * b * 0.97, p.vel(0.5)), m, pos, pan=0.1)
    for m, pos, d, note in SONNERIE:
        p.joue("sonnerie", passe_lointain(cuivre(mtof(note), d * b * 0.92, 0.8)), m, pos, pan=-0.45)
    mix = mixe(
        p,
        {
            "graves": (0.4, 0.35, 0.0), "cordes": (0.3, 0.5, 0.0), "piano": (0.3, 0.45, 0.1), "tambour": (0.8, 0.4, 0.0), "timbale": (0.35, 0.45, 0.0),
            "cloche": (0.8, 0.7, 0.0), "cor": (0.48, 0.45, 0.0), "violon": (0.6, 0.5, 0.0), "sonnerie": (0.32, 0.8, 0.0),
        },
        {"duree": 3.6, "sombre": 0.55, "predelai": 0.04},
    )
    return maitrise(mix, rms_cible_db=-21.0), p.boucle


# ===========================================================================
# Halloween — Bal du manoir (si mineur, valse macabre, 144 bpm)
# ===========================================================================

BM_H = Accord(35, [59, 62, 66], pc(11, 2, 6, 9, 1))
FS7_H = Accord(42, [58, 61, 64], pc(6, 10, 1, 4, 7))
EM_H = Accord(40, [59, 64, 67], pc(4, 7, 11, 2, 9))
G_H = Accord(43, [59, 62, 67], pc(7, 11, 2, 6, 9))
FS_H = Accord(42, [58, 61, 66], pc(6, 10, 1, 4))
C_H = Accord(36, [60, 64, 67], pc(0, 4, 7, 11))

MANOIR_ACCORDS = [BM_H, BM_H, FS7_H, FS7_H, BM_H, BM_H, EM_H, FS7_H, G_H, EM_H, FS_H, BM_H, G_H, C_H, FS7_H, FS7_H] * 2
MANOIR_THEME = [
    (1, 0, 0.5, 83), (1, 0.5, 0.5, 85), (1, 1, 1, 86), (1, 2, 1, 83),
    (2, 0, 1, 78), (2, 1, 0.5, 81), (2, 1.5, 0.5, 79), (2, 2, 1, 78),
    (3, 0, 1, 82), (3, 1, 1, 85), (3, 2, 1, 88),
    (4, 0, 2, 85), (4, 2, 0.5, 82), (4, 2.5, 0.5, 79),
    (5, 0, 0.5, 83), (5, 0.5, 0.5, 85), (5, 1, 1, 86), (5, 2, 1, 90),
    (6, 0, 1, 86), (6, 1, 0.5, 85), (6, 1.5, 0.5, 83), (6, 2, 1, 81),
    (7, 0, 1, 79), (7, 1, 1, 83), (7, 2, 1, 88),
    (8, 0, 1, 85), (8, 1, 1, 82), (8, 2, 1, 78),
    (9, 0, 1.5, 83), (9, 1.5, 0.5, 81), (9, 2, 1, 79),
    (10, 0, 1.5, 83), (10, 1.5, 0.5, 81), (10, 2, 1, 79),
    (11, 0, 1, 78), (11, 1, 1, 82), (11, 2, 1, 85),
    (12, 0, 2, 86), (12, 2, 1, 83),
    (13, 0, 1, 79), (13, 1, 1, 83), (13, 2, 1, 86),
    (14, 0, 2, 88), (14, 2, 1, 84),
    (15, 0, 1, 82), (15, 1, 1, 85), (15, 2, 1, 88),
    (16, 0, 1, 85), (16, 1, 1, 82), (16, 2, 1, 78),
]


def bal_du_manoir() -> tuple[np.ndarray, float]:
    p = Partition(144, 3, 32, graine=241)
    A = MANOIR_ACCORDS
    theme = MANOIR_THEME + [(m + 16, pos, d, n) for m, pos, d, n in MANOIR_THEME]
    verifie("manoir", theme, A, 3)
    b = p.sec(1)
    rng = np.random.default_rng(242)
    for m in range(1, 33):
        acc = A[m - 1]
        plein = m > 16
        # Oum-pa-pa : clavecin et pizz.
        p.joue("clavecin", clavecin(mtof(acc.basse), 0.9 * b, p.vel(0.75)), m, 0.0, pan=-0.2)
        p.joue("pizz", contrebasse(mtof(acc.basse - 12 if acc.basse >= 40 else acc.basse), 1.0 * b, p.vel(0.7)), m, 0.0)
        for pos in (1.0, 2.0):
            for i, note in enumerate(acc.voix):
                p.joue("clavecin", clavecin(mtof(note), 0.5 * b, p.vel(0.45)), m, pos + 0.008 * i, pan=-0.2 + 0.1 * i)
        if m % 4 == 1:
            p.joue("timbale", timbale(mtof(acc.basse + 12 if acc.basse < 40 else acc.basse), 0.55 if not plein else 0.8), m, 0.0)
        # Os qui s'entrechoquent.
        if rng.uniform() < 0.5:
            p.joue("os", rimshot(p.vel(0.35), graine=m), m, float(rng.choice([1.0, 1.5, 2.0, 2.5])), pan=float(rng.uniform(-0.6, 0.6)))
        if plein:
            for note in acc.voix:
                p.joue("orgue", grand_orgue(mtof(note - 12), 3 * b * 0.97, 0.32), m, 0.0, humain=0)
            for note in acc.voix[:2]:
                p.joue("choeur", choeur(mtof(note), 3 * b, 0.45, voyelle="ou", attaque=0.4, relache=0.8, graine=m), m, 0.0, humain=0)
        elif m % 2 == 0:
            note = int(rng.choice(acc.voix)) + 24
            p.joue("boite", celesta(mtof(note) * 2 ** (-25 / 1200), 1.0, p.vel(0.35)), m, 1.5, pan=0.5)
    p.joue("cymbale", cymbale(0.45, graine=3), 17, 0.0, pan=0.3)
    for m, pos, d, note in theme:
        p.joue("xylo", xylophone(mtof(note), d * b, p.vel(0.8)), m, pos, pan=0.15)
        if m > 16:
            p.joue("theremine", theremine(mtof(note - 12), d * b * 0.95, p.vel(0.45)), m, pos, pan=-0.25, humain=0)
    mix = mixe(
        p,
        {
            "clavecin": (0.6, 0.3, 0.0), "pizz": (0.55, 0.15, 0.0), "timbale": (0.4, 0.4, 0.0), "os": (1.2, 0.4, 0.0), "orgue": (0.32, 0.5, 0.0),
            "choeur": (0.3, 0.6, 0.0), "boite": (0.3, 0.6, 0.3), "cymbale": (0.3, 0.4, 0.0), "xylo": (0.55, 0.3, 0.1), "theremine": (0.28, 0.5, 0.2),
        },
        {"duree": 3.0, "sombre": 0.55, "predelai": 0.04, "echo": p.sec(1.5), "retour": 0.3},
    )
    return maitrise(mix, rms_cible_db=-19.5), p.boucle


# ===========================================================================
# Élection du Dictateur — Proclamation (ré majeur, 92 bpm, apparat)
# ===========================================================================

D_E = Accord(38, [57, 62, 66], pc(2, 6, 9, 4, 11))
A_E = Accord(33, [57, 61, 64], pc(9, 1, 4, 11, 6))
BM_E = Accord(35, [59, 62, 66], pc(11, 2, 6, 9, 4))
FSM_E = Accord(42, [57, 61, 66], pc(6, 9, 1, 4, 11))
G_E = Accord(43, [59, 62, 67], pc(7, 11, 2, 9, 4))
D_FS_E = Accord(42, [57, 62, 66], pc(2, 6, 9, 4, 11))
EM_E = Accord(40, [59, 64, 67], pc(4, 7, 11, 2, 9))
A7_E = Accord(33, [55, 61, 64], pc(9, 1, 4, 7, 11, 2))
A7SUS_E = Accord(33, [55, 62, 64], pc(9, 2, 4, 7, 11))

PROCLAMATION_ACCORDS = [D_E, A_E, BM_E, FSM_E, G_E, D_FS_E, EM_E, A7_E, D_E, G_E, EM_E, A_E, BM_E, G_E, A7SUS_E, A7_E]
PROCLAMATION_THEME = [
    (1, 0, 1, 74), (1, 1, 0.5, 74), (1, 1.5, 0.5, 78), (1, 2, 1, 81), (1, 3, 1, 86),
    (2, 0, 2, 85), (2, 2, 1, 81), (2, 3, 1, 76),
    (3, 0, 1.5, 78), (3, 1.5, 0.5, 79), (3, 2, 1, 81), (3, 3, 1, 83),
    (4, 0, 3, 81), (4, 3, 1, 78),
    (5, 0, 1, 79), (5, 1, 0.5, 81), (5, 1.5, 0.5, 83), (5, 2, 1, 86), (5, 3, 1, 83),
    (6, 0, 2, 81), (6, 2, 1, 78), (6, 3, 1, 74),
    (7, 0, 1, 76), (7, 1, 1, 79), (7, 2, 1, 83), (7, 3, 1, 79),
    (8, 0, 3, 81), (8, 3, 0.5, 76), (8, 3.5, 0.5, 79),
    (9, 0, 1, 86), (9, 1, 1, 81), (9, 2, 1, 78), (9, 3, 1, 81),
    (10, 0, 1.5, 83), (10, 1.5, 0.5, 81), (10, 2, 2, 79),
    (11, 0, 1, 76), (11, 1, 1, 79), (11, 2, 1, 83), (11, 3, 1, 86),
    (12, 0, 2, 85), (12, 2, 2, 81),
    (13, 0, 1, 83), (13, 1, 1, 86), (13, 2, 1, 78), (13, 3, 1, 81),
    (14, 0, 2, 83), (14, 2, 1, 79), (14, 3, 1, 74),
    (15, 0, 2, 76), (15, 2, 1, 74), (15, 3, 1, 79),
    (16, 0, 2, 73), (16, 2, 1, 76), (16, 3, 1, 79),
]


def proclamation() -> tuple[np.ndarray, float]:
    p = Partition(92, 4, 16, graine=251)
    A = PROCLAMATION_ACCORDS
    verifie("proclamation", PROCLAMATION_THEME, A, 4)
    b = p.sec(1)
    for m in range(1, 17):
        acc = A[m - 1]
        for note in [acc.basse + 12] + acc.voix:
            p.joue("orgue", grand_orgue(mtof(note), 4 * b * 0.97, 0.3), m, 0.0, humain=0)
        # Continuo : clavecin en croches.
        arp = [acc.basse + 12, acc.voix[0], acc.voix[1], acc.voix[2]] * 2
        for i, note in enumerate(arp):
            p.joue("clavecin", clavecin(mtof(note + 12), 0.5 * b, p.vel(0.45 if i % 2 else 0.55)), m, i * 0.5, pan=0.35)
        p.joue("graves", cuivre(mtof(acc.basse), 1.8 * b, p.vel(0.6)), m, 0.0)
        p.joue("graves", cuivre(mtof(acc.basse), 1.8 * b, p.vel(0.5)), m, 2.0)
        tonique = mtof(38) if 2 in pc(acc.basse) | pc(*acc.voix) else mtof(33)
        for pos, v in ((0.0, 0.85), (0.75, 0.45), (1.0, 0.6), (2.0, 0.75), (3.0, 0.55), (3.5, 0.45)):
            p.joue("timbales", timbale(tonique if pos != 3.5 else mtof(33), p.vel(v), graine=m * 7 + int(pos * 4)), m, pos)
        if m >= 9:
            for note in acc.voix:
                p.joue("choeur", choeur(mtof(note), 4 * b, 0.5, voyelle="a", attaque=0.35, relache=0.8, graine=m), m, 0.0, humain=0)
            for note in acc.voix:
                p.joue("cordes", cordes(mtof(note + 12), 4 * b * 0.98, 0.35, attaque=0.3, relache=0.6, brillance=3200), m, 0.0, humain=0)
        if m in (8, 16):
            for i in range(8):
                p.joue("tambour", caisse_claire(0.3 + 0.07 * i, graine=700 + m + i), m, 2.0 + i * 0.25, pan=-0.15)
        if m in (1, 9):
            p.joue("cymbale", cymbale(0.6, graine=m), m, 0.0, pan=0.25)
    for m, pos, d, note in PROCLAMATION_THEME:
        acc = A[m - 1]
        p.joue("trompettes", cuivre(mtof(note), d * b * 0.92, p.vel(0.9)), m, pos, pan=0.1)
        p.joue("trompettes", cuivre(mtof(_voix_basse(note, acc)), d * b * 0.92, p.vel(0.7)), m, pos, pan=-0.12)
    mix = mixe(
        p,
        {
            "orgue": (0.3, 0.45, 0.0), "clavecin": (0.45, 0.3, 0.0), "graves": (0.3, 0.3, 0.0), "timbales": (0.3, 0.35, 0.0), "choeur": (0.33, 0.5, 0.0),
            "cordes": (0.35, 0.45, 0.0), "tambour": (0.4, 0.3, 0.0), "cymbale": (0.32, 0.35, 0.0), "trompettes": (0.36, 0.4, 0.0),
        },
        {"duree": 3.2, "sombre": 0.5, "predelai": 0.035},
    )
    return maitrise(mix, rms_cible_db=-19.0), p.boucle


EVENEMENTS = {
    "roseraie": ("Roseraie", roseraie),
    "brasombre": ("Brasombre", brasombre),
    "farce": ("Farce sous-marine", farce),
    "cloches": ("Les cloches reviennent", cloches_de_paques),
    "muguet": ("Brin de muguet", brin_de_muguet),
    "scene": ("Scène ouverte", scene_ouverte),
    "defile": ("Défilé", defile),
    "bleuets": ("Bleuets", bleuets),
    "manoir": ("Bal du manoir", bal_du_manoir),
    "proclamation": ("Proclamation", proclamation),
}
