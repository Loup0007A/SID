"""
Musiques des événements, suite (Lot 117) : deux ou trois morceaux de plus par
événement, pour qu'il en ait trois ou quatre, et deux pour l'élection prise
par la force. Compositions originales (CC0).

Les mélodies sont écrites par motifs (ecriture.melodie) : un motif par mesure,
posé sur une note de l'accord, les temps forts et les notes longues ramenés
sur l'accord.
"""

from __future__ import annotations

import numpy as np

from ecriture import accord, grille, melodie
from evenements import _voix_basse
from morceaux import Partition, maitrise, mixe, verifie
from synthe import (
    saxo,
    violon,
    harmonica,
    ocarina,
    accordeon,
    balais,
    basse_douce,
    basse_mediator,
    boite_a_musique,
    braam,
    bruit_8bits,
    bulle,
    caisse_80,
    caisse_claire,
    carre,
    celesta,
    charleston,
    choeur,
    clarinette,
    claquement,
    cloche,
    coeur,
    contrebasse,
    cor,
    cordes,
    cuivre,
    cymbale,
    enclume,
    feu_artifice,
    flute,
    glockenspiel,
    grand_orgue,
    grelots,
    grosse_caisse,
    guitare_satur,
    impact,
    montee,
    mtof,
    nappe,
    oiseau,
    orgue,
    piano_electrique,
    piano_feutre,
    pincee,
    pompe,
    ride,
    rimshot,
    saturation,
    shaker,
    sifflet,
    sirene,
    supersaw,
    synth_pince,
    theremine,
    timbale,
    tom,
    triangle,
    triangle_8bits,
    vent,
    vibraphone,
)

MAJ = lambda t: {(t + i) % 12 for i in (0, 2, 4, 5, 7, 9, 11)}  # noqa: E731
MIN = lambda t: {(t + i) % 12 for i in (0, 2, 3, 5, 7, 8, 10)}  # noqa: E731
HARM = lambda t: {(t + i) % 12 for i in (0, 2, 3, 5, 7, 8, 11)}  # noqa: E731
LYD = lambda t: {(t + i) % 12 for i in (0, 2, 4, 6, 7, 9, 11)}  # noqa: E731


def joue_mel(p: Partition, piste: str, notes, instr, vel=0.75, pan=0.0, transp=0, fact=0.95, depuis=1, jusqua=999, humain=0.004):
    b = p.sec(1)
    for m, pos, d, n in notes:
        if depuis <= m <= jusqua:
            p.joue(piste, instr(mtof(n + transp), d * b * fact, p.vel(vel)), m, pos, pan=pan, humain=humain)


def tenue(p: Partition, piste: str, acc, m: int, instr, temps_: float, vel=0.4, octave=0, pan=0.0, pos=0.0):
    b = p.sec(1)
    for i, note in enumerate(acc.voix):
        p.joue(piste, instr(mtof(note + octave), temps_ * b * 0.98, vel), m, pos, pan=pan + (i - 1) * 0.15, humain=0)


def grave(acc, bas=36) -> int:
    n = acc.basse
    while n < bas:
        n += 12
    while n >= bas + 12:
        n -= 12
    return n


def fini(p: Partition, nom: str, theme, A, tpm: int):
    verifie(nom, theme, A, tpm)


# ===========================================================================
# Saint-Valentin
# ===========================================================================


def lettre() -> tuple[np.ndarray, float]:
    """Lettre d'amour : valse musette, sol majeur, 168 bpm."""
    G = accord(43, [59, 62, 67], 4)
    D7 = accord(38, [57, 60, 66], 4)
    G7 = accord(43, [59, 62, 65])
    C = accord(36, [60, 64, 67], 9)
    A7 = accord(33, [61, 64, 67], 11)
    B7 = accord(35, [57, 63, 66])
    Em = accord(40, [59, 64, 67], 2)
    Cm = accord(36, [60, 63, 67], 2)
    E7 = accord(40, [56, 62, 64], 11)
    A = [G, G, D7, D7, D7, D7, G, G, G, G7, C, C, A7, D7, G, D7, G, B7, Em, Em, A7, D7, G, G, C, Cm, G, E7, A7, D7, G, D7]
    motifs = {"a": [(0, 2, 0), (2, 1, 2)], "b": [(0, 0.5, 0), (0.5, 0.5, 1), (1, 0.5, 2), (1.5, 0.5, 1), (2, 1, 0)], "c": [(0, 1, 2), (1, 1, 1), (2, 1, 0)], "d": [(0, 3, 0)], "e": [(0, 1, 0), (1, 1, 2), (2, 1, 4)]}
    plan = ["a", "b", "a", "d", "e", "b", "c", "d", "a", "b", "a", "d", "e", "c", "b", "d", ("a", 5), "b", "a", "d", "e", "b", "c", "d", ("a", 3), "c", "b", "d", "e", "c", "b", "d"]
    theme = melodie(A, MAJ(7), motifs, plan, 74, 67, 86, tpm=3, nom="lettre")
    p = Partition(168, 3, 32, graine=301)
    fini(p, "lettre", theme, A, 3)
    b = p.sec(1)
    for m in range(1, 33):
        acc = A[m - 1]
        r = grave(acc, 36)
        p.joue("basse", contrebasse(mtof(r if m % 2 else (r + 7 if r + 7 < 48 else r - 5)), 0.9 * b, p.vel(0.75)), m, 0)
        for pos in (1, 2):
            for i, note in enumerate(acc.voix):
                p.joue("pompe", pincee(mtof(note), 0.4 * b, p.vel(0.5), brillance=1.0, amorti=6.0, position=0.2), m, pos + 0.008 * i, pan=0.3)
            p.joue("balais", balais(p.vel(0.35), graine=m * 3 + pos), m, pos, pan=-0.3)
        if m > 16 and m % 2:
            p.joue("glock", glockenspiel(mtof(acc.voix[-1] + 12), b, p.vel(0.3)), m, 0, pan=0.4)
    for m in (1, 17):
        p.joue("triangle", triangle(0.4), m, 0, pan=0.5)
    joue_mel(p, "accordeon", theme, lambda f, d, v: accordeon(f, d, v), vel=0.7, pan=-0.05)
    joue_mel(p, "accordeon", theme, lambda f, d, v: accordeon(f, d, v * 0.5, musette=14), pan=0.1, transp=-12, depuis=17)
    mix = mixe(p, {"basse": (0.6, 0.1, 0), "pompe": (0.7, 0.2, 0), "balais": (1.0, 0.2, 0), "glock": (0.25, 0.4, 0), "triangle": (0.4, 0.4, 0), "accordeon": (0.6, 0.3, 0.1)}, {"duree": 2.2, "sombre": 0.5, "echo": p.sec(1.5), "retour": 0.2})
    return maitrise(mix, rms_cible_db=-19.5), p.boucle


def slow() -> tuple[np.ndarray, float]:
    """Slow du bal : doo-wop en triolets, mi bémol majeur, 64 bpm."""
    Eb = accord(39, [55, 58, 63], 0)
    Cm = accord(36, [55, 60, 63], 10)
    Ab = accord(44, [56, 60, 63], 10)
    Bb7 = accord(34, [56, 62, 65], 0)
    A = [Eb, Cm, Ab, Bb7, Eb, Cm, Ab, Bb7, Ab, Bb7, Eb, Bb7]
    t3 = 1 / 3
    motifs = {
        "a": [(0, 1.5, 0), (1.5, 0.5, 1), (2, 2, 2)],
        "b": [(0, 2 * t3, 2), (2 * t3, t3, 1), (1, 1, 0), (2, 1, -1), (3, 1, 0)],
        "c": [(0, 1, 4), (1, 1, 2), (2, 2, 0)],
        "d": [(0, 3, 0), (3, 1, -1)],
    }
    plan = ["a", "b", "a", "c", "a", "b", "c", "d", ("a", 3), "c", "b", "d"]
    theme = melodie(A, MAJ(3), motifs, plan, 67, 63, 79, nom="slow")
    p = Partition(64, 4, 12, graine=311)
    fini(p, "slow", theme, A, 4)
    b = p.sec(1)
    for m in range(1, 13):
        acc = A[m - 1]
        for beat in range(4):
            for k in range(3):
                for i, note in enumerate(acc.voix):
                    p.joue("piano", piano_feutre(mtof(note + 12), 0.4 * b, p.vel(0.4 if k == 0 else 0.22)), m, beat + k * t3 + 0.006 * i, pan=-0.25)
        r = grave(acc, 36)
        p.joue("basse", contrebasse(mtof(r), 1.6 * b, p.vel(0.75)), m, 0)
        p.joue("basse", contrebasse(mtof(r + 7 if r + 7 < 48 else r - 5), 1.2 * b, p.vel(0.6)), m, 2)
        p.joue("basse", contrebasse(mtof(r + 7 if r + 7 < 48 else r - 5), 0.4 * b, p.vel(0.45)), m, 3 + 2 * t3)
        for pos in (0, 2):
            p.joue("gc", grosse_caisse(p.vel(0.5), graine=m + pos), m, pos)
        for pos in (1, 3):
            p.joue("rim", rimshot(p.vel(0.55), graine=m * 2 + pos), m, pos, pan=0.15)
        for beat in range(4):
            for k in range(3):
                p.joue("hh", charleston(0.18 if k == 0 else 0.1, graine=m * 13 + beat * 3 + k), m, beat + k * t3, pan=0.35, humain=0.002)
        tenue(p, "choeur", acc, m, lambda f, d, v: choeur(f, d, v, voyelle="ou", attaque=0.3, relache=0.7, graine=m), 4, vel=0.45)
    joue_mel(p, "saxo", theme, saxo, vel=0.7, pan=0.05)
    mix = mixe(p, {"piano": (0.18, 0.3, 0), "basse": (0.75, 0.1, 0), "gc": (0.45, 0.05, 0), "rim": (1.6, 0.5, 0), "hh": (1.0, 0.1, 0), "choeur": (0.28, 0.5, 0), "saxo": (0.42, 0.4, 0.15)}, {"duree": 2.6, "sombre": 0.5, "predelai": 0.03, "echo": p.sec(0.75), "retour": 0.25})
    return maitrise(mix, rms_cible_db=-20.0), p.boucle


# ===========================================================================
# La Grande Chasse
# ===========================================================================


def traque() -> tuple[np.ndarray, float]:
    """Traque : fa dièse phrygien, 92 bpm, discrète et tendue."""
    Fsm = accord(42, [57, 61, 66], 4)
    G = accord(43, [59, 62, 67])
    D = accord(38, [57, 62, 66], 4)
    E = accord(40, [56, 59, 64], 2)
    Bm = accord(35, [59, 62, 66], 4)
    Cs7 = accord(37, [56, 59, 65], 2)
    A = [Fsm, G, Fsm, E, D, E, Fsm, Fsm, Bm, D, E, Fsm, D, E, Cs7, Cs7]
    motifs = {"a": [(0, 2, 0), (2, 1, 1), (3, 1, -1)], "b": [(0, 0.5, 2), (0.5, 0.5, 1), (1, 3, 0)], "c": [(0, 4, 0)]}
    plan = [None, None, "a", "b", "a", "c", None, None, "a", "b", "a", "c", "b", "c", ("a", 3), "c"]
    theme = melodie(A, {6, 7, 9, 11, 1, 2, 4}, motifs, plan, 73, 66, 81, nom="traque")
    p = Partition(92, 4, 16, graine=321)
    fini(p, "traque", theme, A, 4)
    b = p.sec(1)
    for m in range(1, 17):
        acc = A[m - 1]
        r = grave(acc, 40)
        for i, ecart in enumerate([0, 0, 7, 0, 12, 0, 7, 0]):
            p.joue("ostinato", cordes(mtof(r + ecart), 0.42 * b, 0.55 if i % 4 == 0 else 0.38, attaque=0.008, relache=0.08, brillance=2600), m, i * 0.5, humain=0.002)
        grille(p, m, "X..x..x.X...x.x.", 0.25, lambda pos, v: p.joue("taiko", tom(52, p.vel(0.9 * v), graine=m + int(pos * 4)), m, pos))
        grille(p, m, "..x...x...x...x.", 0.25, lambda pos, v: p.joue("shaker", shaker(0.35 * v, graine=m * 9 + int(pos * 4)), m, pos, pan=0.45))
        p.joue("drone", nappe(mtof(acc.basse), 4 * b, 0.5, ouverture=700, attaque=0.8, relache=1.2, graine=m), m, 0, humain=0)
        if m >= 9:
            tenue(p, "choeur", acc, m, lambda f, d, v: choeur(f, d, v, voyelle="ou", attaque=0.8, relache=1.0, graine=m), 4, vel=0.45)
    p.table.pose("montee", montee(p.sec(4), 0.5), p.t(8, 0))
    p.table.pose("impact", impact(0.8), p.t(9, 0))
    joue_mel(p, "flute", theme, flute, vel=0.65, pan=0.15)
    mix = mixe(p, {"ostinato": (0.8, 0.25, 0), "taiko": (0.4, 0.3, 0), "shaker": (1.2, 0.1, 0), "drone": (0.4, 0.3, 0), "choeur": (0.35, 0.5, 0), "montee": (1.0, 0.3, 0), "impact": (0.45, 0.3, 0), "flute": (0.3, 0.45, 0.25)}, {"duree": 2.8, "sombre": 0.55, "echo": p.sec(0.75), "retour": 0.35})
    return maitrise(saturation(mix, 1.1), rms_cible_db=-19.0), p.boucle


def trompes() -> tuple[np.ndarray, float]:
    """Retour de chasse : fanfare de trompes en 6/8, ré majeur."""
    D = accord(38, [54, 57, 62], 4)
    Ac = accord(33, [57, 61, 64], 11)
    G = accord(43, [55, 59, 62], 9)
    Bm = accord(35, [54, 59, 62], 9)
    Fsm = accord(42, [54, 57, 61], 11)
    A7 = accord(33, [55, 61, 64], 11)
    A = [D, D, Ac, D, G, D, Ac, Ac, D, Bm, G, Ac, D, Ac, D, D, G, Ac, Fsm, Bm, G, D, A7, D]
    motifs = {"a": [(0, 3, 0), (3, 2, 2), (5, 1, 1)], "b": [(0, 1, 0), (1, 1, 1), (2, 1, 2), (3, 3, 4)], "c": [(0, 2, 2), (2, 1, 1), (3, 3, 0)], "d": [(0, 6, 0)]}
    plan = ["a", "b", "a", "d", "a", "b", "c", "d", "b", "b", "c", "d", "a", "b", "a", "d", "b", "c", "b", "c", "a", "c", "b", "d"]
    theme = melodie(A, MAJ(2), motifs, plan, 69, 62, 79, tpm=6, nom="trompes")
    p = Partition(300, 6, 24, graine=331)
    fini(p, "trompes", theme, A, 6)
    c = p.sec(1)
    for m in range(1, 25):
        acc = A[m - 1]
        ton = 38 if 2 in {n % 12 for n in acc.voix} else 33
        for pos, v in ((0, 0.85), (3, 0.6)):
            p.joue("timbales", timbale(mtof(ton), p.vel(v), graine=m * 2 + pos), m, pos)
            p.joue("basse", basse_douce(mtof(grave(acc, 36)), 2.6 * c, 0.6), m, pos, humain=0)
        grille(p, m, "x.ox.o", 1, lambda pos, v: p.joue("cc", caisse_claire(p.vel(0.5 * v), graine=m * 7 + int(pos)), m, pos, pan=-0.15))
        if m >= 9:
            tenue(p, "cordes", acc, m, lambda f, d, v: cordes(f, d, v, attaque=0.2, relache=0.4, brillance=3000), 6, vel=0.38, octave=12)
        if m in (1, 13):
            p.joue("cymbale", cymbale(0.5, graine=m), m, 0, pan=0.3)
    for m, pos, d, n in theme:
        acc = A[m - 1]
        p.joue("cors", cor(mtof(n), d * c * 0.95, p.vel(0.85)), m, pos, pan=-0.2)
        p.joue("cors", cor(mtof(_voix_basse(n, acc)), d * c * 0.95, p.vel(0.7)), m, pos, pan=0.2)
        p.joue("cors", cor(mtof(n - 12), d * c * 0.95, p.vel(0.5)), m, pos, pan=0.0)
    mix = mixe(p, {"timbales": (0.28, 0.35, 0), "basse": (0.22, 0.1, 0), "cc": (0.9, 0.3, 0), "cordes": (0.4, 0.4, 0), "cymbale": (0.35, 0.3, 0), "cors": (0.32, 0.4, 0)}, {"duree": 2.6, "sombre": 0.5, "predelai": 0.025})
    return maitrise(mix, rms_cible_db=-19.0), p.boucle


# ===========================================================================
# Poisson d'avril
# ===========================================================================


def abysses() -> tuple[np.ndarray, float]:
    """Abysses : rêverie sous-marine, mi bémol lydien, 70 bpm."""
    Ebm7 = accord(39, [55, 58, 62], 5)
    F_Eb = accord(39, [57, 60, 65], 7)
    Cm9 = accord(36, [55, 58, 62], 3)
    Bbsus = accord(34, [58, 63, 65], 0)
    Abm7 = accord(44, [55, 60, 63], 2)
    Bb = accord(34, [58, 62, 65], 0)
    A = [Ebm7, F_Eb, Ebm7, F_Eb, Cm9, Bbsus, Abm7, Bbsus, Ebm7, F_Eb, Abm7, Bb]
    motifs = {"a": [(0, 1.5, 0), (1.5, 0.5, 1), (2, 2, 2)], "b": [(0, 2, 2), (2, 2, 0)], "c": [(0, 4, 0)]}
    plan = [None, None, "a", "b", "a", "c", "b", "c", "a", "b", "a", "c"]
    theme = melodie(A, LYD(3), motifs, plan, 79, 70, 86, nom="abysses")
    p = Partition(70, 4, 12, graine=341, queue=5.0)
    fini(p, "abysses", theme, A, 4)
    b = p.sec(1)
    rng = np.random.default_rng(342)
    for m in range(1, 13):
        acc = A[m - 1]
        tenue(p, "nappe", acc, m, lambda f, d, v: nappe(f, d, v, ouverture=1400, attaque=1.0, relache=1.6, graine=m), 4, vel=0.5)
        p.joue("basse", basse_douce(mtof(grave(acc, 36)), 3.8 * b, 0.55), m, 0, humain=0)
        arp = [acc.voix[0], acc.voix[1], acc.voix[2], acc.voix[1]] * 2
        for i, note in enumerate(arp):
            p.joue("celesta", celesta(mtof(note + 12), 1.0 * b, p.vel(0.3)), m, i * 0.5, pan=-0.5 + 0.14 * i)
        if m in (1, 5, 9):
            p.joue("baleine", theremine(mtof(grave(acc, 36) + 12), 6 * b, 0.4), m, 0.5, pan=-0.3, humain=0)
        for _ in range(2):
            p.table.pose("bulles", bulle(float(rng.uniform(0.1, 0.3)), graine=int(rng.integers(1e6))), p.t(m, float(rng.uniform(0, 4))), pan=float(rng.uniform(-0.8, 0.8)))
    joue_mel(p, "vibra", theme, lambda f, d, v: vibraphone(f, d, v, trem=4.2), vel=0.7, pan=0.1)
    mix = mixe(p, {"nappe": (0.35, 0.5, 0), "basse": (0.25, 0.1, 0), "celesta": (0.2, 0.5, 0.3), "baleine": (0.2, 0.7, 0.3), "bulles": (1.0, 0.6, 0.4), "vibra": (0.55, 0.45, 0.35)}, {"duree": 3.6, "sombre": 0.5, "predelai": 0.04, "echo": p.sec(1.5), "retour": 0.4})
    return maitrise(mix, rms_cible_db=-21.0), p.boucle


def _honky(f, d, v):
    return 0.6 * (piano_feutre(f * 2 ** (9 / 1200), d, v) + piano_feutre(f * 2 ** (-9 / 1200), d, v))


def canular() -> tuple[np.ndarray, float]:
    """Canular : ragtime au piano bastringue, sol majeur, 108 bpm."""
    G = accord(43, [59, 62, 67], 4)
    D7 = accord(38, [54, 57, 60], 4)
    G7 = accord(43, [59, 62, 65])
    C = accord(36, [55, 60, 64], 9)
    Cm = accord(36, [55, 60, 63])
    G_D = accord(38, [55, 59, 62], 4)
    E7 = accord(40, [56, 62, 64], 11)
    A7 = accord(33, [55, 61, 64], 11)
    A = [G, G, D7, D7, G, G7, C, Cm, G_D, E7, A7, D7, G, E7, A7, D7]
    motifs = {
        "a": [(0, 0.5, 0), (0.5, 0.5, 2), (1, 0.75, 4), (1.75, 0.75, 3), (2.5, 0.5, 2), (3, 1, 0)],
        "b": [(0, 0.25, 0), (0.25, 0.25, 1), (0.5, 0.5, 2), (1, 0.5, 1), (1.5, 1, 0), (2.5, 0.5, -1), (3, 1, 0)],
        "c": [(0, 1, 4), (1, 0.5, 3), (1.5, 0.5, 2), (2, 2, 0)],
        "d": [(0, 0.5, 4), (0.5, 0.5, 2), (1, 0.5, 0), (1.5, 2.5, -3)],
    }
    plan = ["a", "b", "a", "c", "a", "b", "c", "d", "a", "b", "a", "c", "b", "c", "a", "d"]
    theme = melodie(A, MAJ(7), motifs, plan, 74, 67, 86, nom="canular")
    p = Partition(108, 4, 16, graine=351)
    fini(p, "canular", theme, A, 4)
    b = p.sec(1)
    for m in range(1, 17):
        acc = A[m - 1]
        r = grave(acc, 36)
        for pos, note in ((0, r), (2, r + 7 if r + 7 < 48 else r - 5)):
            p.joue("gauche", _honky(mtof(note), 0.8 * b, p.vel(0.6)), m, pos, pan=-0.2)
        for pos in (1, 3):
            for i, note in enumerate(acc.voix):
                p.joue("gauche", _honky(mtof(note), 0.5 * b, p.vel(0.42)), m, pos + 0.006 * i, pan=-0.1)
        for pos in (1, 3):
            p.joue("bois", rimshot(p.vel(0.45), graine=m * 4 + pos), m, pos, pan=0.35)
        for pos in (0, 2):
            p.joue("gc", grosse_caisse(p.vel(0.45), graine=m + pos), m, pos)
        grille(p, m, ".o.o.o.o", 0.5, lambda pos, v: p.joue("balais", balais(0.4 * v, graine=m * 11 + int(pos * 2)), m, pos, pan=0.2))
    p.table.pose("sifflet", sifflet(mtof(91), mtof(62), p.sec(1.5), 0.4), p.t(16, 2.0), pan=0.2)
    joue_mel(p, "droite", theme, _honky, vel=0.75, pan=0.15, fact=1.0)
    joue_mel(p, "clarinette", theme, clarinette, vel=0.6, pan=-0.25, transp=-12, depuis=9)
    mix = mixe(p, {"gauche": (0.35, 0.2, 0), "bois": (1.2, 0.2, 0), "gc": (0.45, 0.05, 0), "balais": (1.5, 0.15, 0), "sifflet": (0.35, 0.3, 0), "droite": (0.5, 0.25, 0), "clarinette": (0.35, 0.3, 0)}, {"duree": 1.8, "sombre": 0.45})
    return maitrise(mix, rms_cible_db=-19.5), p.boucle


# ===========================================================================
# Pâques
# ===========================================================================


def oeufs() -> tuple[np.ndarray, float]:
    """Chasse aux œufs : pizzicati et clarinette, fa majeur, 104 bpm."""
    F = accord(41, [57, 60, 65], 2)
    C_E = accord(40, [55, 60, 64], 9)
    Dm = accord(38, [57, 62, 65], 0)
    Bb = accord(34, [58, 62, 65], 0)
    C = accord(36, [55, 60, 64], 2)
    C7 = accord(36, [58, 64, 67], 2)
    F7 = accord(41, [57, 63, 65])
    Bbm = accord(34, [58, 61, 65])
    D7 = accord(38, [54, 60, 62], 9)
    Gm7 = accord(43, [58, 62, 65], 9)
    A = [F, C_E, Dm, Bb, F, C, Bb, C7, F, F7, Bb, Bbm, F, D7, Gm7, C7]
    motifs = {
        "a": [(0, 0.5, 0), (0.5, 0.5, 2), (1, 0.5, 4), (1.5, 0.5, 2), (2, 1, 0), (3, 1, -2)],
        "b": [(0, 0.5, 4), (0.5, 0.5, 3), (1, 0.5, 2), (1.5, 0.5, 1), (2, 2, 0)],
        "c": [(0, 1, 2), (1, 1, 0), (2, 0.5, 1), (2.5, 0.5, 2), (3, 1, 0)],
        "d": [(0, 2, 0), (2, 2, -3)],
    }
    plan = ["a", "b", "a", "d", "a", "b", "c", "d", ("a", 5), "b", "c", "d", "a", "c", "b", "d"]
    theme = melodie(A, MAJ(5), motifs, plan, 72, 65, 84, nom="oeufs")
    p = Partition(104, 4, 16, graine=361)
    fini(p, "oeufs", theme, A, 4)
    b = p.sec(1)
    rng = np.random.default_rng(362)
    for m in range(1, 17):
        acc = A[m - 1]
        r = grave(acc, 36)
        for pos, note in ((0, r), (2, r + 7 if r + 7 < 48 else r - 5)):
            p.joue("pizz", pincee(mtof(note), 0.8 * b, p.vel(0.75), brillance=0.6, amorti=3.5, position=0.3), m, pos)
        for pos in (1, 3):
            for i, note in enumerate(acc.voix):
                p.joue("pizz", pincee(mtof(note), 0.4 * b, p.vel(0.45), brillance=0.7, amorti=6.0, position=0.25), m, pos + 0.008 * i, pan=0.25 - 0.12 * i)
        for pos in (1, 3):
            p.joue("bois", rimshot(p.vel(0.4 if pos == 1 else 0.3), graine=m * 5 + pos), m, pos, pan=-0.35)
        p.joue("gc", grosse_caisse(p.vel(0.45), graine=m), m, 0)
        if rng.uniform() < 0.5:
            p.joue("glock", glockenspiel(mtof(int(rng.choice(acc.voix)) + 24), 0.5, p.vel(0.3)), m, float(rng.choice([1.5, 2.5, 3.5])), pan=float(rng.uniform(-0.6, 0.6)))
    for m in (1, 9):
        p.joue("triangle", triangle(0.4), m, 0, pan=0.5)
    joue_mel(p, "clarinette", theme, clarinette, vel=0.7, pan=0.05, fact=0.9)
    joue_mel(p, "flute", theme, flute, vel=0.45, pan=0.3, transp=12, depuis=9, fact=0.85)
    mix = mixe(p, {"pizz": (0.65, 0.2, 0), "bois": (1.4, 0.2, 0), "gc": (0.45, 0.05, 0), "glock": (0.3, 0.4, 0.2), "triangle": (0.35, 0.4, 0), "clarinette": (0.38, 0.3, 0.1), "flute": (0.2, 0.35, 0.1)}, {"duree": 2.0, "sombre": 0.45, "echo": p.sec(0.75), "retour": 0.25})
    return maitrise(mix, rms_cible_db=-19.5), p.boucle


def carillon() -> tuple[np.ndarray, float]:
    """Carillon de printemps : cantique pour cloches et orgue, si bémol majeur, 3/4."""
    Bb = accord(34, [58, 62, 65], 0)
    F_A = accord(33, [57, 60, 65], 7)
    Gm = accord(43, [58, 62, 67], 9)
    Eb = accord(39, [58, 63, 67], 5)
    F = accord(41, [57, 60, 65], 7)
    Dm = accord(38, [57, 62, 65], 4)
    A = [Bb, F_A, Gm, Eb, Bb, Eb, F, F, Gm, Dm, Eb, Bb, Eb, F, Bb, F]
    motifs = {"a": [(0, 2, 0), (2, 1, 1)], "b": [(0, 1, 2), (1, 1, 1), (2, 1, 0)], "c": [(0, 3, 0)], "d": [(0, 1, 0), (1, 1, 2), (2, 1, 4)]}
    plan = ["a", "b", "d", "c", "a", "b", "b", "c", "d", "b", "a", "c", "d", "b", "a", "c"]
    theme = melodie(A, MAJ(10), motifs, plan, 70, 65, 82, tpm=3, nom="carillon")
    p = Partition(84, 3, 16, graine=371, queue=5.0)
    fini(p, "carillon", theme, A, 3)
    b = p.sec(1)
    rng = np.random.default_rng(372)
    for m in range(1, 17):
        acc = A[m - 1]
        tenue(p, "orgue", acc, m, lambda f, d, v: grand_orgue(f, d, v), 3, vel=0.28)
        p.joue("orgue", grand_orgue(mtof(grave(acc, 36)), 3 * b * 0.98, 0.3), m, 0, humain=0)
        for i, note in enumerate([grave(acc, 48), acc.voix[0] + 12, acc.voix[1] + 12]):
            p.joue("harpe", pincee(mtof(note), 1.4 * b, p.vel(0.4), brillance=1.0, amorti=1.6, position=0.15), m, float(i), pan=0.35)
        if m >= 9:
            tenue(p, "cordes", acc, m, lambda f, d, v: cordes(f, d, v, attaque=0.5, relache=0.8, brillance=2400), 3, vel=0.35)
        if rng.uniform() < 0.5:
            p.table.pose("oiseaux", oiseau(float(rng.uniform(0.2, 0.35)), graine=int(rng.integers(1e6))), p.t(m, float(rng.uniform(0, 2.5))), pan=float(rng.uniform(-0.8, 0.8)))
    for m, pos, d, n in theme:
        p.joue("cloches", cloche(mtof(n), p.vel(0.45), duree=3.0), m, pos, pan=-0.1)
    joue_mel(p, "flute", theme, flute, vel=0.45, pan=0.2, depuis=9)
    mix = mixe(p, {"orgue": (0.3, 0.45, 0), "harpe": (0.6, 0.35, 0), "cordes": (0.35, 0.45, 0), "oiseaux": (0.6, 0.5, 0), "cloches": (0.7, 0.55, 0), "flute": (0.22, 0.4, 0.1)}, {"duree": 3.4, "sombre": 0.45, "predelai": 0.04})
    return maitrise(mix, rms_cible_db=-20.5), p.boucle


# ===========================================================================
# 1er mai
# ===========================================================================


def sous_bois() -> tuple[np.ndarray, float]:
    """Sous-bois : matin en forêt, mi lydien, 66 bpm."""
    E = accord(40, [56, 59, 63], 6)
    Fs_E = accord(40, [58, 61, 66], 8)
    Csm7 = accord(37, [56, 59, 64], 6)
    Am7 = accord(45, [56, 61, 64], 11)
    Bsus = accord(35, [59, 64, 66], 1)
    A = [E, Fs_E, E, Fs_E, Csm7, Am7, Bsus, Bsus, E, Fs_E, Am7, Bsus]
    motifs = {"a": [(0, 1, 0), (1, 1, 2), (2, 2, 4)], "b": [(0, 2, 3), (2, 2, 1)], "c": [(0, 4, 0)]}
    plan = [None, "a", "b", "c", "a", "b", "a", "c", ("a", 5), "b", "a", "c"]
    theme = melodie(A, LYD(4), motifs, plan, 75, 68, 86, nom="sous-bois")
    p = Partition(66, 4, 12, graine=381, queue=5.0)
    fini(p, "sous-bois", theme, A, 4)
    b = p.sec(1)
    rng = np.random.default_rng(382)
    for m in range(1, 13):
        acc = A[m - 1]
        tenue(p, "nappe", acc, m, lambda f, d, v: nappe(f, d, v, ouverture=1600, attaque=1.0, relache=1.6, graine=m), 4, vel=0.42)
        r = grave(acc, 40)
        for pos, note in ((0, r), (1, r + 7), (2, r + 12), (3, r + 7)):
            p.joue("gauche", piano_feutre(mtof(note), 1.6 * b, p.vel(0.35)), m, pos, pan=-0.25)
        for _ in range(2):
            if rng.uniform() < 0.7:
                p.table.pose("oiseaux", oiseau(float(rng.uniform(0.15, 0.35)), graine=int(rng.integers(1e6))), p.t(m, float(rng.uniform(0, 4))), pan=float(rng.uniform(-0.9, 0.9)))
    p.table.pose("vent", vent(p.boucle + 3.0, 0.25), 0.0)
    joue_mel(p, "piano", theme, piano_feutre, vel=0.6, pan=0.1, fact=1.2)
    joue_mel(p, "ocarina", theme, ocarina, vel=0.5, pan=0.25, depuis=5)
    mix = mixe(p, {"nappe": (0.35, 0.5, 0), "gauche": (0.3, 0.4, 0), "oiseaux": (0.55, 0.5, 0), "vent": (0.4, 0.2, 0), "piano": (0.65, 0.45, 0.2), "ocarina": (0.22, 0.45, 0.2)}, {"duree": 3.2, "sombre": 0.45, "predelai": 0.04, "echo": p.sec(1.5), "retour": 0.3})
    return maitrise(mix, rms_cible_db=-21.0), p.boucle


def pique_nique() -> tuple[np.ndarray, float]:
    """Pique-nique : folk champêtre, guitare, mandoline, violon, sol majeur, 120 bpm."""
    G = accord(43, [59, 62, 67], 4)
    C = accord(36, [55, 60, 64], 9)
    Em = accord(40, [55, 59, 64], 2)
    A7 = accord(33, [55, 61, 64], 11)
    D = accord(38, [54, 57, 62], 4)
    G7 = accord(43, [59, 62, 65])
    Cm = accord(36, [55, 60, 63])
    E7 = accord(40, [56, 62, 64], 11)
    D7 = accord(38, [54, 57, 60], 4)
    A = [G, G, C, G, G, Em, A7, D, G, G7, C, Cm, G, E7, A7, D7]
    motifs = {
        "a": [(0, 1, 0), (1, 0.5, 1), (1.5, 0.5, 2), (2, 1, 4), (3, 1, 2)],
        "b": [(0, 0.5, 4), (0.5, 0.5, 5), (1, 1, 4), (2, 1, 2), (3, 1, 0)],
        "c": [(0, 1.5, 2), (1.5, 0.5, 1), (2, 2, 0)],
        "d": [(0, 2, 0), (2, 1, -1), (3, 1, -3)],
    }
    plan = ["a", "b", "a", "c", "a", "b", "c", "d", "a", "b", "a", "c", "b", "c", "a", "d"]
    theme = melodie(A, MAJ(7), motifs, plan, 74, 67, 86, nom="pique-nique")
    p = Partition(120, 4, 16, graine=391)
    fini(p, "pique-nique", theme, A, 4)
    b = p.sec(1)
    for m in range(1, 17):
        acc = A[m - 1]
        r = grave(acc, 40)
        for i, v in enumerate([0.6, 0.25, 0.4, 0.3, 0.55, 0.25, 0.4, 0.3]):
            notes = [r] + acc.voix if i % 2 == 0 else acc.voix[::-1]
            for k, note in enumerate(notes):
                p.joue("guitare", pincee(mtof(note), 0.45 * b, p.vel(v), brillance=1.0, amorti=4.0, position=0.17), m, i * 0.5 + 0.01 * k, pan=-0.3)
        p.joue("basse", contrebasse(mtof(grave(acc, 36)), 0.9 * b, p.vel(0.75)), m, 0)
        p.joue("basse", contrebasse(mtof(grave(acc, 36) + 7 if grave(acc, 36) + 7 < 48 else grave(acc, 36) - 5), 0.9 * b, p.vel(0.65)), m, 2)
        grille(p, m, "xoxoxoxo", 0.5, lambda pos, v: p.joue("shaker", shaker(0.4 * v, graine=m * 9 + int(pos * 2)), m, pos, pan=0.45))
        for pos in (1, 3):
            p.joue("balais", balais(p.vel(0.5), graine=m * 3 + pos), m, pos, pan=0.1)
        for pos in (0, 2):
            p.joue("gc", grosse_caisse(p.vel(0.45), graine=m + pos), m, pos)
    for m, pos, d, n in theme:
        if m <= 8:
            coups = max(1, int(d / 0.25)) if d >= 1 else 1
            for k in range(coups):
                p.joue("mandoline", pincee(mtof(n + 12), 0.3 * b, p.vel(0.55 if k == 0 else 0.4), brillance=1.6, amorti=5.0, position=0.1), m, pos + k * 0.25, pan=0.25, humain=0.003)
        else:
            p.joue("harmonica", harmonica(mtof(n), d * b * 0.95, p.vel(0.7)), m, pos, pan=0.25, humain=0.003)
    mix = mixe(p, {"guitare": (0.45, 0.2, 0), "basse": (0.7, 0.1, 0), "shaker": (0.8, 0.1, 0), "balais": (0.8, 0.2, 0), "gc": (0.4, 0.05, 0), "mandoline": (0.8, 0.25, 0), "harmonica": (0.6, 0.3, 0)}, {"duree": 1.8, "sombre": 0.45})
    return maitrise(mix, rms_cible_db=-19.5), p.boucle


# ===========================================================================
# Fête de la musique
# ===========================================================================


def minuit() -> tuple[np.ndarray, float]:
    """Électro de minuit : house, fa mineur, 124 bpm."""
    Fm9 = accord(41, [56, 60, 63, 67])
    Db7 = accord(37, [56, 60, 65], 3)
    Ebsus = accord(39, [56, 58, 63], 5)
    Cm7 = accord(36, [55, 58, 63], 5)
    A = [Fm9, Db7, Ebsus, Cm7] * 4
    motifs = {
        "a": [(0, 0.5, 0), (0.75, 0.5, 2), (1.5, 0.5, 1), (2, 1, 0), (3, 0.5, 2), (3.5, 0.5, 4)],
        "b": [(0, 1.5, 4), (1.5, 0.5, 2), (2, 2, 0)],
        "c": [(0, 0.75, 2), (0.75, 0.75, 1), (1.5, 0.5, 0), (2, 2, -1)],
        "d": [(0, 4, 0)],
    }
    plan = [None] * 8 + ["a", "b", "c", "d", "a", "b", ("c", 3), "d"]
    theme = melodie(A, MIN(5), motifs, plan, 80, 72, 89, nom="minuit")
    p = Partition(124, 4, 16, graine=401)
    fini(p, "minuit", theme, A, 4)
    b = p.sec(1)
    for m in range(1, 17):
        acc = A[m - 1]
        r = grave(acc, 36)
        for pos in range(4):
            p.joue("gc", grosse_caisse(0.9, douce=False, graine=m), m, pos, humain=0)
        for pos in (1, 3):
            p.joue("clap", claquement(p.vel(0.7), graine=m * 2 + pos), m, pos)
        for pos in (0.5, 1.5, 2.5, 3.5):
            p.joue("hh", charleston(0.3, ouvert=True, graine=m * 5 + int(pos * 2)), m, pos, pan=0.3, humain=0)
            p.joue("basse", synth_pince(mtof(r + 12), 0.4 * b, 0.8, brillance=0.7, tenue=0.4), m, pos, humain=0)
        grille(p, m, "o.o.o.o.o.o.o.o.", 0.25, lambda pos, v: p.joue("hh", charleston(0.12, graine=m * 17 + int(pos * 4)), m, pos, pan=-0.3, humain=0))
        for pos in (0, 0.75, 1.5, 2.5, 3.25):
            for i, note in enumerate(acc.voix):
                p.joue("stabs", orgue(mtof(note + 12), 0.22 * b, 0.5), m, pos + 0.004 * i, pan=-0.2 + 0.15 * i, humain=0)
        tenue(p, "nappe", acc, m, lambda f, d, v: supersaw(f, d, v, ouverture=1500, attaque=0.3, relache=0.6), 4, vel=0.4)
        if m <= 8:
            arp = [acc.voix[0], acc.voix[1], acc.voix[2], acc.voix[-1] + 12 - 12]
            for i in range(16):
                p.joue("arp", synth_pince(mtof(arp[i % 4] + 12), 0.2 * b, 0.45, brillance=1.4, tenue=0.0), m, i * 0.25, pan=0.4 if i % 2 else -0.4, humain=0)
        if m in (1, 9):
            p.joue("cymbale", cymbale(0.5, graine=m), m, 0, pan=0.2)
    p.table.pose("montee", montee(p.sec(4), 0.45), p.t(8, 0))
    joue_mel(p, "lead", theme, lambda f, d, v: supersaw(f, d, v, ouverture=5000, attaque=0.01, relache=0.25), vel=0.7, humain=0)
    for nom in ("nappe", "stabs", "arp"):
        p.table.pistes[nom] = pompe(p.table.pistes[nom], 124, 0.55)
    mix = mixe(p, {"gc": (0.42, 0, 0), "clap": (1.3, 0.25, 0), "hh": (0.45, 0.05, 0), "basse": (0.4, 0, 0), "stabs": (0.3, 0.25, 0.2), "nappe": (0.22, 0.4, 0), "arp": (0.25, 0.25, 0.3), "cymbale": (0.35, 0.2, 0), "montee": (1.0, 0.3, 0), "lead": (0.55, 0.35, 0.25)}, {"duree": 2.0, "sombre": 0.45, "echo": p.sec(0.75), "retour": 0.35})
    return maitrise(saturation(mix, 1.15), rms_cible_db=-18.5), p.boucle


def kiosque() -> tuple[np.ndarray, float]:
    """Rock du kiosque : guitares saturées, mi, 140 bpm."""
    E = accord(40, [56, 59, 64], 2)
    D = accord(38, [54, 57, 62], 4)
    Ac = accord(45, [57, 61, 64], 11)
    C = accord(36, [55, 60, 64], 2)
    B = accord(35, [54, 59, 63], 9)
    A = [E, E, D, Ac, E, E, D, Ac, C, D, E, E, C, D, B, B]
    motifs = {
        "a": [(0, 0.5, 0), (0.5, 0.5, 1), (1, 1, 2), (2, 0.5, 4), (2.5, 0.5, 2), (3, 1, 0)],
        "b": [(0, 1.5, 2), (1.5, 0.5, 1), (2, 2, 0)],
        "c": [(0, 0.5, 4), (0.5, 0.5, 2), (1, 0.5, 0), (1.5, 0.5, -1), (2, 2, 0)],
        "d": [(0, 4, 0)],
    }
    plan = [None] * 8 + ["a", "b", "c", "d", "a", "b", ("c", 5), "d"]
    theme = melodie(A, {4, 7, 9, 11, 2}, motifs, plan, 71, 64, 81, nom="kiosque")
    p = Partition(140, 4, 16, graine=411)
    fini(p, "kiosque", theme, A, 4)
    b = p.sec(1)
    for m in range(1, 17):
        acc = A[m - 1]
        n = 40 + (acc.basse - 40) % 12
        for i in range(8):
            v = 0.85 if i in (0, 3, 6) else 0.6
            p.joue("guitares", guitare_satur(mtof(n), 0.45 * b, v), m, i * 0.5, pan=-0.45, humain=0.003)
            p.joue("guitares", guitare_satur(mtof(n) * 1.002, 0.45 * b, v), m, i * 0.5, pan=0.45, humain=0.003)
            p.joue("basse", basse_mediator(mtof(n - 12), 0.45 * b, p.vel(0.8)), m, i * 0.5, humain=0.002)
        grille(p, m, "x.....x.x.......", 0.25, lambda pos, v: p.joue("gc", grosse_caisse(p.vel(0.9 * v), douce=False, graine=m + int(pos * 4)), m, pos))
        for pos in (1, 3):
            p.joue("cc", caisse_claire(p.vel(0.85), graine=m * 2 + pos), m, pos)
        grille(p, m, "xoxoxoxo", 0.5, lambda pos, v: p.joue("hh", charleston(0.35 * v, graine=m * 9 + int(pos * 2)), m, pos, pan=0.3))
        if m in (8, 16):
            for i, f in enumerate([220, 220, 165, 165, 120, 120, 90, 90]):
                p.joue("toms", tom(f, 0.7, graine=m + i), m, 2 + i * 0.25, pan=0.4 - 0.1 * i)
        if m in (1, 9):
            p.joue("cymbale", cymbale(0.65, graine=m), m, 0, pan=-0.2)
    joue_mel(p, "solo", theme, lambda f, d, v: guitare_satur(f, d, v, quinte=False), vel=0.75, pan=0.1, transp=12)
    mix = mixe(p, {"guitares": (0.24, 0.15, 0), "basse": (0.65, 0, 0), "gc": (0.5, 0, 0), "cc": (0.8, 0.25, 0), "hh": (0.8, 0.05, 0), "toms": (0.5, 0.25, 0), "cymbale": (0.4, 0.2, 0), "solo": (0.5, 0.3, 0.2)}, {"duree": 1.6, "sombre": 0.5, "echo": p.sec(0.75), "retour": 0.25})
    return maitrise(mix, rms_cible_db=-18.5), p.boucle


def guinguette() -> tuple[np.ndarray, float]:
    """Guinguette : swing manouche, accordéon et guitare à la pompe, la mineur, 160 bpm."""
    Am6 = accord(45, [54, 60, 64], 11)
    Dm6 = accord(38, [53, 59, 62], 4)
    E7 = accord(40, [56, 62, 65], 11)
    Am = accord(45, [57, 60, 64], 11)
    A7 = accord(45, [55, 61, 64])
    Dm = accord(38, [57, 62, 65], 4)
    Bb7 = accord(34, [56, 62, 65])
    F7 = accord(41, [57, 63, 65])
    A = [Am6, Am6, Dm6, Dm6, E7, E7, Am6, Am6, Dm6, Dm6, Am6, Am6, F7, E7, Am6, E7, Am, A7, Dm, Dm, Bb7, E7, Am6, E7]
    motifs = {
        "a": [(0, 0.5, 0), (0.5, 0.5, 1), (1, 0.5, 2), (1.5, 0.5, 4), (2, 1, 2), (3, 1, 0)],
        "b": [(0, 1, 4), (1, 0.5, 3), (1.5, 0.5, 2), (2, 1.5, 0), (3.5, 0.5, -1)],
        "c": [(0, 2, 0), (2, 0.5, 1), (2.5, 0.5, 0), (3, 1, -2)],
        "d": [(0, 3, 0), (3, 1, 1)],
    }
    plan = ["a", "b", "a", "c", "b", "c", "a", "d", "a", "b", "a", "c", "b", "c", "a", "d", ("a", 3), "b", "c", "d", "a", "b", "c", "d"]
    theme = melodie(A, HARM(9), motifs, plan, 72, 64, 84, nom="guinguette")
    p = Partition(160, 4, 24, swing=0.62, graine=421)
    fini(p, "guinguette", theme, A, 4)
    b = p.sec(1)
    for m in range(1, 25):
        acc = A[m - 1]
        r = grave(acc, 40)
        for pos in (0, 2):
            p.joue("pompe", pincee(mtof(r), 0.5 * b, p.vel(0.6), brillance=1.0, amorti=4.0, position=0.15), m, pos, pan=-0.3)
        for pos in (1, 3):
            for i, note in enumerate(acc.voix):
                p.joue("pompe", pincee(mtof(note), 0.22 * b, p.vel(0.7), brillance=1.3, amorti=10.0, position=0.12), m, pos + 0.006 * i, pan=-0.2)
        p.joue("basse", contrebasse(mtof(grave(acc, 33)), 0.9 * b, p.vel(0.75)), m, 0)
        p.joue("basse", contrebasse(mtof(grave(acc, 33) + 7), 0.9 * b, p.vel(0.6)), m, 2)
        for pos in range(4):
            p.joue("balais", balais(p.vel(0.4 if pos % 2 else 0.28), graine=m * 4 + pos), m, pos, pan=0.3)
    joue_mel(p, "violon", theme, violon, vel=0.72, pan=0.1, fact=0.9)
    joue_mel(p, "clarinette", theme, clarinette, vel=0.5, pan=-0.25, transp=-12, depuis=13)
    mix = mixe(p, {"pompe": (0.9, 0.15, 0), "basse": (0.6, 0.1, 0), "balais": (0.8, 0.15, 0), "violon": (0.55, 0.3, 0.1), "clarinette": (0.25, 0.3, 0)}, {"duree": 1.8, "sombre": 0.5, "echo": p.sec(0.75), "retour": 0.2})
    return maitrise(mix, rms_cible_db=-19.5), p.boucle


# ===========================================================================
# 14 juillet
# ===========================================================================


def pompiers() -> tuple[np.ndarray, float]:
    """Bal des pompiers : polka, accordéon et tuba, do majeur, 120 bpm."""
    C = accord(36, [55, 60, 64], 9)
    G7 = accord(43, [53, 59, 62], 7)
    F = accord(41, [57, 60, 65], 2)
    A = [C, G7, G7, C, C, G7, G7, C, F, C, G7, C, F, C, G7, C]
    motifs = {
        "a": [(0, 0.5, 0), (0.5, 0.5, 2), (1, 0.5, 4), (1.5, 0.5, 2), (2, 0.5, 0), (2.5, 0.5, 2), (3, 1, 4)],
        "b": [(0, 1, 4), (1, 1, 3), (2, 0.5, 2), (2.5, 0.5, 1), (3, 1, 0)],
        "c": [(0, 0.5, 0), (0.5, 0.5, -1), (1, 0.5, 0), (1.5, 0.5, 1), (2, 2, 2)],
        "d": [(0, 2, 0), (2, 1, -3), (3, 1, 0)],
    }
    plan = ["a", "b", "c", "d", "a", "b", "c", "d", ("a", 5), "c", "b", "d", "a", "b", "c", "d"]
    theme = melodie(A, MAJ(0), motifs, plan, 72, 67, 86, nom="pompiers")
    p = Partition(120, 4, 16, graine=431)
    fini(p, "pompiers", theme, A, 4)
    b = p.sec(1)
    for m in range(1, 17):
        acc = A[m - 1]
        r = grave(acc, 36)
        for pos, note in ((0, r), (2, r + 7 if r + 7 < 48 else r - 5)):
            p.joue("tuba", cuivre(mtof(note - 12 if note >= 41 else note), 0.7 * b, p.vel(0.8)), m, pos)
            p.joue("gc", grosse_caisse(p.vel(0.7), graine=m + pos), m, pos)
            p.joue("plateaux", cymbale(p.vel(0.3), graine=m * 2 + pos), m, pos, pan=-0.3)
        for pos in (1, 3):
            for i, note in enumerate(acc.voix):
                p.joue("accords", accordeon(mtof(note), 0.4 * b, 0.45), m, pos + 0.005 * i, pan=-0.15)
            p.joue("cc", caisse_claire(p.vel(0.55), graine=m * 3 + pos), m, pos, pan=0.15)
            p.joue("cc", caisse_claire(p.vel(0.25), graine=m * 5 + pos), m, pos - 0.08, pan=0.15)
        if m >= 9:
            p.joue("glock", glockenspiel(mtof(acc.voix[-1] + 12), b, p.vel(0.3)), m, 0, pan=0.4)
    for i in range(6):
        p.joue("cloche", glockenspiel(mtof(88), 0.3, 0.45), 16, 2 + i * 0.25, pan=0.5, humain=0)
    joue_mel(p, "accordeon", theme, accordeon, vel=0.75, pan=0.1, fact=0.85)
    joue_mel(p, "clarinette", theme, clarinette, vel=0.5, pan=-0.3, transp=-12, depuis=9, fact=0.85)
    mix = mixe(p, {"tuba": (0.35, 0.1, 0), "gc": (0.5, 0.1, 0), "plateaux": (0.25, 0.2, 0), "accords": (0.3, 0.2, 0), "cc": (0.8, 0.2, 0), "glock": (0.25, 0.35, 0), "cloche": (0.3, 0.4, 0), "accordeon": (0.55, 0.25, 0), "clarinette": (0.25, 0.25, 0)}, {"duree": 1.8, "sombre": 0.45})
    return maitrise(mix, rms_cible_db=-19.0), p.boucle


def bouquet() -> tuple[np.ndarray, float]:
    """Bouquet final : orchestre et feux d'artifice, do majeur, 100 bpm."""
    C = accord(36, [55, 60, 64], 2)
    Am = accord(45, [57, 60, 64], 2)
    F = accord(41, [57, 60, 65], 7)
    G = accord(43, [55, 59, 62], 2)
    Em = accord(40, [55, 59, 64], 2)
    A = [C, Am, F, G, C, Em, F, G, Am, F, C, G, F, G, C, G]
    motifs = {"a": [(0, 1.5, 0), (1.5, 0.5, 1), (2, 2, 2)], "b": [(0, 1, 4), (1, 1, 2), (2, 1, 1), (3, 1, 0)], "c": [(0, 2, 2), (2, 1, 1), (3, 1, -1)], "d": [(0, 4, 0)]}
    plan = ["a", "b", "c", "d", "a", "b", "c", "d", ("b", 5), "c", "a", "d", ("a", 5), "b", "c", "d"]
    theme = melodie(A, MAJ(0), motifs, plan, 72, 67, 86, nom="bouquet")
    p = Partition(100, 4, 16, graine=441)
    fini(p, "bouquet", theme, A, 4)
    b = p.sec(1)
    rng = np.random.default_rng(442)
    for m in range(1, 17):
        acc = A[m - 1]
        for i in range(8):
            for note in acc.voix:
                p.joue("cordes", cordes(mtof(note), 0.45 * b, 0.4 if i % 2 == 0 else 0.3, attaque=0.01, relache=0.1, brillance=3200), m, i * 0.5, humain=0.002)
        p.joue("graves", cordes(mtof(grave(acc, 36)), 4 * b * 0.98, 0.55, attaque=0.2, relache=0.5, brillance=1200), m, 0, humain=0)
        ton = 36 if 0 in {n % 12 for n in acc.voix} else 43
        for pos, v in ((0, 0.85), (2, 0.6)):
            p.joue("timbales", timbale(mtof(ton), p.vel(v), graine=m * 3 + pos), m, pos)
        if m in (1, 5, 9, 13):
            p.joue("cymbale", cymbale(0.6, graine=m), m, 0, pan=0.25)
        if m >= 9:
            tenue(p, "choeur", acc, m, lambda f, d, v: choeur(f, d, v, voyelle="a", attaque=0.3, relache=0.7, graine=m), 4, vel=0.45)
        if m % 2 == 0 or m > 10:
            p.table.pose("artifice", feu_artifice(float(rng.uniform(0.35, 0.6)), graine=int(rng.integers(1e6))), p.t(m, float(rng.uniform(0, 3))), pan=float(rng.uniform(-0.7, 0.7)))
    for i in range(8):
        p.joue("cc", caisse_claire(0.3 + 0.07 * i, graine=800 + i), 16, 2 + i * 0.25, pan=-0.15)
    for m, pos, d, n in theme:
        acc = A[m - 1]
        p.joue("cuivres", cuivre(mtof(n), d * b * 0.92, p.vel(0.85)), m, pos, pan=0.1)
        p.joue("cuivres", cuivre(mtof(_voix_basse(n, acc)), d * b * 0.92, p.vel(0.65)), m, pos, pan=-0.1)
        if m >= 9:
            p.joue("violons", cordes(mtof(n + 12), d * b * 0.95, 0.45, attaque=0.04, relache=0.2, brillance=4000), m, pos, pan=0.3, humain=0)
        if pos in (0.0, 2.0):
            p.joue("glock", glockenspiel(mtof(n + 12), d * b, p.vel(0.3)), m, pos, pan=-0.3)
    mix = mixe(p, {"cordes": (0.28, 0.35, 0), "graves": (0.35, 0.3, 0), "timbales": (0.3, 0.35, 0), "cymbale": (0.4, 0.35, 0), "choeur": (0.3, 0.45, 0), "artifice": (1.0, 0.6, 0), "cc": (0.45, 0.3, 0), "cuivres": (0.36, 0.35, 0), "violons": (0.45, 0.4, 0), "glock": (0.2, 0.4, 0)}, {"duree": 2.6, "sombre": 0.5, "predelai": 0.025})
    return maitrise(mix, rms_cible_db=-19.0), p.boucle


# ===========================================================================
# Halloween
# ===========================================================================


def citrouilles() -> tuple[np.ndarray, float]:
    """Citrouilles : swing qui fait peur, orgue et thérémine, do mineur, 132 bpm."""
    Cm = accord(36, [55, 60, 63], 2)
    Fm = accord(41, [56, 60, 65], 2)
    G7 = accord(43, [59, 62, 65], 8)
    Ab7 = accord(44, [54, 60, 63])
    Am7b5 = accord(45, [55, 60, 63])
    A = [Cm, Cm, Fm, Fm, Cm, Cm, G7, G7, Ab7, G7, Cm, Am7b5, Ab7, G7, Cm, G7]
    motifs = {"a": [(0, 1.5, 0), (1.5, 0.5, -1), (2, 2, 0)], "b": [(0, 1, 2), (1, 1, 1), (2, 1, 0), (3, 1, -1)], "c": [(0, 0.5, 0), (0.5, 0.5, 1), (1, 1, 2), (2, 2, 4)], "d": [(0, 4, 0)]}
    plan = ["a", "b", "a", "d", "a", "b", "c", "d", "a", "b", "c", "d", ("a", 3), "b", "c", "d"]
    theme = melodie(A, HARM(0), motifs, plan, 67, 62, 81, nom="citrouilles")
    p = Partition(132, 4, 16, swing=0.64, graine=451)
    fini(p, "citrouilles", theme, A, 4)
    b = p.sec(1)
    for m in range(1, 17):
        acc = A[m - 1]
        suiv = A[m % 16]
        r = grave(acc, 36)
        tierce = r + (3 if (acc.basse + 3) % 12 in {n % 12 for n in acc.voix} else 4)
        for pos, note in enumerate([r, tierce, r + 7, grave(suiv, 36) + (1 if grave(suiv, 36) < r + 7 else -1)]):
            p.joue("basse", contrebasse(mtof(note), 0.95 * b, p.vel(0.75)), m, float(pos))
        for pos in (0.0, 1.5, 3.0):
            for i, note in enumerate(acc.voix):
                p.joue("orgue", orgue(mtof(note), 0.5 * b, 0.45), m, pos + 0.004 * i, pan=-0.25)
        grille(p, m, "x.xox.xo", 0.5, lambda pos, v: p.joue("ride", ride(0.35 * v, graine=m * 7 + int(pos * 2)), m, pos, pan=0.35))
        for pos in (1, 3):
            p.joue("balais", balais(p.vel(0.5), graine=m * 3 + pos), m, pos, pan=-0.1)
        if m in (8, 16):
            p.joue("cloche", cloche(mtof(48), 0.35, duree=4.0), m, 3, pan=0.5)
    joue_mel(p, "theremine", theme, theremine, vel=0.6, pan=0.15)
    joue_mel(p, "vibra", theme, vibraphone, vel=0.35, pan=-0.3, transp=12, depuis=9)
    mix = mixe(p, {"basse": (0.45, 0.1, 0), "orgue": (0.3, 0.3, 0), "ride": (0.55, 0.15, 0), "balais": (0.9, 0.2, 0), "cloche": (0.6, 0.5, 0), "theremine": (0.32, 0.45, 0.2), "vibra": (0.3, 0.4, 0.15)}, {"duree": 2.4, "sombre": 0.5, "echo": p.sec(0.75), "retour": 0.3})
    return maitrise(mix, rms_cible_db=-19.5), p.boucle


def cimetiere() -> tuple[np.ndarray, float]:
    """Cimetière : nappes sombres, chœur, boîte à musique désaccordée, si bémol mineur, 60 bpm."""
    Bbm = accord(34, [58, 61, 65], 0)
    Gb = accord(42, [58, 61, 66], 8)
    F = accord(41, [57, 60, 65], 10)
    Ebm = accord(39, [58, 63, 66], 5)
    A = [Bbm, Gb, Bbm, F, Bbm, Gb, Ebm, F, Bbm, F]
    motifs = {"a": [(0, 1, 0), (1, 1, 2), (2, 2, 1)], "b": [(0, 2, 2), (2, 2, 0)], "c": [(0, 4, 0)]}
    plan = [None, "a", "b", "c", "a", "b", None, "c", "a", "c"]
    theme = melodie(A, HARM(10), motifs, plan, 77, 70, 86, nom="cimetiere")
    p = Partition(60, 4, 10, graine=461, queue=5.0)
    fini(p, "cimetiere", theme, A, 4)
    b = p.sec(1)
    for m in range(1, 11):
        acc = A[m - 1]
        tenue(p, "drone", acc, m, lambda f, d, v: nappe(f, d, v, ouverture=900, attaque=1.4, relache=2.0, graine=m), 4, vel=0.5, octave=-12)
        tenue(p, "choeur", acc, m, lambda f, d, v: choeur(f, d, v, voyelle="ou", attaque=1.2, relache=1.6, graine=m), 4, vel=0.4)
        if m in (3, 7):
            for k in range(2):
                p.joue("coeur", coeur(0.8), m, 1.0 + k * 1.1, humain=0)
    for m in (1, 6):
        p.table.pose("cloche", cloche(mtof(46), 0.5, duree=7.0), p.t(m, 0), pan=-0.4)
    p.table.pose("vent", vent(p.boucle + 4.5, 0.35, graine=63), 0.0)
    joue_mel(p, "boite", theme, lambda f, d, v: boite_a_musique(f * 2 ** (-30 / 1200), d, v), vel=0.6, pan=0.3, fact=1.0)
    joue_mel(p, "boite", theme, lambda f, d, v: celesta(f * 2 ** (12 / 1200), d, v), vel=0.3, pan=-0.3, transp=-12)
    mix = mixe(p, {"drone": (0.32, 0.4, 0), "choeur": (0.28, 0.6, 0), "coeur": (0.6, 0.2, 0), "cloche": (0.7, 0.7, 0), "vent": (0.5, 0.3, 0), "boite": (0.45, 0.6, 0.35)}, {"duree": 4.0, "sombre": 0.6, "predelai": 0.05, "echo": p.sec(1.5), "retour": 0.4})
    return maitrise(mix, rms_cible_db=-21.0), p.boucle


def chauves_souris() -> tuple[np.ndarray, float]:
    """Chauves-souris : 8 bits qui file, mi mineur harmonique, 150 bpm."""
    Em = accord(40, [55, 59, 64], 6)
    C = accord(36, [55, 60, 64], 11)
    Am = accord(45, [57, 60, 64], 11)
    B7 = accord(35, [54, 59, 63], 9)
    A = [Em, C, Am, B7, Em, C, Am, B7, Am, Em, B7, Em, C, Am, B7, B7, Em, C, Am, B7, Em, C, B7, Em]
    motifs = {
        "a": [(0, 0.5, 0), (0.5, 0.5, 2), (1, 0.5, 4), (1.5, 0.5, 2), (2, 1, 0), (3, 0.5, -1), (3.5, 0.5, 0)],
        "b": [(0, 0.25, 4), (0.25, 0.25, 3), (0.5, 0.5, 2), (1, 1, 0), (2, 2, -1)],
        "c": [(0, 1, 2), (1, 1, 0), (2, 0.5, 1), (2.5, 0.5, 0), (3, 1, -1)],
        "d": [(0, 2, 0), (2, 2, -3)],
    }
    plan = ["a", "b", "a", "c", "a", "b", "c", "d", "b", "c", "a", "d", "a", "c", "b", "d", "a", "b", "a", "c", ("a", 5), "b", "c", "d"]
    theme = melodie(A, HARM(4), motifs, plan, 76, 71, 91, nom="chauves-souris")
    p = Partition(150, 4, 24, graine=471)
    fini(p, "chauves-souris", theme, A, 4)
    b = p.sec(1)
    for m in range(1, 25):
        acc = A[m - 1]
        r = grave(acc, 40)
        for i in range(8):
            p.joue("basse", triangle_8bits(mtof(r + (12 if i % 2 else 0)), 0.45 * b, 0.8), m, i * 0.5, humain=0)
        arp = [acc.voix[0], acc.voix[1], acc.voix[2], acc.voix[1]]
        for i in range(16):
            p.joue("arp", carre(mtof(arp[i % 4] + 12), 0.2 * b, 0.35, largeur=0.125, vib=False), m, i * 0.25, pan=0.3 if i % 2 else -0.3, humain=0)
        grille(p, m, "x.....x.x.......", 0.25, lambda pos, v: p.joue("kick", bruit_8bits(0.7 * v, 0.12, graine=m, grave=True), m, pos, humain=0))
        for pos in (1, 3):
            p.joue("caisse", bruit_8bits(0.55, 0.1, graine=m * 3 + pos), m, pos, humain=0)
        grille(p, m, "oooooooo", 0.5, lambda pos, v: p.joue("hh", bruit_8bits(0.2, 0.03, graine=m * 11 + int(pos * 2)), m, pos, pan=0.3, humain=0))
    joue_mel(p, "lead", theme, lambda f, d, v: carre(f, d, v, largeur=0.25), vel=0.7, humain=0, fact=0.9, jusqua=12)
    joue_mel(p, "lead", theme, lambda f, d, v: carre(f, d, v, largeur=0.5), vel=0.7, humain=0, fact=0.9, depuis=13)
    mix = mixe(p, {"basse": (0.2, 0.05, 0), "arp": (0.25, 0.2, 0.25), "kick": (1.0, 0, 0), "caisse": (0.9, 0.15, 0), "hh": (0.7, 0.05, 0), "lead": (0.35, 0.25, 0.35)}, {"duree": 1.6, "sombre": 0.4, "echo": p.sec(0.75), "retour": 0.35})
    return maitrise(mix, rms_cible_db=-19.5), p.boucle


# ===========================================================================
# 11 novembre
# ===========================================================================


def lettres() -> tuple[np.ndarray, float]:
    """Lettres du front : piano et violoncelle, ré mineur, 3/4, 72 bpm."""
    Dm = accord(38, [57, 62, 65], 4)
    Bb = accord(34, [58, 62, 65], 0)
    F = accord(41, [57, 60, 65], 7)
    C = accord(36, [55, 60, 64], 2)
    Gm = accord(43, [58, 62, 67], 9)
    Ac = accord(33, [57, 61, 64], 7)
    A = [Dm, Bb, F, C, Dm, Gm, Ac, Ac, F, C, Dm, Bb, Gm, Ac, Dm, Ac]
    motifs = {"a": [(0, 2, 0), (2, 1, 1)], "b": [(0, 1, 2), (1, 1, 1), (2, 1, 0)], "c": [(0, 3, 0)], "d": [(0, 1, 0), (1, 1, -1), (2, 1, -2)]}
    plan = ["a", "b", "a", "c", "a", "d", "b", "c", "a", "b", "d", "c", ("a", 3), "b", "d", "c"]
    theme = melodie(A, MIN(2), motifs, plan, 57, 50, 67, tpm=3, nom="lettres")
    p = Partition(72, 3, 16, graine=481, queue=5.0)
    fini(p, "lettres", theme, A, 3)
    b = p.sec(1)
    for m in range(1, 17):
        acc = A[m - 1]
        p.joue("piano", piano_feutre(mtof(grave(acc, 36)), 2.8 * b, p.vel(0.5)), m, 0, pan=-0.2)
        for pos in (1, 2):
            for i, note in enumerate(acc.voix):
                p.joue("piano", piano_feutre(mtof(note), 0.9 * b, p.vel(0.3)), m, pos + 0.01 * i, pan=-0.1)
        if m >= 9:
            tenue(p, "cordes", acc, m, lambda f, d, v: cordes(f, d, v, attaque=0.8, relache=1.2, brillance=2200), 3, vel=0.3, octave=12)
    joue_mel(p, "violoncelle", theme, lambda f, d, v: cordes(f, d, v * 0.8, attaque=0.12, relache=0.4, brillance=1800), vel=0.75, pan=0.15, humain=0)
    mix = mixe(p, {"piano": (0.3, 0.45, 0), "cordes": (0.28, 0.5, 0), "violoncelle": (0.7, 0.45, 0)}, {"duree": 3.2, "sombre": 0.55, "predelai": 0.04})
    return maitrise(mix, rms_cible_db=-21.0), p.boucle


def aube() -> tuple[np.ndarray, float]:
    """Aube de la paix : lent crescendo plein d'espoir, sol majeur, 76 bpm."""
    G = accord(43, [59, 62, 67], 9)
    D_Fs = accord(42, [57, 62, 66], 4)
    Em = accord(40, [59, 64, 67], 2)
    C = accord(36, [55, 60, 64], 2)
    G_B = accord(35, [55, 59, 62], 9)
    Am7 = accord(45, [55, 60, 64], 2)
    D = accord(38, [57, 62, 66], 4)
    Dsus = accord(38, [57, 62, 67], 4)
    A = [G, D_Fs, Em, C, G_B, C, Am7, D, Em, C, Dsus, D]
    motifs = {"a": [(0, 2, 0), (2, 1, 1), (3, 1, 2)], "b": [(0, 3, 2), (3, 1, 1)], "c": [(0, 4, 0)], "d": [(0, 1, 4), (1, 1, 2), (2, 2, 0)]}
    plan = ["a", "b", "a", "c", ("a", 3), "b", "d", "c", ("a", 5), "d", "b", "c"]
    theme = melodie(A, MAJ(7), motifs, plan, 71, 67, 84, nom="aube")
    p = Partition(76, 4, 12, graine=491, queue=5.0)
    fini(p, "aube", theme, A, 4)
    b = p.sec(1)
    for m in range(1, 13):
        acc = A[m - 1]
        k = 0.55 + 0.45 * (m - 1) / 11
        tenue(p, "cordes", acc, m, lambda f, d, v: cordes(f, d, v, attaque=0.7, relache=1.0, brillance=1800 + 1400 * k), 4, vel=0.4 * k)
        p.joue("graves", cordes(mtof(grave(acc, 36)), 4 * b * 0.98, 0.5 * k, attaque=0.6, relache=1.0, brillance=1000), m, 0, humain=0)
        arp = [grave(acc, 48), acc.voix[0] + 12, acc.voix[1] + 12, acc.voix[2] + 12]
        for i, note in enumerate(arp + arp[::-1]):
            p.joue("harpe", pincee(mtof(note), 1.3 * b, p.vel(0.4 * k + 0.1), brillance=1.0, amorti=1.6, position=0.15), m, i * 0.5, pan=0.4 - 0.1 * i)
        if m in (9, 11):
            p.joue("timbale", timbale(mtof(43 if m == 9 else 38), 0.5), m, 0)
        if m >= 9:
            tenue(p, "cors", acc, m, lambda f, d, v: cor(f, d, v), 4, vel=0.35, octave=-12)
    joue_mel(p, "cor", theme, cor, vel=0.7, pan=0.1, jusqua=4)
    joue_mel(p, "violons", theme, lambda f, d, v: cordes(f, d, v * 0.8, attaque=0.15, relache=0.5, brillance=3600), vel=0.75, pan=0.2, depuis=5, humain=0)
    joue_mel(p, "flute", theme, flute, vel=0.45, pan=-0.2, transp=12, depuis=9)
    mix = mixe(p, {"cordes": (0.3, 0.45, 0), "graves": (0.35, 0.35, 0), "harpe": (0.4, 0.4, 0), "timbale": (0.6, 0.45, 0), "cors": (0.2, 0.45, 0), "cor": (0.45, 0.45, 0), "violons": (0.65, 0.45, 0), "flute": (0.2, 0.45, 0.1)}, {"duree": 3.2, "sombre": 0.5, "predelai": 0.04})
    return maitrise(mix, rms_cible_db=-20.5), p.boucle


# ===========================================================================
# Noël
# ===========================================================================


def traineau() -> tuple[np.ndarray, float]:
    """Traîneau : swing de big band et grelots, si bémol majeur, 168 bpm."""
    Bb = accord(34, [58, 62, 65], 7)
    G7 = accord(43, [59, 62, 65], 4)
    Cm7 = accord(36, [58, 63, 67], 2)
    F7 = accord(41, [57, 63, 67], 0)
    Dm7 = accord(38, [57, 60, 65])
    Bb7 = accord(34, [56, 62, 65])
    Eb = accord(39, [58, 63, 67], 0)
    Ebm = accord(39, [58, 61, 66])
    C7 = accord(36, [58, 64, 67], 2)
    A = [Bb, G7, Cm7, F7, Dm7, G7, Cm7, F7, Bb, Bb7, Eb, Ebm, Bb, G7, C7, F7, Bb, G7, Cm7, F7, Eb, F7, Bb, F7]
    motifs = {
        "a": [(0, 0.5, 0), (0.5, 0.5, 1), (1, 0.5, 2), (1.5, 0.5, 4), (2, 1.5, 2), (3.5, 0.5, 0)],
        "b": [(0, 1, 4), (1, 0.5, 2), (1.5, 0.5, 1), (2, 2, 0)],
        "c": [(0, 0.5, 2), (0.5, 0.5, 1), (1, 1, 0), (2, 1, -1), (3, 1, 0)],
        "d": [(0, 3, 0), (3, 1, -1)],
    }
    plan = ["a", "b", "a", "c", "a", "b", "c", "d", ("a", 5), "b", "c", "d", "a", "b", "a", "c", "a", "b", "c", "d", ("a", 3), "c", "b", "d"]
    theme = melodie(A, MAJ(10), motifs, plan, 70, 65, 84, nom="traineau")
    p = Partition(168, 4, 24, swing=0.64, graine=501)
    fini(p, "traineau", theme, A, 4)
    b = p.sec(1)
    for m in range(1, 25):
        acc = A[m - 1]
        suiv = A[m % 24]
        r = grave(acc, 34)
        for pos, note in enumerate([r, r + 7 if r + 7 < 46 else r - 5, r + 12 if r + 12 < 48 else r, grave(suiv, 34) + 1]):
            p.joue("basse", contrebasse(mtof(note), 0.95 * b, p.vel(0.75)), m, float(pos))
        for pos in (0.0, 1.5):
            for i, note in enumerate(acc.voix):
                p.joue("piano", piano_feutre(mtof(note), 0.6 * b, p.vel(0.4)), m, pos + 0.006 * i, pan=-0.3)
        grille(p, m, "x.xox.xo", 0.5, lambda pos, v: p.joue("ride", ride(0.35 * v, graine=m * 7 + int(pos * 2)), m, pos, pan=0.35))
        for pos in (1, 3):
            p.joue("cc", caisse_claire(p.vel(0.35), graine=m * 3 + pos), m, pos, pan=-0.1)
        for pos in range(4):
            p.joue("grelots", grelots(p.vel(0.5 if pos % 2 == 0 else 0.35), graine=m * 4 + pos), m, float(pos), pan=0.4)
        if m % 2 == 0:
            for i, note in enumerate(acc.voix):
                p.joue("section", cuivre(mtof(note + 12), 0.4 * b, p.vel(0.6)), m, 3.5 + 0.005 * i, pan=0.2)
    for m in (8, 24):
        p.joue("fouet", claquement(0.9, graine=m), m, 3.0, pan=0.3)
    for m, pos, d, n in theme:
        acc = A[m - 1]
        p.joue("sax", cuivre(mtof(n), d * b * 0.92, p.vel(0.75)), m, pos, pan=0.05)
        if m > 12:
            p.joue("sax", cuivre(mtof(_voix_basse(n, acc)), d * b * 0.92, p.vel(0.55)), m, pos, pan=-0.1)
    mix = mixe(p, {"basse": (0.5, 0.1, 0), "piano": (0.22, 0.25, 0), "ride": (0.5, 0.15, 0), "cc": (0.9, 0.2, 0), "grelots": (0.7, 0.25, 0), "section": (0.4, 0.3, 0), "fouet": (1.5, 0.3, 0), "sax": (0.38, 0.3, 0.1)}, {"duree": 2.0, "sombre": 0.5, "predelai": 0.02})
    return maitrise(mix, rms_cible_db=-19.0), p.boucle


def village() -> tuple[np.ndarray, float]:
    """Village sous la neige : cantique, chœur et célesta, mi bémol majeur, 72 bpm."""
    Eb = accord(39, [55, 58, 63], 5)
    Ab = accord(44, [56, 60, 63], 10)
    Bb = accord(34, [58, 62, 65], 0)
    Cm = accord(36, [55, 60, 63], 2)
    Bb7 = accord(34, [56, 62, 65], 0)
    A = [Eb, Ab, Eb, Bb, Cm, Ab, Bb, Bb, Eb, Ab, Eb, Bb7]
    motifs = {"a": [(0, 2, 0), (2, 1, 1), (3, 1, 2)], "b": [(0, 3, 2), (3, 1, 1)], "c": [(0, 4, 0)], "d": [(0, 1, 2), (1, 1, 1), (2, 2, 0)]}
    plan = ["a", "b", "a", "c", "d", "b", "a", "c", ("a", 5), "d", "b", "c"]
    theme = melodie(A, MAJ(3), motifs, plan, 70, 63, 80, nom="village")
    p = Partition(72, 4, 12, graine=511, queue=5.0)
    fini(p, "village", theme, A, 4)
    b = p.sec(1)
    for m in range(1, 13):
        acc = A[m - 1]
        tenue(p, "choeur", acc, m, lambda f, d, v: choeur(f, d, v, voyelle="a", attaque=0.6, relache=1.0, graine=m), 4, vel=0.45)
        tenue(p, "cordes", acc, m, lambda f, d, v: cordes(f, d, v, attaque=0.7, relache=1.0, brillance=2000), 4, vel=0.3, octave=-12)
        p.joue("graves", cordes(mtof(grave(acc, 36)), 4 * b * 0.98, 0.45, attaque=0.6, relache=1.0, brillance=900), m, 0, humain=0)
        arp = [acc.voix[0] + 12, acc.voix[1] + 12, acc.voix[2] + 12, acc.voix[1] + 12] * 2
        for i, note in enumerate(arp):
            p.joue("celesta", celesta(mtof(note), 0.8 * b, p.vel(0.28)), m, i * 0.5, pan=-0.4 + 0.1 * i)
        if m >= 9:
            for pos in range(4):
                p.joue("grelots", grelots(p.vel(0.25), graine=m * 4 + pos), m, float(pos), pan=0.45)
        if m in (5, 9):
            p.joue("timbale", timbale(mtof(39 if m == 9 else 36), 0.4), m, 0)
    for m in (1, 9):
        for k, note in enumerate([51, 46]):
            p.table.pose("cloches", cloche(mtof(note), 0.4, duree=6.0), p.t(m, k * 1.5), pan=-0.5 + k)
    joue_mel(p, "violon", theme, violon, vel=0.6, pan=0.1)
    joue_mel(p, "celesta", theme, celesta, vel=0.45, pan=0.2, transp=12)
    mix = mixe(p, {"choeur": (0.35, 0.5, 0), "cordes": (0.25, 0.45, 0), "graves": (0.3, 0.35, 0), "celesta": (0.35, 0.45, 0.2), "grelots": (1.2, 0.3, 0), "timbale": (0.6, 0.45, 0), "cloches": (0.6, 0.7, 0), "violon": (0.25, 0.45, 0.15)}, {"duree": 3.4, "sombre": 0.5, "predelai": 0.04, "echo": p.sec(1.5), "retour": 0.25})
    return maitrise(mix, rms_cible_db=-20.5), p.boucle


# ===========================================================================
# Élection du Dictateur
# ===========================================================================


def campagne() -> tuple[np.ndarray, float]:
    """Campagne électorale : jingle de meeting, fa majeur, 120 bpm."""
    F = accord(41, [57, 60, 65], 2)
    C_E = accord(40, [55, 60, 64], 9)
    Dm = accord(38, [57, 62, 65], 0)
    Bb = accord(34, [58, 62, 65], 0)
    C = accord(36, [55, 60, 64], 2)
    A = [F, C_E, Dm, Bb, F, C, Bb, C, Dm, Bb, F, C, Bb, C, F, C]
    motifs = {
        "a": [(0, 0.5, 0), (0.5, 0.5, 0), (1, 0.5, 2), (1.5, 0.5, 4), (2, 1, 2), (3, 1, 0)],
        "b": [(0, 1, 4), (1, 0.5, 3), (1.5, 0.5, 2), (2, 2, 0)],
        "c": [(0, 0.5, 2), (0.5, 0.5, 2), (1, 1, 4), (2, 1, 2), (3, 1, 1)],
        "d": [(0, 3, 0), (3, 1, -1)],
    }
    plan = ["a", "b", "a", "d", "a", "b", "c", "d", ("a", 3), "b", "c", "d", "a", "c", "b", "d"]
    theme = melodie(A, MAJ(5), motifs, plan, 72, 65, 84, nom="campagne")
    p = Partition(120, 4, 16, graine=521)
    fini(p, "campagne", theme, A, 4)
    b = p.sec(1)
    for m in range(1, 17):
        acc = A[m - 1]
        r = grave(acc, 36)
        for i in range(8):
            p.joue("basse", basse_mediator(mtof(r + (12 if i % 2 else 0)), 0.45 * b, p.vel(0.8)), m, i * 0.5, humain=0.002)
        for pos in (0.5, 1.5, 2.5, 3.5):
            for i, note in enumerate(acc.voix):
                p.joue("piano", piano_electrique(mtof(note + 12), 0.35 * b, p.vel(0.45)), m, pos + 0.005 * i, pan=-0.3)
        grille(p, m, "x.....x.x.......", 0.25, lambda pos, v: p.joue("gc", grosse_caisse(p.vel(0.85 * v), douce=False, graine=m + int(pos * 4)), m, pos))
        for pos in (1, 3):
            p.joue("cc", caisse_claire(p.vel(0.75), graine=m * 2 + pos), m, pos)
            if m >= 9:
                p.joue("clap", claquement(p.vel(0.55), graine=m * 3 + pos), m, pos, pan=0.1)
        grille(p, m, "xoxoxoxo", 0.5, lambda pos, v: p.joue("hh", charleston(0.3 * v, graine=m * 9 + int(pos * 2)), m, pos, pan=0.3))
        if m % 2:
            for i, note in enumerate(acc.voix):
                p.joue("cuivres", cuivre(mtof(note + 12), 0.4 * b, p.vel(0.7)), m, 3.5 + 0.005 * i, pan=0.2)
        if m in (1, 9):
            p.joue("cymbale", cymbale(0.55, graine=m), m, 0, pan=-0.2)
    for m, pos, d, n in theme:
        acc = A[m - 1]
        p.joue("trompettes", cuivre(mtof(n), d * b * 0.9, p.vel(0.85)), m, pos, pan=0.1)
        p.joue("trompettes", cuivre(mtof(_voix_basse(n, acc)), d * b * 0.9, p.vel(0.65)), m, pos, pan=-0.1)
        if pos in (0.0, 2.0):
            p.joue("glock", glockenspiel(mtof(n + 12), d * b, p.vel(0.3)), m, pos, pan=0.35)
    mix = mixe(p, {"basse": (0.8, 0, 0), "piano": (0.18, 0.2, 0), "gc": (0.45, 0, 0), "cc": (0.8, 0.2, 0), "clap": (1.3, 0.25, 0), "hh": (0.8, 0.05, 0), "cuivres": (0.3, 0.25, 0), "cymbale": (0.35, 0.2, 0), "trompettes": (0.34, 0.3, 0), "glock": (0.2, 0.3, 0)}, {"duree": 1.8, "sombre": 0.45})
    return maitrise(mix, rms_cible_db=-18.5), p.boucle


def depouillement() -> tuple[np.ndarray, float]:
    """Dépouillement : l'attente des résultats, do mineur, 100 bpm."""
    Cm = accord(36, [55, 60, 63], 2)
    Ab = accord(44, [56, 60, 63], 10)
    Fm = accord(41, [56, 60, 65], 7)
    G = accord(43, [59, 62, 67], 5)
    Db = accord(37, [56, 61, 65], 0)
    A = [Cm, Cm, Ab, Ab, Fm, Fm, G, G, Cm, Ab, Fm, G, Cm, Db, G, G]
    motifs = {"a": [(0, 1, 0), (1, 1, 1), (2, 2, 0)], "b": [(0, 2, 2), (2, 2, -1)], "c": [(0, 4, 0)]}
    plan = [None] * 8 + ["a", "b", "a", "c", ("a", 3), "b", ("b", -2), "c"]
    theme = melodie(A, HARM(0), motifs, plan, 79, 72, 88, nom="depouillement")
    p = Partition(100, 4, 16, graine=531)
    fini(p, "depouillement", theme, A, 4)
    b = p.sec(1)
    for m in range(1, 17):
        acc = A[m - 1]
        r = grave(acc, 36)
        for pos in range(4):
            p.joue("horloge", rimshot(0.45 if pos % 2 == 0 else 0.3, graine=5 if pos % 2 == 0 else 9), m, float(pos), pan=0.5 if pos % 2 == 0 else -0.5, humain=0)
        for i, ecart in enumerate([0, 12, 7, 12, 0, 12, 7, 15 if acc.voix[1] % 12 == (acc.basse + 3) % 12 else 16]):
            p.joue("pizz", pincee(mtof(r + ecart), 0.4 * b, p.vel(0.6 if i % 4 == 0 else 0.42), brillance=0.7, amorti=5.0, position=0.25), m, i * 0.5, pan=-0.2)
        p.joue("graves", cordes(mtof(r), 4 * b * 0.98, 0.5, attaque=0.5, relache=0.8, brillance=900), m, 0, humain=0)
        if m >= 9:
            p.joue("coeur", coeur(0.7), m, 0, humain=0)
            tenue(p, "cordes", acc, m, lambda f, d, v: cordes(f, d, v, attaque=0.6, relache=0.8, brillance=2200), 4, vel=0.3)
    p.table.pose("montee", montee(p.sec(4), 0.45), p.t(16, 0))
    p.table.pose("impact", impact(0.6), p.t(1, 0))
    joue_mel(p, "piano", theme, piano_feutre, vel=0.55, pan=0.2, fact=1.3)
    mix = mixe(p, {"horloge": (1.0, 0.2, 0), "pizz": (0.55, 0.25, 0), "graves": (0.35, 0.3, 0), "coeur": (0.55, 0.15, 0), "cordes": (0.25, 0.45, 0), "montee": (0.5, 0.3, 0), "impact": (0.35, 0.3, 0), "piano": (0.7, 0.45, 0.25)}, {"duree": 2.6, "sombre": 0.55, "echo": p.sec(0.75), "retour": 0.3})
    return maitrise(mix, rms_cible_db=-20.0), p.boucle


# ===========================================================================
# Élection prise par la force (rangées avec les musiques de tension)
# ===========================================================================


def couvre_feu() -> tuple[np.ndarray, float]:
    """Couvre-feu : ville en état de siège, industriel, fa dièse mineur, 92 bpm."""
    Fsm = accord(42, [57, 61, 66], 4)
    D = accord(38, [57, 62, 66], 4)
    Bm = accord(35, [59, 62, 66], 4)
    Cs = accord(37, [56, 61, 65], 11)
    A = [Fsm, Fsm, D, D, Bm, Bm, Cs, Cs, Fsm, Fsm, D, D, Bm, D, Cs, Cs]
    motifs = {"a": [(0, 2, 0), (2, 2, 1)], "b": [(0, 3, -1), (3, 1, 0)], "c": [(0, 4, 0)]}
    plan = [None] * 8 + ["a", "b", "a", "c", "a", "b", ("a", 3), "c"]
    theme = melodie(A, HARM(6), motifs, plan, 61, 54, 69, nom="couvre-feu")
    p = Partition(92, 4, 16, graine=541)
    fini(p, "couvre-feu", theme, A, 4)
    b = p.sec(1)
    for m in range(1, 17):
        acc = A[m - 1]
        r = grave(acc, 30)
        for i in range(16):
            p.joue("pulsation", synth_pince(mtof(r + 12), 0.22 * b, 0.6 if i % 4 == 0 else 0.4, brillance=0.7, tenue=0.1), m, i * 0.25, humain=0)
        grille(p, m, "X.....x.X.x.....", 0.25, lambda pos, v: p.joue("gc", grosse_caisse(p.vel(v), douce=False, graine=m + int(pos * 4)), m, pos))
        for pos in (1, 3):
            p.joue("metal", enclume(760, p.vel(0.55), graine=m * 2 + pos), m, pos, pan=0.25)
            p.joue("cc", caisse_80(p.vel(0.6), graine=m * 3 + pos), m, pos)
        grille(p, m, "o.x.o.x.o.x.o.xo", 0.25, lambda pos, v: p.joue("hh", charleston(0.22 * v, graine=m * 11 + int(pos * 4)), m, pos, pan=-0.35, humain=0))
        if m >= 9:
            tenue(p, "choeur", acc, m, lambda f, d, v: choeur(f, d, v, voyelle="o", attaque=0.5, relache=1.0, graine=m), 4, vel=0.45, octave=-12)
    p.table.pistes["pulsation"] = saturation(p.table.pistes["pulsation"], 2.5)
    for m in (1, 9):
        p.table.pose("sirene", sirene(p.sec(8), 0.35), p.t(m, 0.5), pan=-0.5 if m == 1 else 0.5)
    p.table.pose("braam", braam(mtof(30), 2.8, 0.9), p.t(9, 0))
    p.table.pose("montee", montee(p.sec(4), 0.5), p.t(8, 0))
    p.table.pose("impact", impact(0.85), p.t(1, 0))
    for m, pos, d, n in theme:
        p.joue("cuivres", cuivre(mtof(n), d * b * 0.95, p.vel(0.85)), m, pos, pan=0.1)
        p.joue("cuivres", cuivre(mtof(n - 12), d * b * 0.95, p.vel(0.7)), m, pos, pan=-0.1)
    mix = mixe(p, {"pulsation": (0.25, 0.05, 0), "gc": (0.42, 0, 0), "metal": (0.5, 0.35, 0.2), "cc": (0.45, 0.2, 0), "hh": (0.9, 0.05, 0), "choeur": (0.35, 0.5, 0), "sirene": (0.3, 0.7, 0), "braam": (0.5, 0.35, 0), "montee": (0.5, 0.3, 0), "impact": (0.4, 0.3, 0), "cuivres": (0.45, 0.35, 0)}, {"duree": 2.6, "sombre": 0.55, "echo": p.sec(0.75), "retour": 0.3})
    return maitrise(saturation(mix, 1.2), rms_cible_db=-18.5), p.boucle


def loi_martiale() -> tuple[np.ndarray, float]:
    """Loi martiale : marche lente, cuivres graves et tambours, si bémol mineur, 84 bpm."""
    Bbm = accord(34, [58, 61, 65], 0)
    Gb = accord(42, [58, 61, 66], 8)
    F = accord(41, [57, 60, 65], 10)
    Db = accord(37, [56, 61, 65], 3)
    Ebm = accord(39, [58, 63, 66], 5)
    A = [Bbm, Bbm, Gb, F, Bbm, Db, Ebm, F, Gb, Db, F, F]
    motifs = {"a": [(0, 1.5, 0), (1.5, 0.5, 1), (2, 2, 0)], "b": [(0, 1, 2), (1, 1, 1), (2, 2, 0)], "c": [(0, 4, 0)], "d": [(0, 0.75, 0), (0.75, 0.25, 0), (1, 1, 2), (2, 2, 4)]}
    plan = ["a", "b", "a", "c", ("a", 3), "d", "b", "c", "a", "d", "b", "c"]
    theme = melodie(A, HARM(10), motifs, plan, 65, 58, 74, nom="loi-martiale")
    p = Partition(84, 4, 12, graine=551)
    fini(p, "loi-martiale", theme, A, 4)
    b = p.sec(1)
    for m in range(1, 13):
        acc = A[m - 1]
        grille(p, m, "X..xX.x.X..xX.xx", 0.25, lambda pos, v: p.joue("tambour", caisse_claire(p.vel(0.6 * v), graine=m * 13 + int(pos * 4)), m, pos, pan=0.15))
        for pos in (0, 2):
            p.joue("gc", grosse_caisse(p.vel(0.8), douce=False, graine=m + pos), m, pos)
        p.joue("graves", cordes(mtof(grave(acc, 34)), 4 * b * 0.98, 0.55, attaque=0.3, relache=0.6, brillance=900), m, 0, humain=0)
        tenue(p, "cordes", acc, m, lambda f, d, v: cordes(f, d, v, attaque=0.4, relache=0.6, brillance=1800), 4, vel=0.32, octave=-12)
        ton = 34 if 10 in {n % 12 for n in acc.voix} else 41
        p.joue("timbale", timbale(mtof(ton), p.vel(0.7)), m, 0)
        if m >= 5:
            tenue(p, "choeur", acc, m, lambda f, d, v: choeur(f, d, v, voyelle="o", attaque=0.6, relache=0.9, graine=m), 4, vel=0.4, octave=-12)
        if m in (1, 9):
            p.joue("cymbale", cymbale(0.45, graine=m), m, 0, pan=0.3)
    for m, pos, d, n in theme:
        acc = A[m - 1]
        p.joue("cuivres", cuivre(mtof(n), d * b * 0.95, p.vel(0.8)), m, pos, pan=0.1)
        p.joue("cuivres", cuivre(mtof(_voix_basse(n, acc)), d * b * 0.95, p.vel(0.65)), m, pos, pan=-0.1)
        p.joue("tuba", cuivre(mtof(n - 24 if n - 24 >= 34 else n - 12), d * b * 0.95, p.vel(0.6)), m, pos)
    mix = mixe(p, {"tambour": (0.7, 0.3, 0), "gc": (0.5, 0.1, 0), "graves": (0.35, 0.3, 0), "cordes": (0.25, 0.4, 0), "timbale": (0.4, 0.35, 0), "choeur": (0.3, 0.5, 0), "cymbale": (0.35, 0.35, 0), "cuivres": (0.36, 0.35, 0), "tuba": (0.25, 0.2, 0)}, {"duree": 2.6, "sombre": 0.55, "predelai": 0.02})
    return maitrise(mix, rms_cible_db=-19.0), p.boucle


EVENEMENTS2 = {
    "lettre": ("Lettre d'amour", lettre),
    "slow": ("Slow du bal", slow),
    "traque": ("Traque", traque),
    "trompes": ("Retour de chasse", trompes),
    "abysses": ("Abysses", abysses),
    "canular": ("Canular", canular),
    "oeufs": ("Chasse aux œufs", oeufs),
    "carillon": ("Carillon de printemps", carillon),
    "sous-bois": ("Sous-bois", sous_bois),
    "pique-nique": ("Pique-nique", pique_nique),
    "minuit": ("Électro de minuit", minuit),
    "kiosque": ("Rock du kiosque", kiosque),
    "guinguette": ("Guinguette", guinguette),
    "pompiers": ("Bal des pompiers", pompiers),
    "bouquet": ("Bouquet final", bouquet),
    "citrouilles": ("Citrouilles", citrouilles),
    "cimetiere": ("Cimetière", cimetiere),
    "chauves-souris": ("Chauves-souris", chauves_souris),
    "lettres": ("Lettres du front", lettres),
    "aube": ("Aube de la paix", aube),
    "traineau": ("Traîneau", traineau),
    "village": ("Village sous la neige", village),
    "campagne": ("Campagne électorale", campagne),
    "depouillement": ("Dépouillement", depouillement),
    "couvre-feu": ("Couvre-feu", couvre_feu),
    "loi-martiale": ("Loi martiale", loi_martiale),
}
