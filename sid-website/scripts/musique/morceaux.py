"""
Les morceaux du S.I.D. : compositions originales (CC0), écrites note par note.

Chaque morceau est une boucle : `boucle` secondes de musique, suivies d'une
queue (réverbération, notes qui sonnent encore). Le lecteur du site relance
le fichier toutes les `boucle` secondes, la queue recouvrant le début de la
reprise : pas de couture audible.
"""

from __future__ import annotations

import math
import os
from dataclasses import dataclass, field

import numpy as np

from synthe import (
    Table,
    balais,
    bruit_8bits,
    caisse_claire,
    carre,
    celesta,
    charleston,
    chorus,
    claquement,
    contrebasse,
    cordes,
    craquements,
    cuivre,
    echo,
    glockenspiel,
    grelots,
    grosse_caisse,
    maitrise,
    mtof,
    nappe,
    passe_bas,
    passe_haut,
    piano_electrique,
    pincee,
    reverberation,
    ride,
    rimshot,
    saturation,
    scie,
    temps,
    timbale,
    tom,
    trem_stereo,
    triangle,
    triangle_8bits,
    vibraphone,
    ech,
)

QUEUE = 3.5


@dataclass
class Accord:
    basse: int
    voix: list[int]
    permises: set[int] = field(default_factory=set)


class Partition:
    def __init__(self, bpm: float, tpm: int, mesures: int, swing: float = 0.5, graine: int = 1):
        self.bpm, self.tpm, self.mesures, self.swing = bpm, tpm, mesures, swing
        self.boucle = mesures * tpm * 60 / bpm
        self.table = Table(self.boucle + QUEUE)
        self.rng = np.random.default_rng(graine)

    def sec(self, temps_: float) -> float:
        return temps_ * 60 / self.bpm

    def t(self, mesure: int, pos: float) -> float:
        f = pos - math.floor(pos)
        if self.swing != 0.5 and abs(f - 0.5) < 1e-9:
            pos = math.floor(pos) + self.swing
        return ((mesure - 1) * self.tpm + pos) * 60 / self.bpm

    def joue(self, piste: str, son: np.ndarray, mesure: int, pos: float, pan: float = 0.0, gain: float = 1.0, humain: float = 0.004) -> None:
        t = self.t(mesure, pos) + (self.rng.normal(0, humain) if humain else 0)
        self.table.pose(piste, son, max(0.0, t), pan, gain)

    def vel(self, v: float, ecart: float = 0.06) -> float:
        return float(np.clip(v + self.rng.normal(0, ecart), 0.05, 1.0))


def verifie(nom: str, melodie: list[tuple], accords: list[Accord], tpm: int) -> int:
    """Signale les notes longues ou sur un temps fort qui sortent de l'accord."""
    fautes = 0
    forts = {0.0, 2.0} if tpm == 4 else {0.0}
    for m, pos, d, note, *_ in melodie:
        a = accords[m - 1]
        if (pos in forts or d >= 0.99) and note % 12 not in a.permises:
            print(f"  [{nom}] mesure {m}, temps {pos} : {note} hors accord")
            fautes += 1
    return fautes


def pc(*notes: int) -> set[int]:
    return {n % 12 for n in notes}


def mixe(p: Partition, reglages: dict[str, tuple[float, float, float]], rev: dict) -> np.ndarray:
    """reglages : piste -> (gain, envoi réverb, envoi écho)."""
    n = p.table.n
    sec = np.zeros((2, n))
    envoi_rev = np.zeros((2, n))
    envoi_echo = np.zeros((2, n))
    for nom, piste in p.table.pistes.items():
        g, r, e = reglages.get(nom, (1.0, 0.2, 0.0))
        if os.environ.get("NIVEAUX"):
            print(f"    {nom:10s} {20 * np.log10(np.sqrt(((piste * g) ** 2).mean()) + 1e-9):6.1f} dB")
        sec += piste * g
        envoi_rev += piste * g * r
        envoi_echo += piste * g * e
    if rev.get("echo"):
        e = echo(envoi_echo, rev["echo"], retour=rev.get("retour", 0.35), repetitions=6)
        sec += e
        envoi_rev += e * 0.5
    sec += reverberation(envoi_rev, duree=rev.get("duree", 2.0), predelai=rev.get("predelai", 0.02), sombre=rev.get("sombre", 0.5))
    return sec


# ===========================================================================
# 1. Filature — le Dossier Central (ré mineur, jazz feutré, 88 bpm, swing)
# ===========================================================================

DM9 = Accord(38, [53, 57, 60, 64], pc(2, 5, 9, 0, 4, 7, 11))
BBMAJ9 = Accord(34, [53, 57, 60, 62], pc(10, 2, 5, 9, 0, 4, 7))
GM9 = Accord(31, [53, 57, 58, 62], pc(7, 10, 2, 5, 9, 0, 4))
A7B9 = Accord(33, [55, 58, 61, 64], pc(9, 1, 4, 7, 10, 5))
EM7B5 = Accord(40, [55, 58, 62, 64], pc(4, 7, 10, 2, 9, 0))
FMAJ9 = Accord(41, [57, 60, 64, 67], pc(5, 9, 0, 4, 7, 2, 11))
AM9 = Accord(33, [55, 59, 60, 64], pc(9, 0, 4, 7, 11, 2))
BBLYD = Accord(34, [57, 60, 62, 64], pc(10, 2, 5, 9, 0, 4, 7))
A7ALT = Accord(33, [55, 58, 61, 65], pc(9, 1, 4, 7, 10, 5, 0))

FILATURE_ACCORDS = [DM9, BBMAJ9, GM9, A7B9, DM9, BBMAJ9, EM7B5, A7B9, FMAJ9, AM9, BBLYD, A7B9, DM9, GM9, EM7B5, A7ALT]

# (mesure, temps, durée en temps, note)
FILATURE_THEME = [
    (1, 1.0, 0.5, 69), (1, 1.5, 0.5, 72), (1, 2.0, 1.5, 74), (1, 3.5, 0.5, 76),
    (2, 0.0, 1.0, 77), (2, 1.0, 1.0, 76), (2, 2.0, 2.0, 74),
    (3, 1.0, 0.5, 70), (3, 1.5, 0.5, 74), (3, 2.0, 1.5, 77), (3, 3.5, 0.5, 76),
    (4, 0.0, 1.0, 73), (4, 1.0, 0.5, 70), (4, 1.5, 2.5, 69),
    (5, 1.0, 0.5, 69), (5, 1.5, 0.5, 72), (5, 2.0, 0.5, 74), (5, 2.5, 0.5, 77), (5, 3.0, 1.0, 76),
    (6, 0.0, 3.0, 74), (6, 3.5, 0.5, 72),
    (7, 0.0, 1.0, 70), (7, 1.0, 0.5, 72), (7, 1.5, 0.5, 74), (7, 2.0, 1.0, 76), (7, 3.0, 1.0, 74),
    (8, 0.0, 0.5, 73), (8, 0.5, 0.5, 74), (8, 1.0, 1.0, 76), (8, 2.0, 0.5, 70), (8, 2.5, 1.5, 69),
    (9, 0.0, 1.5, 79), (9, 1.5, 0.5, 77), (9, 2.0, 2.0, 76),
    (10, 0.0, 1.0, 76), (10, 1.0, 0.5, 74), (10, 1.5, 0.5, 72), (10, 2.0, 2.0, 71),
    (11, 0.0, 1.5, 76), (11, 1.5, 0.5, 74), (11, 2.0, 1.0, 72), (11, 3.0, 1.0, 69),
    (12, 0.0, 1.0, 73), (12, 1.0, 1.0, 76), (12, 2.0, 1.0, 79), (12, 3.0, 1.0, 82),
    (13, 0.0, 2.0, 81), (13, 2.0, 1.0, 77), (13, 3.0, 1.0, 76),
    (14, 0.0, 1.5, 74), (14, 1.5, 0.5, 70), (14, 2.0, 2.0, 69),
    (15, 0.5, 0.5, 67), (15, 1.0, 0.5, 70), (15, 1.5, 0.5, 74), (15, 2.0, 1.0, 72), (15, 3.0, 1.0, 70),
    (16, 0.0, 1.0, 73), (16, 1.0, 1.0, 69),
]


def filature() -> tuple[np.ndarray, float]:
    p = Partition(88, 4, 16, swing=0.62, graine=11)
    A = FILATURE_ACCORDS
    verifie("filature", FILATURE_THEME, A, 4)
    b = p.sec(1)

    # Piano électrique : accords syncopés ; le dernier coup de la mesure annonce l'accord suivant.
    motifs = [[(0.0, 1.4, 0.62), (2.5, 0.45, 0.48), (3.5, 0.9, 0.55)], [(1.0, 0.45, 0.5), (1.5, 1.9, 0.58)]]
    for m in range(1, 17):
        for pos, d, v in motifs[(m - 1) % 2]:
            acc = A[m % 16] if pos >= 3.5 else A[m - 1]
            vel = p.vel(v)
            for i, note in enumerate(acc.voix):
                p.joue("piano", piano_electrique(mtof(note), d * b, vel * (0.9 if i else 1.0)), m, pos + 0.004 * i, pan=-0.15 + 0.08 * i)

    # Contrebasse : deux temps, note de passage chromatique vers l'accord suivant.
    for m in range(1, 17):
        acc, suiv = A[m - 1], A[m % 16]
        r = acc.basse
        quinte = r + 7 if r + 7 <= 45 else r - 5
        approche = suiv.basse + (1 if m % 2 else -1)
        p.joue("basse", contrebasse(mtof(r), 1.5 * b, p.vel(0.8)), m, 0.0)
        p.joue("basse", contrebasse(mtof(quinte), 1.1 * b, p.vel(0.65)), m, 2.0)
        p.joue("basse", contrebasse(mtof(approche), 0.45 * b, p.vel(0.55)), m, 3.5)

    # Vibraphone : le thème.
    for m, pos, d, note in FILATURE_THEME:
        p.joue("vibra", vibraphone(mtof(note), d * b, p.vel(0.66)), m, pos, pan=0.22)

    # Nappe discrète sur la seconde moitié.
    for m in range(9, 17):
        for note in A[m - 1].voix:
            p.joue("nappe", nappe(mtof(note + 12), 4 * b, 0.5, ouverture=1400, graine=m), m, 0.0, humain=0)

    # Batterie aux balais.
    for m in range(1, 17):
        p.joue("gc", grosse_caisse(p.vel(0.7)), m, 0.0)
        p.joue("gc", grosse_caisse(p.vel(0.45)), m, 2.5)
        if m % 4 == 0:
            p.joue("gc", grosse_caisse(p.vel(0.4)), m, 3.5)
        for pos in (1.0, 3.0):
            p.joue("cc", balais(p.vel(0.55), graine=m * 7 + int(pos)), m, pos)
            p.joue("cc", caisse_claire(p.vel(0.22), graine=m), m, pos)
            p.joue("hh", charleston(p.vel(0.14), graine=m + int(pos)), m, pos, pan=-0.3)
        for pos, v in [(0.0, 0.3), (1.0, 0.42), (1.5, 0.25), (2.0, 0.3), (3.0, 0.42), (3.5, 0.25)]:
            p.joue("ride", ride(p.vel(v, 0.04), graine=m * 11 + int(pos * 2)), m, pos, pan=0.35)
        if m == 16:
            for pos in (2.5, 3.0, 3.5):
                p.joue("cc", caisse_claire(p.vel(0.18), graine=99 + int(pos * 2)), m, pos)

    p.table.pistes["piano"] = trem_stereo(chorus(p.table.pistes["piano"], melange=0.35), vitesse=3.6, profondeur=0.25)
    mix = mixe(
        p,
        {
            "piano": (0.41, 0.22, 0.0),
            "basse": (0.95, 0.03, 0.0),
            "vibra": (0.56, 0.32, 0.12),
            "nappe": (0.10, 0.5, 0.0),
            "gc": (0.75, 0.04, 0.0),
            "cc": (0.9, 0.12, 0.0),
            "hh": (0.6, 0.05, 0.0),
            "ride": (0.44, 0.12, 0.0),
        },
        {"duree": 2.2, "sombre": 0.55, "echo": p.sec(0.75), "retour": 0.3},
    )
    mix = passe_bas(mix, 13000, 1)
    mix += craquements(mix.shape[1], densite=4, graine=5) * 0.012
    return maitrise(saturation(mix * 0.9, 1.2), rms_cible_db=-19.5), p.boucle


# ===========================================================================
# 2. Veillée — Noël (fa majeur, valse, 138 bpm)
# ===========================================================================

F_ = Accord(41, [57, 60, 65], pc(5, 9, 0, 7, 2))
F_E = Accord(40, [57, 60, 64], pc(5, 9, 0, 4, 7, 2))
DMIN = Accord(38, [57, 62, 65], pc(2, 5, 9, 4, 7))
DM_C = Accord(36, [57, 62, 65], pc(2, 5, 9, 0, 4))
BB_ = Accord(34, [58, 62, 65], pc(10, 2, 5, 0, 7))
F_A = Accord(33, [60, 65, 69], pc(5, 9, 0, 7, 2))
GM7 = Accord(31, [58, 62, 65], pc(7, 10, 2, 5, 9))
C7 = Accord(36, [58, 64, 67], pc(0, 4, 7, 10, 2, 9))
A7 = Accord(33, [61, 64, 67], pc(9, 1, 4, 7, 10))
BBM = Accord(34, [58, 61, 65], pc(10, 1, 5, 0, 7))
F_C = Accord(36, [60, 65, 69], pc(5, 9, 0, 7, 2))
D7 = Accord(38, [60, 62, 66], pc(2, 6, 9, 0, 4))

VEILLEE_ACCORDS = [F_, F_E, DMIN, DM_C, BB_, F_A, GM7, C7, F_, A7, DMIN, BBM, F_C, D7, GM7, C7] * 2

VEILLEE_THEME = [
    (1, 0, 1, 72), (1, 1, 1, 69), (1, 2, 1, 72),
    (2, 0, 2, 77), (2, 2, 1, 76),
    (3, 0, 1, 74), (3, 1, 1, 69), (3, 2, 1, 74),
    (4, 0, 2, 77), (4, 2, 1, 72),
    (5, 0, 1, 74), (5, 1, 1, 72), (5, 2, 1, 70),
    (6, 0, 2, 69), (6, 2, 1, 72),
    (7, 0, 1, 70), (7, 1, 1, 74), (7, 2, 1, 77),
    (8, 0, 2, 76), (8, 2, 1, 72),
    (9, 0, 1, 72), (9, 1, 1, 69), (9, 2, 1, 72),
    (10, 0, 2, 73), (10, 2, 1, 76),
    (11, 0, 1, 77), (11, 1, 1, 76), (11, 2, 1, 74),
    (12, 0, 3, 73),
    (13, 0, 1, 72), (13, 1, 1, 77), (13, 2, 1, 81),
    (14, 0, 2, 81), (14, 2, 1, 78),
    (15, 0, 1, 79), (15, 1, 1, 77), (15, 2, 1, 74),
    (16, 0, 2, 76), (16, 2, 1, 72),
]


def veillee() -> tuple[np.ndarray, float]:
    p = Partition(138, 3, 32, graine=22)
    A = VEILLEE_ACCORDS
    theme = VEILLEE_THEME + [(m + 16, pos, d, n) for m, pos, d, n in VEILLEE_THEME]
    verifie("veillee", theme, A, 3)
    b = p.sec(1)

    for m in range(1, 33):
        acc = A[m - 1]
        plein = m > 16
        # Pizzicati : la basse sur le temps, l'accord sur les deux autres.
        p.joue("pizz", pincee(mtof(acc.basse + 12), 0.9 * b, p.vel(0.8), brillance=0.7, amorti=3.0, position=0.3), m, 0.0, pan=-0.1)
        p.joue("contrebasse", contrebasse(mtof(acc.basse), 1.2 * b, p.vel(0.7)), m, 0.0, pan=0.05)
        for pos in (1.0, 2.0):
            for i, note in enumerate(acc.voix):
                p.joue("pizz", pincee(mtof(note), 0.5 * b, p.vel(0.45 if pos == 1 else 0.38), brillance=0.5, amorti=5.0, position=0.25), m, pos + 0.006 * i, pan=0.25 - 0.12 * i)
        # Cordes tenues, plus présentes la seconde fois.
        if m > 8:
            for note in acc.voix:
                p.joue("cordes", cordes(mtof(note), 3 * b * 0.98, 0.5, attaque=0.35, relache=0.6, brillance=2200), m, 0.0, humain=0)
        if plein:
            # Harpe : arpège en croches.
            r = acc.basse + 12
            arp = [r, acc.voix[0], acc.voix[1], acc.voix[2], acc.voix[1] + 12 if acc.voix[1] + 12 < 84 else acc.voix[1], acc.voix[0] + 12]
            for i, note in enumerate(arp):
                p.joue("harpe", pincee(mtof(note), 1.2 * b, p.vel(0.5), brillance=1.1, amorti=1.6, position=0.15), m, i * 0.5, pan=0.4 - 0.13 * i)
            p.joue("grelots", grelots(p.vel(0.6), graine=m), m, 0.0, pan=0.3)
            for pos in (1.0, 2.0):
                p.joue("grelots", grelots(p.vel(0.32), graine=m * 3 + int(pos)), m, pos, pan=0.3)
        if m in (1, 12, 17, 28):
            p.joue("triangle", triangle(0.5), m, 0.0, pan=0.5)

    for m, pos, d, note in theme:
        p.joue("celesta", celesta(mtof(note), d * b, p.vel(0.72)), m, pos, pan=-0.05)
        if m > 16 and pos == 0:
            p.joue("glock", glockenspiel(mtof(note + 12), d * b, p.vel(0.4)), m, pos, pan=0.2)

    mix = mixe(
        p,
        {
            "pizz": (1.0, 0.25, 0.0),
            "contrebasse": (0.55, 0.1, 0.0),
            "cordes": (0.28, 0.45, 0.0),
            "harpe": (0.5, 0.4, 0.0),
            "grelots": (0.89, 0.2, 0.0),
            "triangle": (0.25, 0.4, 0.0),
            "celesta": (0.62, 0.35, 0.1),
            "glock": (0.22, 0.4, 0.0),
        },
        {"duree": 2.8, "sombre": 0.45, "predelai": 0.03, "echo": p.sec(1.5), "retour": 0.25},
    )
    return maitrise(mix, rms_cible_db=-20.0), p.boucle


# ===========================================================================
# 3. Salle de jeux — mini-jeux (do majeur, 8 bits adouci, 124 bpm)
# ===========================================================================

C_ = Accord(36, [60, 64, 67], pc(0, 4, 7, 2, 9, 11, 5))
G_B = Accord(35, [59, 62, 67], pc(7, 11, 2, 9, 4, 0, 5))
AMIN = Accord(33, [60, 64, 69], pc(9, 0, 4, 7, 2, 11))
F_MAJ = Accord(41, [60, 65, 69], pc(5, 9, 0, 2, 7, 4))
G_ = Accord(31, [59, 62, 67], pc(7, 11, 2, 9, 4, 5, 0))
DM7 = Accord(38, [60, 62, 65], pc(2, 5, 9, 0, 4, 7, 11))
EM7 = Accord(40, [59, 62, 67], pc(4, 7, 11, 2, 9, 0))
G7 = Accord(31, [59, 62, 65], pc(7, 11, 2, 5, 9, 4, 0))

JEUX_ACCORDS = [C_, G_B, AMIN, F_MAJ, C_, G_B, AMIN, G_, DM7, G_, EM7, AMIN, F_MAJ, G_, F_MAJ, G7]

JEUX_THEME = [
    (1, 0, 0.5, 76), (1, 0.5, 0.5, 79), (1, 1, 1, 84), (1, 2, 0.5, 83), (1, 2.5, 0.5, 79), (1, 3, 1, 76),
    (2, 0, 0.5, 74), (2, 0.5, 0.5, 79), (2, 1, 1, 83), (2, 2, 0.5, 81), (2, 2.5, 0.5, 79), (2, 3, 1, 74),
    (3, 0, 0.5, 72), (3, 0.5, 0.5, 76), (3, 1, 1, 81), (3, 2, 0.5, 79), (3, 2.5, 0.5, 76), (3, 3, 0.5, 72), (3, 3.5, 0.5, 74),
    (4, 0, 1.5, 77), (4, 1.5, 0.5, 76), (4, 2, 1, 74), (4, 3, 1, 72),
    (5, 0, 0.5, 76), (5, 0.5, 0.5, 79), (5, 1, 1, 84), (5, 2, 0.5, 83), (5, 2.5, 0.5, 79), (5, 3, 1, 76),
    (6, 0, 1, 86), (6, 1, 0.5, 84), (6, 1.5, 0.5, 83), (6, 2, 1, 79), (6, 3, 1, 74),
    (7, 0, 0.5, 76), (7, 0.5, 0.5, 77), (7, 1, 0.5, 79), (7, 1.5, 0.5, 81), (7, 2, 1, 84), (7, 3, 1, 81),
    (8, 0, 1, 79), (8, 1, 0.5, 77), (8, 1.5, 0.5, 76), (8, 2, 2, 74),
    (9, 0, 0.5, 77), (9, 0.5, 0.5, 81), (9, 1, 1, 84), (9, 2, 0.5, 81), (9, 2.5, 0.5, 77), (9, 3, 1, 74),
    (10, 0, 1.5, 79), (10, 1.5, 0.5, 83), (10, 2, 1, 86), (10, 3, 1, 83),
    (11, 0, 0.5, 76), (11, 0.5, 0.5, 79), (11, 1, 1, 83), (11, 2, 0.5, 79), (11, 2.5, 0.5, 76), (11, 3, 1, 71),
    (12, 0, 1, 72), (12, 1, 1, 76), (12, 2, 2, 81),
    (13, 0, 0.5, 81), (13, 0.5, 0.5, 79), (13, 1, 0.5, 77), (13, 1.5, 0.5, 76), (13, 2, 1, 77), (13, 3, 1, 81),
    (14, 0, 0.5, 79), (14, 0.5, 0.5, 77), (14, 1, 0.5, 76), (14, 1.5, 0.5, 74), (14, 2, 2, 79),
    (15, 0, 0.5, 77), (15, 0.5, 0.5, 81), (15, 1, 1, 84), (15, 2, 1, 81), (15, 3, 1, 77),
    (16, 0, 1, 79), (16, 1, 0.5, 83), (16, 1.5, 0.5, 86), (16, 2, 1, 89), (16, 3, 1, 83),
]


def salle_de_jeux() -> tuple[np.ndarray, float]:
    p = Partition(124, 4, 16, graine=33)
    A = JEUX_ACCORDS
    verifie("jeux", JEUX_THEME, A, 4)
    b = p.sec(1)

    for m in range(1, 17):
        acc = A[m - 1]
        # Basse 8 bits en octaves.
        for i in range(8):
            note = acc.basse + (12 if i % 2 else 0) + 12
            p.joue("basse", triangle_8bits(mtof(note), 0.42 * b, 0.9), m, i * 0.5, humain=0)
        # Arpège rapide (doubles croches), discret.
        arp = acc.voix + [acc.voix[0] + 12]
        for i in range(16):
            note = arp[i % 4] + 12
            p.joue("arpege", carre(mtof(note), 0.2 * b, 0.45, largeur=0.125, vib=False), m, i * 0.25, pan=0.35 if i % 2 else -0.35, humain=0)
        # Batterie.
        for pos in (0.0, 2.0):
            p.joue("gc", grosse_caisse(0.85, douce=False, graine=m), m, pos, humain=0)
        if m % 2 == 0:
            p.joue("gc", grosse_caisse(0.6, douce=False, graine=m + 50), m, 2.5, humain=0)
        for pos in (1.0, 3.0):
            p.joue("cc", bruit_8bits(0.8, 0.16, graine=m * 5 + int(pos)), m, pos, humain=0)
            p.joue("cc", caisse_claire(0.25, graine=m), m, pos, humain=0)
        for i in range(8):
            p.joue("hh", bruit_8bits(0.35 if i % 2 else 0.22, 0.05, graine=m * 17 + i), m, i * 0.5, pan=0.2, humain=0)
        if m in (8, 16):
            for i, pos in enumerate((3.0, 3.25, 3.5, 3.75)):
                p.joue("cc", bruit_8bits(0.5 + 0.1 * i, 0.1, graine=300 + m + i, grave=True), m, pos, humain=0)

    for m, pos, d, note in JEUX_THEME:
        p.joue("melodie", carre(mtof(note), d * b * 0.92, 0.75, largeur=0.25), m, pos, pan=0.12, humain=0.002)
        p.joue("melodie2", carre(mtof(note - 12), d * b * 0.92, 0.35, largeur=0.5, vib=False), m, pos, pan=-0.35, humain=0.002)

    mix = mixe(
        p,
        {
            "basse": (0.24, 0.02, 0.0),
            "arpege": (0.21, 0.2, 0.15),
            "gc": (0.58, 0.02, 0.0),
            "cc": (0.86, 0.1, 0.0),
            "hh": (0.6, 0.05, 0.0),
            "melodie": (0.68, 0.15, 0.2),
            "melodie2": (0.35, 0.1, 0.0),
        },
        {"duree": 1.2, "sombre": 0.6, "echo": p.sec(0.75), "retour": 0.28},
    )
    mix = passe_bas(mix, 11000, 2)
    return maitrise(mix, rms_cible_db=-20.0), p.boucle


# ===========================================================================
# 4. Déclassifié — le récap de l'année (do mineur, cinéma, 100 bpm)
# ===========================================================================

CM = Accord(36, [60, 63, 67], pc(0, 3, 7, 2, 5, 10))
AB = Accord(32, [60, 63, 68], pc(8, 0, 3, 10, 7))
EB = Accord(39, [58, 63, 67], pc(3, 7, 10, 5, 0))
BB = Accord(34, [58, 62, 65], pc(10, 2, 5, 0, 7))
FM = Accord(41, [60, 65, 68], pc(5, 8, 0, 3, 7))
G_SUS = Accord(31, [59, 62, 67], pc(7, 11, 2, 0, 5))
GM = Accord(31, [58, 62, 67], pc(7, 10, 2, 5, 0))
EB_G = Accord(31, [58, 63, 67], pc(3, 7, 10, 5, 0))

RECAP_ACCORDS = [CM, AB, EB, BB, CM, AB, FM, G_SUS, AB, BB, GM, CM, AB, BB, EB_G, G_SUS]

RECAP_THEME = [
    (5, 0, 1.5, 72), (5, 1.5, 0.5, 79), (5, 2, 1.5, 79), (5, 3.5, 0.5, 77),
    (6, 0, 1.5, 75), (6, 1.5, 0.5, 72), (6, 2, 2, 72),
    (7, 0, 1.5, 77), (7, 1.5, 0.5, 80), (7, 2, 1.5, 80), (7, 3.5, 0.5, 79),
    (8, 0, 3, 79), (8, 3, 1, 74),
    (9, 0, 1.5, 72), (9, 1.5, 0.5, 75), (9, 2, 2, 80),
    (10, 0, 1.5, 74), (10, 1.5, 0.5, 77), (10, 2, 2, 82),
    (11, 0, 1.5, 79), (11, 1.5, 0.5, 82), (11, 2, 2, 86),
    (12, 0, 4, 84),
    (13, 0, 1.5, 84), (13, 1.5, 0.5, 80), (13, 2, 2, 75),
    (14, 0, 1.5, 77), (14, 1.5, 0.5, 74), (14, 2, 2, 70),
    (15, 0, 2, 79), (15, 2, 1, 75), (15, 3, 1, 70),
    (16, 0, 2, 74), (16, 2, 2, 71),
]


def recap() -> tuple[np.ndarray, float]:
    p = Partition(100, 4, 16, graine=44)
    A = RECAP_ACCORDS
    verifie("recap", RECAP_THEME, A, 4)
    b = p.sec(1)

    for m in range(1, 17):
        acc = A[m - 1]
        # Basse synthétique en croches.
        for i in range(8):
            note = acc.basse + (12 if i == 7 else 0)
            n = ech(0.45 * b + 0.05)
            fr = np.full(n, mtof(note))
            son = passe_bas(scie(fr) * np.exp(-temps(n) * 3), 900, 2)
            p.joue("basse", son * 0.9, m, i * 0.5, humain=0)
        # Cordes en staccato : 3 + 3 + 2 en doubles croches.
        accents = [1, 0, 0, 1, 0, 0, 1, 0] * 2
        for i in range(16):
            note = acc.voix[0] if i % 4 != 3 else acc.voix[1]
            p.joue("ostinato", cordes(mtof(note), 0.16 * b, 0.55 + 0.35 * accents[i], attaque=0.008, relache=0.08, brillance=3800), m, i * 0.25, humain=0.002)
        # Nappe de cordes tenues à partir de la mesure 5.
        if m >= 5:
            for note in acc.voix:
                p.joue("cordes", cordes(mtof(note - 12), 4 * b, 0.55, attaque=0.5, relache=0.8, brillance=2000), m, 0.0, humain=0)
        # Toms et mains.
        p.joue("toms", tom(62, p.vel(0.9)), m, 0.0)
        p.joue("toms", tom(70, p.vel(0.6)), m, 2.5)
        if m >= 5:
            for pos in (1.0, 3.0):
                p.joue("mains", claquement(p.vel(0.6), graine=m * 3 + int(pos)), m, pos, pan=0.1)
                p.joue("mains", caisse_claire(p.vel(0.35), graine=m * 7), m, pos)
        if m % 4 == 0:
            for i, pos in enumerate((3.0, 3.25, 3.5, 3.75)):
                p.joue("toms", tom(90 - 8 * i, 0.55 + 0.1 * i, graine=40 + i), m, pos)
        if m >= 5:
            for i in range(16):
                p.joue("shaker", charleston(0.22 if i % 2 else 0.12, graine=m * 29 + i), m, i * 0.25, pan=-0.35, humain=0.002)
        # Tic-tac de l'horloge.
        for i in range(8):
            p.joue("tic", rimshot(0.35 if i % 2 == 0 else 0.22, graine=m * 13 + i), m, i * 0.5, pan=0.45, humain=0.001)
        # Le tampon : coup de timbale et claquement toutes les quatre mesures.
        if m in (1, 5, 9, 13):
            p.joue("tampon", timbale(mtof(acc.basse + 12), 0.9), m, 0.0)
            p.joue("tampon", grosse_caisse(0.9, douce=False, graine=m), m, 0.0)
        # Petit motif de piano sur l'introduction.
        if m <= 4:
            arp = sorted(acc.voix, reverse=True)
            for i, note in enumerate(arp + [arp[0] - 12]):
                p.joue("motif", celesta(mtof(note + 12), 0.5 * b, p.vel(0.5)), m, 2.0 + i * 0.5, pan=-0.3)

    for m, pos, d, note in RECAP_THEME:
        p.joue("cuivre", cuivre(mtof(note - 12), d * b * 0.95, p.vel(0.8)), m, pos, pan=-0.1)
        p.joue("cuivre", cuivre(mtof(note - 24), d * b * 0.95, p.vel(0.6)), m, pos, pan=0.15)

    mix = mixe(
        p,
        {
            "basse": (0.34, 0.02, 0.0),
            "ostinato": (0.37, 0.2, 0.0),
            "cordes": (0.22, 0.4, 0.0),
            "toms": (0.61, 0.2, 0.0),
            "mains": (0.71, 0.2, 0.0),
            "tic": (0.34, 0.1, 0.0),
            "shaker": (0.5, 0.1, 0.0),
            "tampon": (0.6, 0.35, 0.0),
            "motif": (0.35, 0.4, 0.2),
            "cuivre": (0.35, 0.35, 0.0),
        },
        {"duree": 2.4, "sombre": 0.5, "echo": p.sec(0.75), "retour": 0.25},
    )
    return maitrise(saturation(mix, 1.1), rms_cible_db=-19.0), p.boucle


MORCEAUX = {
    "filature": ("Filature", filature),
    "veillee": ("Veillée", veillee),
    "salle-de-jeux": ("Salle de jeux", salle_de_jeux),
    "declassifie": ("Déclassifié", recap),
}
