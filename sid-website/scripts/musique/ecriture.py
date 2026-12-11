"""
Aides d'écriture (Lot 117) : mélodie par motifs posés sur les accords, et
rythmes notés en grilles (« x...x...x...x... »).

La mélodie : chaque mesure reprend un motif (positions, durées, pas dans la
gamme) à partir d'une note d'appui prise dans l'accord, la plus proche de la
précédente. Les notes sur un temps fort, ou longues, sont ramenées sur une
note permise de l'accord : `verifie()` n'a rien à redire.
"""

from __future__ import annotations

from typing import Callable

from morceaux import Accord, Partition, pc

Motif = list[tuple[float, float, int]]


def _dans_gamme(n: int, gamme: set[int]) -> int:
    for d in (0, -1, 1, -2, 2):
        if (n + d) % 12 in gamme:
            return n + d
    return n


def pas_gamme(n: int, k: int, gamme: set[int]) -> int:
    """Monte (ou descend) de k degrés dans la gamme."""
    n = _dans_gamme(n, gamme)
    s = 1 if k > 0 else -1
    for _ in range(abs(k)):
        n += s
        while n % 12 not in gamme:
            n += s
    return n


def vers_accord(n: int, permises: set[int]) -> int:
    for d in (0, 1, -1, 2, -2, 3, -3, 4, -4):
        if (n + d) % 12 in permises:
            return n + d
    return n


def gamme_mesure(gamme: set[int], acc: Accord) -> set[int]:
    """La gamme de la mesure : les notes de l'accord remplacent leurs voisines à un demi-ton."""
    tons = pc(acc.basse, *acc.voix)
    g = {x for x in gamme if x in acc.permises or not any((x - t) % 12 in (1, 11) for t in tons)}
    return g | tons


def notes_sures(acc: Accord) -> set[int]:
    """Notes permises qui ne frottent pas (demi-ton) contre une voix de l'accord."""
    tons = pc(*acc.voix)
    sures = {x for x in acc.permises if not any((x - t) % 12 in (1, 11) for t in tons if t != x)}
    return sures or acc.permises


def melodie(
    A: list[Accord],
    gamme: set[int],
    motifs: dict[str, Motif],
    plan: list,
    depart: int,
    bas: int,
    haut: int,
    tpm: int = 4,
    nom: str | None = None,
) -> list[tuple[int, float, float, int]]:
    """plan : un élément par mesure, nom de motif, (nom, décalage en demi-tons de l'appui) ou None (silence).
    `nom` : l'harmonie du morceau est d'abord enrichie (harmonie.prepare), la mélodie suit les nouveaux accords."""
    if nom:
        from harmonie import prepare

        prepare(nom, A, [], tpm)
    forts = {0.0, 2.0} if tpm == 4 else {0.0, 3.0} if tpm == 6 else {0.0}
    longue = 1.99 if tpm == 6 else 0.99
    notes = []
    appui = depart
    for m, item in enumerate(plan, 1):
        if item is None:
            continue
        motif, decal = (item, 0) if isinstance(item, str) else item
        acc = A[m - 1]
        tons = [n for n in range(bas, haut + 1) if n % 12 in pc(acc.basse, *acc.voix)]
        cible = appui + decal
        appui = min(tons, key=lambda n: (abs(n - cible), n))
        g = gamme_mesure(gamme, acc)
        for pos, d, k in motifs[motif]:
            n = pas_gamme(appui, k, g) if k else appui
            if float(pos) in forts or d >= longue:
                n = vers_accord(n, notes_sures(acc))
            while n > haut + 3:
                n -= 12
            while n < bas - 3:
                n += 12
            notes.append((m, float(pos), d, n))
    return notes


def grille(p: Partition, m: int, motif: str, pas: float, frappe: Callable[[float, float], None], decalage: float = 0.0) -> None:
    """Joue une grille : X fort, x normal, o léger, . silence ; `pas` en temps par case."""
    forces = {"X": 1.0, "x": 0.75, "o": 0.4}
    for i, c in enumerate(motif.replace(" ", "")):
        if c in forces:
            frappe(decalage + i * pas, forces[c])


def accord(basse: int, voix: list[int], *extra: int) -> Accord:
    """Accord dont les notes permises sont ses notes et les extensions données."""
    return Accord(basse, voix, pc(basse, *voix, *extra))
