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
    trompette_sourdine,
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
    basse_douce,
    basse_mediator,
    boite_a_musique,
    cymbale,
    flute,
    orgue,
    piano_feutre,
    pleurage,
    shaker,
    braam,
    caisse_80,
    choeur,
    coeur,
    enclume,
    impact,
    montee,
    pompe,
    supersaw,
    synth_pince,
)

from nuances import _phrase as nuances_phrase
from nuances import nuance, retombee, rubato, vivifie
from phrase import rend as rend_lie
from synthe import SR, recette

QUEUE = 3.5


@dataclass
class Accord:
    basse: int
    voix: list[int]
    permises: set[int] = field(default_factory=set)


class Partition:
    def __init__(self, bpm: float, tpm: int, mesures: int, swing: float = 0.5, graine: int = 1, queue: float = QUEUE):
        self.bpm, self.tpm, self.mesures, self.swing = bpm, tpm, mesures, swing
        self.boucle = mesures * tpm * 60 / bpm
        self.table = Table(self.boucle + queue)
        self.rng = np.random.default_rng(graine)
        # Notes liées en attente (phrase.py), rendues à la première lecture des pistes.
        self.attente: list[dict] = []
        self.table.avant_lecture = lambda: rend_lie(self)
        self.rubato = rubato()
        self.phrase_s = nuances_phrase(self) * tpm * 60 / bpm

    def sec(self, temps_: float) -> float:
        return temps_ * 60 / self.bpm

    def t(self, mesure: int, pos: float) -> float:
        f = pos - math.floor(pos)
        if self.swing != 0.5 and abs(f - 0.5) < 1e-9:
            pos = math.floor(pos) + self.swing
        t = ((mesure - 1) * self.tpm + pos) * 60 / self.bpm
        if self.rubato:
            # Tempo 1 + r·cos : plus large aux bords de la phrase, plus allant au milieu.
            t += self.rubato * self.phrase_s / (2 * math.pi) * math.sin(2 * math.pi * t / self.phrase_s)
        return t

    def joue(self, piste: str, son: np.ndarray, mesure: int, pos: float, pan: float = 0.0, gain: float = 1.0, humain: float = 0.004) -> None:
        t = self.t(mesure, pos) + (self.rng.normal(0, humain) if humain else 0)
        db = nuance(self, mesure, pos, son.shape[-1] / SR)
        # Une note un peu en avance sur le tout premier temps part un peu après (et non pile à 0).
        r = recette(son)
        if r is not None:
            self.attente.append({"piste": piste, "r": r, "t": abs(t), "pan": pan, "gain": gain, "db": db})
            return
        self.table.pose(piste, vivifie(son, db), abs(t), pan, gain)

    def vel(self, v: float, ecart: float = 0.06) -> float:
        return float(np.clip(v + self.rng.normal(0, ecart), 0.05, 1.0))


def verifie(nom: str, melodie: list[tuple], accords: list[Accord], tpm: int) -> int:
    """Enrichit l'harmonie (harmonie.prepare, Lot 118), puis signale les notes
    longues ou sur un temps fort qui sortent de l'accord."""
    from harmonie import prepare

    prepare(nom, accords, melodie, tpm)
    fautes = 0
    forts = {0.0, 2.0} if tpm == 4 else {0.0, 3.0} if tpm == 6 else {0.0}
    longue = 1.99 if tpm == 6 else 0.99
    for m, pos, d, note, *_ in melodie:
        a = accords[m - 1]
        if (pos in forts or d >= longue) and note % 12 not in a.permises:
            print(f"  [{nom}] mesure {m}, temps {pos} : {note} hors accord")
            fautes += 1
    return fautes


def pc(*notes: int) -> set[int]:
    return {n % 12 for n in notes}


def mixe(p: Partition, reglages: dict[str, tuple[float, float, float]], rev: dict) -> np.ndarray:
    """reglages : piste -> (gain, envoi réverb, envoi écho). Ajoute d'abord le
    contre-chant (harmonie.ornements), puis donne au morceau son identité
    (identite : basse, pièce, teinte, grain, largeur)."""
    from harmonie import CONTEXTE, ornements
    from identite import finit_mix, prepare_mix

    reglages = ornements(p, reglages)
    contexte = dict(CONTEXTE)
    reglages, rev = prepare_mix(p, reglages, rev, contexte)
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
    sec = retombee(sec, p)
    sec = finit_mix(sec, p, contexte)
    CONTEXTE.clear()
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


# ===========================================================================
# 5. Planque — lo-fi au calme (mi bémol majeur, 78 bpm)
# ===========================================================================

ABMAJ9 = Accord(32, [60, 63, 67, 70], pc(8, 0, 3, 7, 10, 5))
GM11 = Accord(31, [58, 60, 62, 65], pc(7, 10, 2, 5, 0))
FM9 = Accord(29, [56, 60, 63, 67], pc(5, 8, 0, 3, 7, 10))
BB9SUS = Accord(34, [56, 60, 63, 65], pc(10, 3, 5, 8, 0, 7))

PLANQUE_ACCORDS = [ABMAJ9, GM11, FM9, BB9SUS] * 4

PLANQUE_THEME = [
    (9, 0, 1.5, 75), (9, 1.5, 0.5, 77), (9, 2, 2, 79),
    (10, 0, 1, 77), (10, 1, 1, 74), (10, 2, 2, 70),
    (11, 0, 1.5, 72), (11, 1.5, 0.5, 75), (11, 2, 1.5, 79), (11, 3.5, 0.5, 77),
    (12, 0, 3, 75), (12, 3, 1, 72),
    (13, 0, 1, 79), (13, 1, 1, 82), (13, 2, 2, 84),
    (14, 0, 1.5, 82), (14, 1.5, 0.5, 79), (14, 2, 2, 77),
    (15, 0, 1, 75), (15, 1, 1, 77), (15, 2, 1, 79), (15, 3, 1, 80),
    (16, 0, 2, 79), (16, 2, 2, 77),
]


def planque() -> tuple[np.ndarray, float]:
    p = Partition(78, 4, 16, swing=0.58, graine=55)
    A = PLANQUE_ACCORDS
    verifie("planque", PLANQUE_THEME, A, 4)
    b = p.sec(1)
    for m in range(1, 17):
        acc = A[m - 1]
        # Piano électrique : un accord posé, un rappel en contretemps.
        for pos, d, v in [(0.0, 2.3, 0.55), (2.5, 1.3, 0.42)] if m % 2 else [(0.0, 1.4, 0.5), (1.5, 2.2, 0.5)]:
            vel = p.vel(v, 0.04)
            for i, note in enumerate(acc.voix):
                p.joue("piano", piano_electrique(mtof(note), d * b, vel), m, pos + 0.012 * i, pan=-0.2 + 0.1 * i, humain=0.008)
        # Basse ronde.
        r = acc.basse + 12 if acc.basse < 31 else acc.basse
        for pos, d, note in [(0.0, 1.4, r), (2.5, 0.4, r), (3.0, 0.9, r + 7 if m % 2 else r + 12)]:
            p.joue("basse", basse_douce(mtof(note), d * b, p.vel(0.75, 0.04)), m, pos)
        # Batterie poussiéreuse.
        p.joue("gc", grosse_caisse(p.vel(0.85), graine=m), m, 0.0)
        p.joue("gc", grosse_caisse(p.vel(0.6), graine=m + 1), m, 2.5)
        if m % 2 == 0:
            p.joue("gc", grosse_caisse(p.vel(0.45), graine=m + 2), m, 1.75, humain=0.01)
        for pos in (1.0, 3.0):
            p.joue("cc", caisse_claire(p.vel(0.6), graine=m * 3 + int(pos)), m, pos + 0.02, humain=0.008)
            p.joue("cc", rimshot(p.vel(0.25), graine=m), m, pos + 0.02, humain=0.008)
        for i in range(8):
            p.joue("hh", charleston(p.vel(0.32 if i % 2 == 0 else 0.2), graine=m * 19 + i), m, i * 0.5, pan=0.3, humain=0.01)
    for m, pos, d, note in PLANQUE_THEME:
        p.joue("sourdine", trompette_sourdine(mtof(note), d * b * 0.95, p.vel(0.6)), m, pos, pan=0.15, humain=0.01)

    p.table.pistes["piano"] = trem_stereo(chorus(p.table.pistes["piano"], melange=0.4), vitesse=2.8, profondeur=0.3)
    mix = mixe(
        p,
        {
            "piano": (0.42, 0.2, 0.0),
            "basse": (0.42, 0.0, 0.0),
            "gc": (0.8, 0.02, 0.0),
            "cc": (0.82, 0.15, 0.0),
            "hh": (0.45, 0.05, 0.0),
            "sourdine": (0.38, 0.35, 0.15),
        },
        {"duree": 1.8, "sombre": 0.6, "echo": p.sec(0.75), "retour": 0.3},
    )
    mix = pleurage(passe_bas(mix, 7000, 2), ms=1.8)
    mix += craquements(mix.shape[1], densite=9, graine=8) * 0.03
    return maitrise(saturation(mix, 1.4), rms_cible_db=-19.5), p.boucle


# ===========================================================================
# 6. Poursuite — action d'espionnage (mi mineur, 148 bpm)
# ===========================================================================

EMIN = Accord(28, [55, 59, 64], pc(4, 7, 11, 2, 6, 9))
CMAJ = Accord(36, [55, 60, 64], pc(0, 4, 7, 2, 9, 11))
B7 = Accord(35, [57, 59, 63, 66], pc(11, 3, 6, 9, 0, 1))
AMI = Accord(33, [57, 60, 64], pc(9, 0, 4, 7, 2, 11))
DMAJ = Accord(38, [57, 62, 66], pc(2, 6, 9, 0, 4))
BMI = Accord(35, [59, 62, 66], pc(11, 2, 6, 9, 4))

POURSUITE_ACCORDS = [EMIN, EMIN, CMAJ, B7, EMIN, EMIN, AMI, B7, CMAJ, DMAJ, BMI, EMIN, CMAJ, AMI, B7, B7]

POURSUITE_THEME = [
    (9, 0, 1.5, 67), (9, 1.5, 0.5, 69), (9, 2, 2, 72),
    (10, 0, 1.5, 74), (10, 1.5, 0.5, 72), (10, 2, 2, 69),
    (11, 0, 1.5, 71), (11, 1.5, 0.5, 74), (11, 2, 2, 78),
    (12, 0, 3, 76), (12, 3, 1, 74),
    (13, 0, 1.5, 72), (13, 1.5, 0.5, 71), (13, 2, 2, 67),
    (14, 0, 1.5, 69), (14, 1.5, 0.5, 72), (14, 2, 2, 76),
    (15, 0, 2, 75), (15, 2, 2, 78),
    (16, 0, 2, 71), (16, 2, 1, 69), (16, 3, 1, 66),
]

# Riff de guitare sur deux mesures de mi mineur (note, temps, durée).
RIFF = [(40, 0, 0.5), (40, 0.5, 0.5), (43, 1, 0.5), (40, 1.5, 0.5), (45, 2, 0.5), (40, 2.5, 0.5), (46, 3, 0.5), (45, 3.5, 0.5)]


def poursuite() -> tuple[np.ndarray, float]:
    p = Partition(148, 4, 16, graine=66)
    A = POURSUITE_ACCORDS
    verifie("poursuite", POURSUITE_THEME, A, 4)
    b = p.sec(1)
    for m in range(1, 17):
        acc = A[m - 1]
        decal = (acc.basse - 28) % 12
        # Guitare : le riff, transposé sur la fondamentale.
        for note, pos, d in RIFF:
            n = note + decal if decal <= 5 else note + decal - 12
            p.joue("guitare", pincee(mtof(n + 12), d * b * 0.9, p.vel(0.75), brillance=1.2, amorti=4.0, position=0.1), m, pos, pan=-0.35, humain=0.003)
        # Basse au médiator en croches.
        r = acc.basse if acc.basse >= 28 else acc.basse + 12
        for i in range(8):
            p.joue("basse", basse_mediator(mtof(r + (12 if i in (3, 7) else 0)), 0.45 * b, p.vel(0.8 if i % 2 == 0 else 0.65)), m, i * 0.5, humain=0.002)
        # Orgue sur les temps faibles.
        for pos in (1.0, 3.0):
            for note in acc.voix:
                p.joue("orgue", orgue(mtof(note + 12), 0.35 * b, 0.55), m, pos, pan=0.35, humain=0.002)
        # Batterie.
        for pos in (0.0, 1.5, 2.0):
            p.joue("gc", grosse_caisse(p.vel(0.85), douce=False, graine=m), m, pos)
        for pos in (1.0, 3.0):
            p.joue("cc", caisse_claire(p.vel(0.8), graine=m * 5 + int(pos)), m, pos)
        for i in range(8):
            p.joue("hh", charleston(p.vel(0.4 if i % 2 == 0 else 0.25), graine=m * 7 + i), m, i * 0.5, pan=0.25)
        if m in (1, 9):
            p.joue("cymbale", cymbale(0.7, graine=m), m, 0.0, pan=-0.2)
        if m % 4 == 0:
            for i, pos in enumerate((3.0, 3.25, 3.5, 3.75)):
                p.joue("cc", caisse_claire(0.5 + 0.1 * i, graine=200 + m + i), m, pos)
        # Cuivres : coups d'accent.
        if m in (4, 8):
            for note in acc.voix:
                p.joue("cuivre", cuivre(mtof(note), 0.4 * b, 0.9), m, 3.5)
    for m, pos, d, note in POURSUITE_THEME:
        p.joue("theme", cuivre(mtof(note), d * b * 0.92, p.vel(0.8)), m, pos, pan=0.1)
        p.joue("theme", cuivre(mtof(note - 12), d * b * 0.92, p.vel(0.55)), m, pos, pan=-0.1)

    mix = mixe(
        p,
        {
            "guitare": (1.1, 0.2, 0.12),
            "basse": (0.94, 0.0, 0.0),
            "orgue": (0.13, 0.2, 0.0),
            "gc": (0.42, 0.02, 0.0),
            "cc": (0.5, 0.18, 0.0),
            "hh": (0.4, 0.05, 0.0),
            "cymbale": (0.4, 0.2, 0.0),
            "cuivre": (0.3, 0.25, 0.0),
            "theme": (0.34, 0.25, 0.0),
        },
        {"duree": 1.6, "sombre": 0.45, "echo": p.sec(0.75), "retour": 0.3},
    )
    return maitrise(saturation(mix, 1.3), rms_cible_db=-19.0), p.boucle


# ===========================================================================
# 7. Bossa du quai — bossa nova (mi mineur / sol majeur, 136 bpm)
# ===========================================================================

AM9B = Accord(33, [55, 60, 64, 71], pc(9, 0, 4, 7, 11, 2))
D9 = Accord(38, [54, 60, 64], pc(2, 6, 9, 0, 4, 11))
GMAJ9 = Accord(31, [59, 62, 66, 69], pc(7, 11, 2, 6, 9, 4))
CMAJ9 = Accord(36, [55, 59, 62, 64], pc(0, 4, 7, 11, 2, 6, 9))
FSM7B5 = Accord(42, [57, 60, 64], pc(6, 9, 0, 4, 11))
B7B9 = Accord(35, [57, 60, 63], pc(11, 3, 6, 9, 0, 7))
EM9 = Accord(40, [55, 62, 66], pc(4, 7, 11, 2, 6, 9))
B7ALT = Accord(35, [57, 63, 67], pc(11, 3, 9, 0, 7, 2))

BOSSA_ACCORDS = [AM9B, D9, GMAJ9, CMAJ9, FSM7B5, B7B9, EM9, EM9, AM9B, D9, GMAJ9, CMAJ9, FSM7B5, B7B9, EM9, B7ALT]

BOSSA_THEME = [
    (1, 0, 1, 76), (1, 1, 1, 72), (1, 2, 1.5, 71), (1, 3.5, 0.5, 69),
    (2, 0, 2, 72), (2, 2, 1, 74), (2, 3, 1, 76),
    (3, 0, 3, 78), (3, 3, 1, 76),
    (4, 0, 2, 74), (4, 2, 2, 71),
    (5, 0, 1, 72), (5, 1, 1, 69), (5, 2, 2, 76),
    (6, 0, 1.5, 75), (6, 1.5, 0.5, 72), (6, 2, 2, 71),
    (7, 0, 4, 78),
    (8, 0, 1, 79), (8, 1, 1, 78), (8, 2, 2, 74),
    (9, 0, 1, 72), (9, 1, 1, 76), (9, 2, 1.5, 79), (9, 3.5, 0.5, 76),
    (10, 0, 2, 78), (10, 2, 2, 76),
    (11, 0, 1.5, 74), (11, 1.5, 0.5, 78), (11, 2, 2, 81),
    (12, 0, 3, 79), (12, 3, 1, 76),
    (13, 0, 2, 76), (13, 2, 2, 72),
    (14, 0, 1, 71), (14, 1, 1, 75), (14, 2, 2, 78),
    (15, 0, 3, 79), (15, 3, 1, 78),
    (16, 0, 2, 75), (16, 2, 2, 71),
]


def bossa() -> tuple[np.ndarray, float]:
    p = Partition(136, 4, 16, graine=77)
    A = BOSSA_ACCORDS
    verifie("bossa", BOSSA_THEME, A, 4)
    b = p.sec(1)
    accords_guitare = [[0.0, 1.0, 2.5, 3.5], [0.5, 1.5, 2.5]]
    clave = [[0.0, 1.5, 3.0], [1.0, 2.5]]
    for m in range(1, 17):
        acc = A[m - 1]
        r = acc.basse
        quinte = r + 7 if r + 7 <= 45 else r - 5
        # Guitare nylon : pouce sur la basse, accords syncopés.
        for pos, note in ((0.0, r + 12), (2.0, quinte + 12)):
            p.joue("guitare", pincee(mtof(note), 1.4 * b, p.vel(0.6), brillance=0.6, amorti=1.6, position=0.2), m, pos, pan=-0.2)
        for pos in accords_guitare[(m - 1) % 2]:
            for i, note in enumerate(acc.voix):
                p.joue("guitare", pincee(mtof(note), 0.45 * b, p.vel(0.42), brillance=0.7, amorti=3.0, position=0.18), m, pos + 0.008 * i, pan=-0.25 + 0.05 * i)
        # Contrebasse : noire pointée, croche.
        for pos, d, note in [(0.0, 1.4, r), (1.5, 0.45, r), (2.0, 1.4, quinte), (3.5, 0.45, r)]:
            p.joue("basse", contrebasse(mtof(note), d * b, p.vel(0.7)), m, pos)
        # Percussions légères.
        for i in range(16):
            p.joue("shaker", shaker(0.32 if i % 4 == 0 else 0.2, graine=m * 23 + i), m, i * 0.25, pan=0.4, humain=0.003)
        for pos in clave[(m - 1) % 2]:
            p.joue("clave", rimshot(p.vel(0.45), graine=m + int(pos * 2)), m, pos, pan=0.2)
        for pos in (0.0, 2.0):
            p.joue("gc", grosse_caisse(p.vel(0.5), graine=m), m, pos)
        p.joue("gc", grosse_caisse(p.vel(0.35), graine=m + 3), m, 1.5)
    for m, pos, d, note in BOSSA_THEME:
        p.joue("flute", flute(mtof(note), d * b * 0.96, p.vel(0.65)), m, pos, pan=0.15)
    mix = mixe(
        p,
        {
            "guitare": (0.75, 0.2, 0.0),
            "basse": (0.75, 0.03, 0.0),
            "shaker": (0.67, 0.08, 0.0),
            "clave": (0.55, 0.15, 0.0),
            "gc": (0.45, 0.02, 0.0),
            "flute": (0.35, 0.32, 0.1),
        },
        {"duree": 1.9, "sombre": 0.5, "echo": p.sec(0.75), "retour": 0.25},
    )
    return maitrise(mix, rms_cible_db=-20.0), p.boucle


# ===========================================================================
# 8. Brume — calme, sans percussion (ré majeur lydien, 64 bpm)
# ===========================================================================

DMAJ9 = Accord(38, [54, 57, 61, 64], pc(2, 6, 9, 1, 4))
BM11 = Accord(35, [57, 62, 64, 66], pc(11, 2, 6, 9, 4, 1))
GMAJ7S11 = Accord(31, [54, 57, 59, 61], pc(7, 11, 2, 6, 9, 1, 4))
EM9B = Accord(40, [55, 59, 62, 66], pc(4, 7, 11, 2, 6, 9))
A13SUS = Accord(33, [55, 59, 62, 66], pc(9, 2, 4, 7, 11, 6))

BRUME_ACCORDS = [DMAJ9, DMAJ9, BM11, BM11, GMAJ7S11, GMAJ7S11, EM9B, A13SUS, DMAJ9, BM11, GMAJ7S11, A13SUS]

BRUME_THEME = [
    (1, 2, 2, 76), (2, 0, 3, 73), (3, 0, 4, 74), (4, 2, 2, 69),
    (5, 0, 3, 71), (6, 0, 2, 73), (6, 2, 2, 74), (7, 0, 4, 71),
    (8, 0, 2, 69), (8, 2, 2, 71), (9, 0, 4, 73), (10, 0, 2, 74), (10, 2, 2, 76),
    (11, 0, 4, 78), (12, 0, 4, 76),
]


def brume() -> tuple[np.ndarray, float]:
    p = Partition(64, 4, 12, graine=88, queue=6.0)
    A = BRUME_ACCORDS
    verifie("brume", BRUME_THEME, A, 4)
    b = p.sec(1)
    rng = np.random.default_rng(5)
    for m in range(1, 13):
        acc = A[m - 1]
        # Nappe très lente, une octave sous les voix.
        for note in acc.voix:
            p.joue("nappe", nappe(mtof(note), 4 * b, 0.55, ouverture=1100, voix=3, ecart=7, attaque=2.0, relache=3.0, graine=m), m, 0.0, humain=0)
        p.joue("basse", nappe(mtof(acc.basse + 12), 4 * b, 0.6, ouverture=500, voix=2, ecart=4, attaque=1.5, relache=2.5, graine=m + 40), m, 0.0, humain=0)
        # Piano feutré : quelques notes de l'accord, jamais les mêmes places.
        places = sorted(rng.choice([0.0, 0.5, 1.0, 1.5, 2.5, 3.0, 3.5], size=3, replace=False))
        for pos in places:
            note = int(rng.choice(acc.voix)) + 12
            p.joue("piano", piano_feutre(mtof(note), 2.5 * b, p.vel(0.4, 0.08)), m, float(pos), pan=float(rng.uniform(-0.4, 0.4)), humain=0.01)
    for m, pos, d, note in BRUME_THEME:
        p.joue("melodie", piano_feutre(mtof(note), d * b, p.vel(0.55, 0.04)), m, pos, pan=0.05)
        p.joue("verre", celesta(mtof(note + 12), d * b, 0.25), m, pos + 0.03, pan=0.3)
    mix = mixe(
        p,
        {"nappe": (0.18, 0.6, 0.0), "basse": (0.22, 0.3, 0.0), "piano": (0.5, 0.55, 0.25), "melodie": (0.7, 0.5, 0.2), "verre": (0.12, 0.8, 0.3)},
        {"duree": 4.5, "sombre": 0.55, "predelai": 0.04, "echo": p.sec(1.5), "retour": 0.35},
    )
    return maitrise(mix, rms_cible_db=-21.0), p.boucle


# ===========================================================================
# 9. Boîte à neige — berceuse de Noël (sol majeur, 6/8)
# ===========================================================================

G_M = Accord(43, [55, 59, 62], pc(7, 11, 2, 9, 4))
E_M = Accord(40, [55, 59, 64], pc(4, 7, 11, 2, 6))
C_M = Accord(36, [55, 60, 64], pc(0, 4, 7, 2, 9, 11))
D_M = Accord(38, [54, 57, 62], pc(2, 6, 9, 4, 11))
A_M = Accord(45, [57, 60, 64], pc(9, 0, 4, 7, 2, 11))
D_7 = Accord(38, [54, 57, 60], pc(2, 6, 9, 0, 4))
G_7 = Accord(43, [53, 59, 62], pc(7, 11, 2, 5, 9))
C_MIN = Accord(36, [55, 60, 63], pc(0, 3, 7, 2, 10))
G_D = Accord(38, [55, 59, 62], pc(7, 11, 2, 9, 4))

NEIGE_ACCORDS = [G_M, E_M, C_M, D_M, G_M, E_M, A_M, D_7, G_M, G_7, C_M, C_MIN, G_D, D_7, G_M, D_7]

# Temps en croches (six par mesure).
NEIGE_THEME = [
    (1, 0, 2, 74), (1, 2, 1, 71), (1, 3, 2, 79), (1, 5, 1, 78),
    (2, 0, 3, 76), (2, 3, 2, 71), (2, 5, 1, 67),
    (3, 0, 2, 72), (3, 2, 1, 76), (3, 3, 3, 79),
    (4, 0, 2, 78), (4, 2, 1, 76), (4, 3, 3, 74),
    (5, 0, 2, 74), (5, 2, 1, 79), (5, 3, 2, 83), (5, 5, 1, 81),
    (6, 0, 3, 79), (6, 3, 2, 76), (6, 5, 1, 71),
    (7, 0, 2, 72), (7, 2, 1, 76), (7, 3, 2, 81), (7, 5, 1, 79),
    (8, 0, 3, 78), (8, 3, 3, 72),
    (9, 0, 2, 71), (9, 2, 1, 74), (9, 3, 3, 79),
    (10, 0, 2, 77), (10, 2, 1, 74), (10, 3, 3, 71),
    (11, 0, 2, 76), (11, 2, 1, 79), (11, 3, 3, 84),
    (12, 0, 3, 75), (12, 3, 3, 79),
    (13, 0, 2, 74), (13, 2, 1, 71), (13, 3, 3, 79),
    (14, 0, 2, 78), (14, 2, 1, 81), (14, 3, 3, 72),
    (15, 0, 3, 71), (15, 3, 3, 74),
    (16, 0, 3, 78), (16, 3, 3, 74),
]


def boite_a_neige() -> tuple[np.ndarray, float]:
    p = Partition(180, 6, 16, graine=99, queue=4.0)
    A = NEIGE_ACCORDS
    verifie("neige", NEIGE_THEME, A, 6)
    b = p.sec(1)
    for m in range(1, 17):
        acc = A[m - 1]
        # Le bas de la boîte : basse puis accord égrené.
        p.joue("boite", boite_a_musique(mtof(acc.basse + 12), vel=p.vel(0.6)), m, 0.0, pan=-0.15)
        for i, note in enumerate([acc.voix[0], acc.voix[1], acc.voix[2], acc.voix[1]]):
            p.joue("boite", boite_a_musique(mtof(note), vel=p.vel(0.42)), m, 2.0 + i, pan=-0.1 + 0.08 * i)
        # Cordes douces.
        for note in acc.voix:
            p.joue("cordes", cordes(mtof(note), 6 * b * 0.98, 0.45, attaque=0.6, relache=0.9, brillance=1800), m, 0.0, humain=0)
        if m > 8:
            p.joue("grelots", grelots(p.vel(0.35), graine=m), m, 0.0, pan=0.35)
        if m in (1, 9):
            p.joue("triangle", triangle(0.35), m, 0.0, pan=0.5)
    for m, pos, d, note in NEIGE_THEME:
        p.joue("melodie", boite_a_musique(mtof(note), d * b, p.vel(0.7)), m, pos, pan=0.1)
        if m > 8:
            p.joue("flute", flute(mtof(note), d * b * 0.95, p.vel(0.45)), m, pos, pan=-0.2)
    mix = mixe(
        p,
        {"boite": (0.5, 0.4, 0.0), "cordes": (0.2, 0.5, 0.0), "grelots": (1.1, 0.3, 0.0), "triangle": (0.25, 0.4, 0.0), "melodie": (0.62, 0.4, 0.18), "flute": (0.28, 0.4, 0.0)},
        {"duree": 3.0, "sombre": 0.4, "predelai": 0.03, "echo": p.sec(3), "retour": 0.25},
    )
    return maitrise(mix, rms_cible_db=-20.5), p.boucle


# ===========================================================================
# Musiques de tension (Lot 115), façon bandes originales.
# ===========================================================================


def _au_temps(p: Partition, mesure: int, pos: float) -> float:
    return p.t(mesure, pos)


# 10. Infiltration — ré mineur, 96 bpm, discret et inquiet.
DM_T = Accord(38, [57, 62, 65], pc(2, 5, 9, 4, 0, 7))
BB_T = Accord(34, [58, 62, 65], pc(10, 2, 5, 0, 9, 7))
GM_T = Accord(31, [58, 62, 67], pc(7, 10, 2, 5, 9, 0))
ASUS_T = Accord(33, [57, 61, 64], pc(9, 1, 4, 7, 10, 2))
EB_T = Accord(39, [58, 63, 67], pc(3, 7, 10, 2, 5))
A7_T = Accord(33, [55, 61, 64], pc(9, 1, 4, 7, 10))

INFILTRATION_ACCORDS = [DM_T, DM_T, BB_T, BB_T, GM_T, GM_T, ASUS_T, ASUS_T, DM_T, BB_T, GM_T, ASUS_T, DM_T, BB_T, EB_T, A7_T]
INFILTRATION_THEME = [
    (9, 0, 2, 62), (9, 2, 1.5, 65), (9, 3.5, 0.5, 64),
    (10, 0, 3, 62), (10, 3, 1, 58),
    (11, 0, 2, 67), (11, 2, 1.5, 70), (11, 3.5, 0.5, 69),
    (12, 0, 4, 69),
    (13, 0, 1.5, 74), (13, 1.5, 0.5, 72), (13, 2, 2, 69),
    (14, 0, 1.5, 70), (14, 1.5, 0.5, 69), (14, 2, 2, 65),
    (15, 0, 2, 67), (15, 2, 2, 63),
    (16, 0, 2, 61), (16, 2, 2, 64),
]


def infiltration() -> tuple[np.ndarray, float]:
    p = Partition(96, 4, 16, graine=101)
    A = INFILTRATION_ACCORDS
    verifie("infiltration", INFILTRATION_THEME, A, 4)
    b = p.sec(1)
    accents = [1.0, 0.45, 0.6, 0.45] * 4
    for m in range(1, 17):
        acc = A[m - 1]
        for i in range(16):
            p.joue("pulsation", synth_pince(mtof(acc.basse + 12), 0.22 * b, 0.55 * accents[i], brillance=0.55, tenue=0.05), m, i * 0.25, humain=0)
        if m >= 5:
            for i in range(4):
                for note in acc.voix:
                    p.joue("cordes", cordes(mtof(note - 12), 0.3 * b, 0.6, attaque=0.01, relache=0.12, brillance=3000), m, 0.5 + i, humain=0.002)
        p.joue("gc", grosse_caisse(p.vel(0.8), douce=False, graine=m), m, 0.0)
        p.joue("gc", grosse_caisse(p.vel(0.55), douce=False, graine=m + 1), m, 1.5)
        p.joue("cc", caisse_claire(p.vel(0.55), graine=m), m, 2.0)
        p.joue("cc", claquement(p.vel(0.5), graine=m + 2), m, 2.0, pan=0.15)
        for i in range(16):
            p.joue("hh", charleston(0.18 if i % 4 == 2 else 0.08, graine=m * 31 + i), m, i * 0.25, pan=0.35, humain=0.002)
        # Motif de piano, aigu et clairsemé.
        haut = sorted(acc.voix)[-1] + 12
        for pos, note in [(0.0, haut), (0.75, haut - 5), (1.5, haut + 3 if m % 4 else haut + 1), (3.0, haut - 2)]:
            p.joue("piano", piano_feutre(mtof(note), 0.8 * b, p.vel(0.45)), m, pos, pan=-0.3)
        if m >= 9:
            for note in acc.voix:
                p.joue("choeur", choeur(mtof(note), 4 * b, 0.5, voyelle="ou", attaque=1.0, relache=1.2, graine=m), m, 0.0, humain=0)
    p.table.pose("montee", montee(p.sec(4), 0.6), p.t(8, 0))
    p.table.pose("montee", montee(p.sec(4), 0.45, graine=33), p.t(16, 0))
    p.table.pose("impact", impact(0.8), p.t(1, 0))
    p.table.pose("impact", impact(0.9, graine=40), p.t(9, 0))
    p.table.pose("braam", braam(mtof(38 - 12 + 12), 2.5, 0.8), p.t(9, 0))
    for m, pos, d, note in INFILTRATION_THEME:
        p.joue("theme", cuivre(mtof(note), d * b * 0.95, p.vel(0.7)), m, pos, pan=0.1)
        p.joue("theme", cuivre(mtof(note - 12), d * b * 0.95, p.vel(0.5)), m, pos, pan=-0.1)
    mix = mixe(
        p,
        {
            "pulsation": (0.7, 0.05, 0.0), "cordes": (0.32, 0.25, 0.0), "gc": (0.6, 0.05, 0.0), "cc": (0.9, 0.3, 0.0), "hh": (0.5, 0.05, 0.0),
            "piano": (0.35, 0.5, 0.3), "choeur": (0.35, 0.5, 0.0), "montee": (0.48, 0.3, 0.0), "impact": (0.5, 0.25, 0.0), "braam": (0.67, 0.3, 0.0), "theme": (0.33, 0.35, 0.0),
        },
        {"duree": 2.6, "sombre": 0.55, "echo": p.sec(0.75), "retour": 0.35},
    )
    return maitrise(saturation(mix, 1.2), rms_cible_db=-19.0), p.boucle


# 11. Néon — la mineur, 104 bpm, synthwave nocturne.
AM_N = Accord(33, [57, 60, 64], pc(9, 0, 4, 7, 2, 11))
F_N = Accord(29, [57, 60, 65], pc(5, 9, 0, 4, 7, 2))
C_N = Accord(36, [55, 60, 64], pc(0, 4, 7, 2, 9, 11))
E_N = Accord(28, [56, 59, 64], pc(4, 8, 11, 2, 6))

NEON_ACCORDS = [AM_N, F_N, C_N, E_N] * 4
NEON_THEME = [
    (9, 0, 1.5, 76), (9, 1.5, 0.5, 74), (9, 2, 1, 72), (9, 3, 1, 71),
    (10, 0, 2, 72), (10, 2, 1.5, 69), (10, 3.5, 0.5, 72),
    (11, 0, 1.5, 76), (11, 1.5, 0.5, 79), (11, 2, 2, 76),
    (12, 0, 2, 71), (12, 2, 1, 68), (12, 3, 1, 71),
    (13, 0, 1.5, 81), (13, 1.5, 0.5, 79), (13, 2, 2, 76),
    (14, 0, 1.5, 77), (14, 1.5, 0.5, 76), (14, 2, 2, 72),
    (15, 0, 1, 74), (15, 1, 1, 76), (15, 2, 2, 79),
    (16, 0, 2, 80), (16, 2, 2, 76),
]


def neon() -> tuple[np.ndarray, float]:
    p = Partition(104, 4, 16, graine=111)
    A = NEON_ACCORDS
    verifie("neon", NEON_THEME, A, 4)
    b = p.sec(1)
    for m in range(1, 17):
        acc = A[m - 1]
        r = acc.basse + 12
        for i in range(8):
            p.joue("basse", synth_pince(mtof(r + (12 if i % 2 else 0)), 0.45 * b, 0.8, brillance=0.8, tenue=0.3), m, i * 0.5, humain=0)
        arp = [acc.voix[0], acc.voix[1], acc.voix[2], acc.voix[0] + 12]
        for i in range(16):
            p.joue("arpege", synth_pince(mtof(arp[i % 4] + 12), 0.2 * b, 0.5, brillance=1.4, tenue=0.0), m, i * 0.25, pan=-0.4 if i % 2 else 0.4, humain=0)
        for note in acc.voix:
            p.joue("nappe", supersaw(mtof(note), 4 * b * 0.98, 0.5, ouverture=1700, attaque=0.25, relache=0.6), m, 0.0, humain=0)
        for pos in (0.0, 1.0, 2.0, 3.0):
            p.joue("gc", grosse_caisse(0.85, douce=False, graine=m), m, pos, humain=0)
        for pos in (1.0, 3.0):
            p.joue("cc", caisse_80(0.8, graine=m + int(pos)), m, pos, humain=0)
        for i in range(8):
            p.joue("hh", charleston(0.3 if i % 2 else 0.12, ouvert=bool(i % 2), graine=m * 13 + i), m, i * 0.5, pan=0.25, humain=0)
    p.table.pose("montee", montee(p.sec(4), 0.4), p.t(8, 0))
    for m, pos, d, note in NEON_THEME:
        p.joue("lead", supersaw(mtof(note), d * b * 0.95, 0.75, ouverture=5200, attaque=0.01, relache=0.25), m, pos, humain=0)
    p.table.pistes["nappe"] = pompe(p.table.pistes["nappe"], 104, 0.55)
    p.table.pistes["arpege"] = pompe(p.table.pistes["arpege"], 104, 0.4)
    mix = mixe(
        p,
        {
            "basse": (0.33, 0.0, 0.0), "arpege": (0.26, 0.25, 0.3), "nappe": (0.28, 0.4, 0.0), "gc": (0.38, 0.0, 0.0), "cc": (0.45, 0.3, 0.0),
            "hh": (0.3, 0.05, 0.0), "montee": (0.7, 0.3, 0.0), "lead": (0.66, 0.35, 0.25),
        },
        {"duree": 2.2, "sombre": 0.45, "echo": p.sec(0.75), "retour": 0.35},
    )
    return maitrise(saturation(mix, 1.25), rms_cible_db=-19.0), p.boucle


# 12. Dernier assaut — ré mineur, 144 bpm, bataille orchestrale.
C_A = Accord(36, [55, 60, 64], pc(0, 4, 7, 2, 9))
A_A = Accord(33, [57, 61, 64], pc(9, 1, 4, 7, 10, 2))
F_A2 = Accord(29, [57, 60, 65], pc(5, 9, 0, 4, 7, 2))

ASSAUT_ACCORDS = [DM_T, BB_T, C_A, DM_T, DM_T, BB_T, GM_T, A_A, BB_T, C_A, DM_T, F_A2, GM_T, BB_T, A_A, A_A]
ASSAUT_THEME = [
    (5, 0, 1.5, 62), (5, 1.5, 0.5, 65), (5, 2, 2, 69),
    (6, 0, 1.5, 70), (6, 1.5, 0.5, 69), (6, 2, 2, 65),
    (7, 0, 1.5, 67), (7, 1.5, 0.5, 70), (7, 2, 2, 74),
    (8, 0, 3, 73), (8, 3, 1, 69),
    (9, 0, 1.5, 74), (9, 1.5, 0.5, 72), (9, 2, 2, 70),
    (10, 0, 1.5, 72), (10, 1.5, 0.5, 76), (10, 2, 2, 79),
    (11, 0, 2, 77), (11, 2, 2, 74),
    (12, 0, 2, 72), (12, 2, 2, 77),
    (13, 0, 1.5, 79), (13, 1.5, 0.5, 77), (13, 2, 2, 74),
    (14, 0, 1.5, 77), (14, 1.5, 0.5, 74), (14, 2, 2, 70),
    (15, 0, 2, 73), (15, 2, 2, 76),
    (16, 0, 4, 69),
]


def dernier_assaut() -> tuple[np.ndarray, float]:
    p = Partition(144, 4, 16, graine=121)
    A = ASSAUT_ACCORDS
    verifie("assaut", ASSAUT_THEME, A, 4)
    b = p.sec(1)
    galop = [1.0, 0.55, 0.75, 1.0] * 4
    for m in range(1, 17):
        acc = A[m - 1]
        r = acc.basse + 12 if acc.basse < 36 else acc.basse
        for i in range(16):
            note = r + (12 if i % 8 == 6 else 0)
            p.joue("ostinato", cordes(mtof(note), 0.2 * b, 0.6 * galop[i], attaque=0.006, relache=0.07, brillance=3500), m, i * 0.25, humain=0.002)
        p.joue("sub", basse_douce(mtof(acc.basse), 3.8 * b, 0.7), m, 0.0, humain=0)
        for pos in (0.0, 2.0):
            p.joue("taiko", tom(55, p.vel(0.95), graine=m), m, pos)
        for pos in (1.5, 3.5):
            p.joue("taiko", tom(78, p.vel(0.7), graine=m + 9), m, pos)
        if m >= 5:
            for pos in (1.0, 3.0):
                p.joue("cc", caisse_claire(p.vel(0.6), graine=m * 3 + int(pos)), m, pos)
        if m in (8, 16):
            for i in range(8):
                p.joue("cc", caisse_claire(0.3 + 0.07 * i, graine=400 + m + i), m, 2.0 + i * 0.25)
        if m in (1, 5, 9, 13):
            p.joue("cymbale", cymbale(0.65, graine=m), m, 0.0, pan=0.2)
            p.joue("timbale", timbale(mtof(acc.basse + 12), 0.9), m, 0.0)
        if m >= 9:
            for note in acc.voix:
                p.joue("choeur", choeur(mtof(note), 4 * b, 0.55, voyelle="a", attaque=0.25, relache=0.6, graine=m), m, 0.0, humain=0)
    p.table.pose("braam", braam(mtof(26), 2.6, 0.9), p.t(1, 0))
    p.table.pose("braam", braam(mtof(22), 2.6, 0.9), p.t(9, 0))
    for m, pos, d, note in ASSAUT_THEME:
        p.joue("cuivres", cuivre(mtof(note), d * b * 0.95, p.vel(0.85)), m, pos, pan=0.1)
        p.joue("cuivres", cuivre(mtof(note - 12), d * b * 0.95, p.vel(0.65)), m, pos, pan=-0.15)
    mix = mixe(
        p,
        {
            "ostinato": (0.52, 0.25, 0.0), "sub": (0.2, 0.0, 0.0), "taiko": (0.4, 0.3, 0.0), "cc": (0.52, 0.3, 0.0), "cymbale": (0.35, 0.3, 0.0),
            "timbale": (0.45, 0.3, 0.0), "choeur": (0.35, 0.45, 0.0), "braam": (0.35, 0.35, 0.0), "cuivres": (0.35, 0.35, 0.0),
        },
        {"duree": 2.4, "sombre": 0.5},
    )
    return maitrise(saturation(mix, 1.2), rms_cible_db=-18.5), p.boucle


# 13. Compte à rebours — mi mineur, 126 bpm, casse et minuterie.
EM_C = Accord(28, [55, 59, 64], pc(4, 7, 11, 2, 6, 9))
C_C = Accord(36, [55, 60, 64], pc(0, 4, 7, 2, 11))
AM_C = Accord(33, [57, 60, 64], pc(9, 0, 4, 7, 2))
B_C = Accord(35, [54, 59, 63], pc(11, 3, 6, 9, 0))

REBOURS_ACCORDS = [EM_C, EM_C, C_C, C_C, AM_C, AM_C, B_C, B_C, EM_C, C_C, AM_C, B_C, EM_C, C_C, B_C, B_C]
REBOURS_THEME = [
    (9, 0, 1.5, 64), (9, 1.5, 0.5, 67), (9, 2, 2, 71),
    (10, 0, 1.5, 72), (10, 1.5, 0.5, 71), (10, 2, 2, 67),
    (11, 0, 1.5, 69), (11, 1.5, 0.5, 72), (11, 2, 2, 76),
    (12, 0, 2, 75), (12, 2, 2, 71),
    (13, 0, 1, 76), (13, 1, 1, 74), (13, 2, 2, 71),
    (14, 0, 1.5, 72), (14, 1.5, 0.5, 74), (14, 2, 2, 76),
    (15, 0, 2, 78), (15, 2, 2, 75),
    (16, 0, 4, 71),
]


def compte_a_rebours() -> tuple[np.ndarray, float]:
    p = Partition(126, 4, 16, graine=131)
    A = REBOURS_ACCORDS
    verifie("rebours", REBOURS_THEME, A, 4)
    b = p.sec(1)
    for m in range(1, 17):
        acc = A[m - 1]
        r = acc.basse + 12
        for i in range(16):
            p.joue("basse", synth_pince(mtof(r), 0.22 * b, 0.75 if i % 4 == 0 else 0.5, brillance=0.7, tenue=0.1), m, i * 0.25, humain=0)
        for pos in (0.0, 1.5, 3.0):
            for note in acc.voix:
                p.joue("coups", cordes(mtof(note), 0.4 * b, 0.8, attaque=0.005, relache=0.1, brillance=4200), m, pos, humain=0.002)
        for i in range(8):
            p.joue("horloge", rimshot(0.45 if i % 2 == 0 else 0.3, graine=m * 7 + i) if i % 2 == 0 else claquement(0.35, graine=m * 7 + i), m, i * 0.5, pan=0.4 if i % 2 else -0.4, humain=0.001)
        for pos in (0.0, 2.0, 2.75):
            p.joue("gc", grosse_caisse(p.vel(0.85), douce=False, graine=m), m, pos)
        for pos in (1.0, 3.0):
            p.joue("cc", caisse_claire(p.vel(0.55), graine=m + int(pos)), m, pos)
        for note in acc.voix:
            p.joue("nappe", nappe(mtof(note), 4 * b, 0.5, ouverture=1500, attaque=0.2, relache=0.5, graine=m), m, 0.0, humain=0)
    for depart in (8, 16):
        p.table.pose("montee", montee(p.sec(4), 0.55, graine=depart), p.t(depart, 0))
    for m in (1, 9):
        p.table.pose("impact", impact(0.85, graine=m), p.t(m, 0))
    for m, pos, d, note in REBOURS_THEME:
        p.joue("theme", cuivre(mtof(note - 12), d * b * 0.95, p.vel(0.8)), m, pos, pan=0.1)
        p.joue("theme", cuivre(mtof(note), d * b * 0.95, p.vel(0.55)), m, pos, pan=-0.1)
    p.table.pistes["nappe"] = pompe(p.table.pistes["nappe"], 126, 0.6)
    mix = mixe(
        p,
        {
            "basse": (0.45, 0.0, 0.0), "coups": (0.31, 0.3, 0.0), "horloge": (0.7, 0.1, 0.0), "gc": (0.4, 0.02, 0.0), "cc": (0.68, 0.25, 0.0),
            "nappe": (0.2, 0.3, 0.0), "montee": (0.3, 0.3, 0.0), "impact": (0.45, 0.25, 0.0), "theme": (0.4, 0.35, 0.0),
        },
        {"duree": 2.0, "sombre": 0.5, "echo": p.sec(0.5), "retour": 0.3},
    )
    return maitrise(saturation(mix, 1.25), rms_cible_db=-18.5), p.boucle


# 14. Chambre forte — do mineur, 70 bpm, lent et lourd.
CM_F = Accord(36, [55, 60, 63], pc(0, 3, 7, 2, 10, 5))
AB_F = Accord(32, [56, 60, 63], pc(8, 0, 3, 7, 10))
FM_F = Accord(29, [56, 60, 65], pc(5, 8, 0, 3, 7))
G7B9_F = Accord(31, [59, 62, 65, 68], pc(7, 11, 2, 5, 8))
DB_F = Accord(37, [56, 61, 65], pc(1, 5, 8, 0, 3))

CHAMBRE_ACCORDS = [CM_F, CM_F, AB_F, AB_F, FM_F, FM_F, G7B9_F, G7B9_F, CM_F, DB_F, AB_F, G7B9_F]
CHAMBRE_THEME = [
    (9, 0, 2, 67), (9, 2, 2, 63),
    (10, 0, 4, 65),
    (11, 0, 2, 63), (11, 2, 2, 60),
    (12, 0, 2, 62), (12, 2, 2, 59),
]


def chambre_forte() -> tuple[np.ndarray, float]:
    p = Partition(70, 4, 12, graine=141, queue=5.0)
    A = CHAMBRE_ACCORDS
    verifie("chambre", CHAMBRE_THEME, A, 4)
    b = p.sec(1)
    for m in range(1, 13):
        acc = A[m - 1]
        r = acc.basse + 12
        for pos in (0.0, 2.0):
            p.joue("coeur", coeur(0.9), m, pos, humain=0)
        if m % 2 == 1:
            p.table.pose("braam", braam(mtof(acc.basse), 3.0, 0.85), p.t(m, 0))
        for note in acc.voix:
            p.joue("choeur", choeur(mtof(note - 12), 4 * b, 0.55, voyelle="o", attaque=1.2, relache=1.5, graine=m), m, 0.0, humain=0)
        for i, d in enumerate((0, 7, 12, 7, 0, 7, 12, 7)):
            p.joue("piano", piano_feutre(mtof(r + d), 0.9 * b, p.vel(0.45)), m, i * 0.5, pan=-0.2)
        haut = sorted(acc.voix)[-1] + 12
        p.joue("aigus", cordes(mtof(haut), 4 * b, 0.35, attaque=1.5, relache=1.5, brillance=3500), m, 0.0, humain=0)
        if m in (7, 8, 12):
            p.joue("aigus", cordes(mtof(haut + 1), 4 * b, 0.3, attaque=2.0, relache=1.5, brillance=3500), m, 0.0, humain=0)
        if m % 3 == 0:
            p.joue("metal", enclume(760 + 40 * m, 0.6, graine=m), m, 3.5, pan=0.5)
    for m, pos, d, note in CHAMBRE_THEME:
        p.joue("cor", cuivre(mtof(note - 12), d * b * 0.95, p.vel(0.6)), m, pos, pan=0.1)
    mix = mixe(
        p,
        {"coeur": (0.7, 0.05, 0.0), "braam": (0.4, 0.4, 0.0), "choeur": (0.4, 0.5, 0.0), "piano": (0.3, 0.45, 0.2), "aigus": (0.27, 0.6, 0.0), "metal": (0.9, 0.6, 0.3), "cor": (0.45, 0.45, 0.0)},
        {"duree": 3.5, "sombre": 0.6, "predelai": 0.03, "echo": p.sec(1), "retour": 0.35},
    )
    return maitrise(saturation(mix, 1.2), rms_cible_db=-19.5), p.boucle


MORCEAUX = {
    "filature": ("Filature", filature),
    "veillee": ("Veillée", veillee),
    "salle-de-jeux": ("Salle de jeux", salle_de_jeux),
    "declassifie": ("Déclassifié", recap),
    "planque": ("Planque", planque),
    "poursuite": ("Poursuite", poursuite),
    "bossa": ("Bossa du quai", bossa),
    "brume": ("Brume", brume),
    "neige": ("Boîte à neige", boite_a_neige),
    "infiltration": ("Infiltration", infiltration),
    "neon": ("Néon", neon),
    "assaut": ("Dernier assaut", dernier_assaut),
    "rebours": ("Compte à rebours", compte_a_rebours),
    "chambre-forte": ("Chambre forte", chambre_forte),
}
