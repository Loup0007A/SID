"""
Nuances (Lot 120) : chaque note posée par `Partition.joue` reçoit une petite
variation de force, comme sous les doigts d'un musicien.

- accent métrique : le premier temps appuyé, les contretemps allégés ;
- arc de phrase : la phrase monte, culmine aux deux tiers, puis retombe ;
- respiration de la boucle : un peu plus fort au milieu, plus doux aux
  bords (la couture reste propre, les deux bords ayant la même nuance) ;
- une note plus forte est aussi plus brillante ;
- une note longue et tenue enfle légèrement puis se retire.

L'ampleur dépend du morceau (`EXPRESSION`) : grande pour les morceaux
orchestraux ou acoustiques, réduite pour les morceaux électroniques, où la
régularité fait partie du style.
"""

from __future__ import annotations

import math
import zlib

import numpy as np

from synthe import _VIVANT, SR, lent, passe_bas, vivant

EXPRESSION = {
    # Orchestre, chorals, ballades : nuances larges.
    "brume": 1.3, "assaut": 1.15, "veillee": 1.3, "neige": 1.3, "village": 1.3,
    "lettre": 1.25, "slow": 1.3, "brasombre": 1.2, "abysses": 1.3, "cloches": 1.2,
    "carillon": 1.25, "muguet": 1.25, "sous-bois": 1.3, "bleuets": 1.35, "lettres": 1.3,
    "aube": 1.3, "proclamation": 1.2, "bouquet": 1.2, "declassifie": 1.2, "manoir": 1.2,
    "cimetiere": 1.25, "traque": 1.1,
    # Électronique : la machine reste régulière.
    "planque": 0.7, "infiltration": 0.6, "neon": 0.5, "rebours": 0.5, "chambre-forte": 0.6,
    "couvre-feu": 0.6, "salle-de-jeux": 0.45, "minuit": 0.45, "chauves-souris": 0.45,
    "depouillement": 0.6, "scene": 0.8,
}

_ETAT = {"expr": 1.0}


def debut(cle: str) -> None:
    """Appelé avant de rendre un morceau : même hasard à chaque rendu, ampleur du morceau."""
    vivant(zlib.crc32(cle.encode()) & 0xFFFF)
    _ETAT["expr"] = _VIVANT["expr"] = EXPRESSION.get(cle, 1.0)


def _accent(tpm: int, pos: float) -> float:
    entier = abs(pos - round(pos)) < 1e-6
    demi = abs(pos % 1 - 0.5) < 1e-6
    if pos < 1e-6:
        return 1.2
    if tpm == 6:
        return 0.6 if abs(pos - 3) < 1e-6 else -0.2 if entier else -1.0
    if tpm == 4 and abs(pos - 2) < 1e-6:
        return 0.5
    if entier:
        return 0.0
    return -0.7 if demi else -1.3


def _phrase(p) -> int:
    mesure_s = p.tpm * 60 / p.bpm
    for L in ((8, 4, 2) if mesure_s < 1.4 else (4, 2, 8)):
        if p.mesures % L == 0:
            return L
    return p.mesures


def nuance(p, mesure: int, pos: float, duree: float) -> float:
    """Écart de force en dB pour une note."""
    e = _ETAT["expr"]
    acc = _accent(p.tpm, pos) * (0.5 if duree > 1.5 else 1.0)
    L = _phrase(p)
    x = (((mesure - 1) % L) + pos / p.tpm) / L
    arc = 2.4 * (math.sin(math.pi * min(max(x, 0.0), 1.0) ** 1.4) - 0.6)
    t = p.t(mesure, pos)
    souffle = -1.0 * math.cos(2 * math.pi * t / p.boucle)
    return e * (acc + arc + souffle)


def _tenue(son: np.ndarray) -> bool:
    m = son if son.ndim == 1 else son.mean(axis=0)
    n = len(m)
    debut_ = np.sqrt((m[n // 10 : n // 3] ** 2).mean())
    fin = np.sqrt((m[n // 2 : 3 * n // 4] ** 2).mean())
    return debut_ > 0 and fin / debut_ > 0.4


def vivifie(son: np.ndarray, db: float) -> np.ndarray:
    """Applique la nuance : force, brillance, et souffle des notes tenues."""
    n = son.shape[-1]
    g = 10 ** (db / 20)
    k = 10 ** (0.6 * db / 20) - 1
    env = None
    if n > 0.9 * SR and _tenue(son):
        x = np.linspace(0, 1, n)
        e = min(_ETAT["expr"], 1.3)
        env = 1 + e * (0.07 * np.sin(np.pi * x) + 0.035 * lent(n, 0.5))
    if abs(k) < 0.01 and env is None:
        return son * g
    grave = passe_bas(son, 2200, 1)
    aigu = son - grave
    if env is None:
        return (grave + aigu * (1 + k)) * g
    return (grave * env + aigu * (1 + k) * env**2.5) * g
