"""
Phrasé lié (Lot 121) : les notes des instruments qui savent lier (violon,
saxo, flûte, cuivres, cordes, chœur…) sont gardées en attente par
`Partition.joue`, puis rendues ensemble, piste par piste, quand on lit les
pistes. On sait alors quelle note suit laquelle :

- une note qui enchaîne sur la précédente (sans silence) lui est liée : elle
  part de sa hauteur et y glisse, sans nouvelle attaque, et la précédente
  tient jusqu'à elle puis s'éteint vite ;
- dans une piste d'accords (nappe de cordes, chœur), chaque voix rejoint la
  note la plus proche de l'accord suivant : les accords passent de l'un à
  l'autre au lieu de regonfler ;
- une note répétée reste attaquée (coup de langue, coup d'archet), sauf dans
  une piste d'accords, où elle est tenue.
"""

from __future__ import annotations

import math
from collections import defaultdict

from nuances import expression, vivifie
from synthe import alea, ech, rejoue

GROUPE = 0.04


def _duree(r: dict) -> float:
    return float(r["args"][1] if len(r["args"]) >= 2 else r["kw"]["duree"])


def _relie(notes: list[dict]) -> None:
    for a in notes:
        a["f"] = float(a["r"]["args"][0])
        a["d"] = _duree(a["r"])
        a["fin"] = a["t"] + a["d"]
    groupes: list[list[dict]] = []
    for a in notes:
        if groupes and a["t"] - groupes[-1][0]["t"] < GROUPE:
            groupes[-1].append(a)
        else:
            groupes.append([a])
    accords = any(len(g) > 1 for g in groupes)
    limite = 7 if accords else 9
    facteur = min(1.15, max(0.7, 0.5 + 0.5 * expression()))
    h = alea()
    vues: list[dict] = []
    for g in groupes:
        t0 = g[0]["t"]
        avant = [b for b in vues if "suite" not in b and t0 - b["t"] >= 0.2 and b["d"] >= 0.18 and -0.08 <= t0 - b["fin"] <= max(0.1, 0.15 * b["d"])]
        vues.extend(g)
        if not avant:
            continue
        r = g[0]["r"]
        if h.random() >= r["liaison"] * facteur:
            continue
        paires = sorted((abs(12 * math.log2(a["f"] / b["f"])), i, k) for i, a in enumerate(g) for k, b in enumerate(avant))
        prises_a, prises_b = set(), set()
        for ecart, i, k in paires:
            if ecart > limite or i in prises_a or k in prises_b:
                continue
            if ecart < 0.05 and not accords:
                continue
            a, b = g[i], avant[k]
            prises_a.add(i)
            prises_b.add(k)
            b["suite"] = a
            a["prec"] = b
            if ecart < 0.05:
                a["glisse"] = 0.0
            else:
                lo, hi = r["port_ms"] if h.random() < r["portamento"] else r["lie_ms"]
                a["glisse"] = h.uniform(lo, hi) / 1000


def rend(p) -> None:
    """Rend les notes en attente de la partition `p` sur sa table."""
    attente, p.attente = p.attente, []
    if not attente:
        return
    par_piste: dict[str, list[dict]] = defaultdict(list)
    for a in attente:
        par_piste[a["piste"]].append(a)
    for piste, notes in par_piste.items():
        notes.sort(key=lambda a: a["t"])
        _relie(notes)
        for a in notes:
            prec, suite = a.get("prec"), a.get("suite")
            if prec is None and suite is None:
                son = a["r"]["son"]
            else:
                # La note tient jusqu'à la suivante, qui reprend sa phase : fondu sans creux.
                duree = suite["t"] - a["t"] if suite is not None else None
                son, ph, f_fin = rejoue(
                    a["r"],
                    prec.get("f_fin", prec["f"]) if prec is not None else None,
                    a.get("glisse", 0.0),
                    suite["f"] if suite is not None else None,
                    suite.get("glisse", 0.0) if suite is not None else 0.0,
                    duree,
                    a.get("phase0", 0.0),
                )
                if suite is not None and f_fin is not None:
                    a["f_fin"] = f_fin
                if suite is not None and ph is not None:
                    k = ech(suite["t"]) - ech(a["t"])
                    if 0 <= k < len(ph):
                        suite["phase0"] = float(ph[k] % 1.0)
            p.table.pose(piste, vivifie(son, a["db"]), a["t"], a["pan"], a["gain"])
