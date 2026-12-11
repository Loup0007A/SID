"""
Harmonie enrichie (Lot 118) : appliquée à tous les morceaux, sans toucher aux
mélodies.

1. Réharmonisation, mesure par mesure, quand la mélodie le permet (ses notes
   sur les temps forts ou longues restent des notes de l'accord) :
   dominantes secondaires (V7 de l'accord suivant), substitution tritonique
   (sous-dominante à la quarte augmentée), dominante « par la porte de
   derrière » (bVII7), accords d'emprunt (iv mineur en majeur, bVI),
   sixte napolitaine (bII en mineur), retard 7sus4 avant la dominante,
   cadence rompue vers bVI.
2. Clichés de ligne sur un accord répété : i, i(maj7), i7, i6 en mineur ;
   I, Imaj7, I6 en majeur (une voix intérieure qui descend par demi-tons).
3. Couleurs : septièmes, neuvièmes, onzièmes, treizièmes, b9 et #9 sur les
   dominantes qui vont vers un accord mineur ; voicings sans fondamentale
   (la basse la joue) enchaînés au plus près (chaque voix bouge le moins
   possible).
4. Contre-chant sur les notes-guides (tierces et septièmes), avec retards
   (la note de l'accord précédent tenue, puis résolue d'un degré vers le bas).

Toutes les substitutions gardent une quinte juste au-dessus de la basse :
les lignes de basse des morceaux, qui jouent souvent la quinte, restent justes.

Entrées : `prepare()` (appelée par `verifie()`, ou avant d'écrire une mélodie
par motifs) et `ornements()` (appelée par `mixe()`).
"""

from __future__ import annotations

import itertools
from dataclasses import dataclass, field

import numpy as np

from morceaux import Accord, pc

# ---------------------------------------------------------------------------
# Qualités d'accords (intervalles depuis la fondamentale).
# ---------------------------------------------------------------------------

QUALITES: dict[str, tuple[int, ...]] = {
    "maj7": (0, 4, 7, 11),
    "7": (0, 4, 7, 10),
    "m7": (0, 3, 7, 10),
    "mmaj7": (0, 3, 7, 11),
    "6": (0, 4, 7, 9),
    "m6": (0, 3, 7, 9),
    "7sus4": (0, 5, 7, 10),
    "m7b5": (0, 3, 6, 10),
    "dim7": (0, 3, 6, 9),
    "maj": (0, 4, 7),
    "min": (0, 3, 7),
    "sus4": (0, 5, 7),
    "sus2": (0, 2, 7),
    "dim": (0, 3, 6),
    "aug": (0, 4, 8),
}
FAMILLE = {
    "maj7": "maj", "6": "maj", "maj": "maj", "sus2": "maj",
    "m7": "min", "mmaj7": "min", "m6": "min", "min": "min",
    "7": "dom", "7sus4": "dom", "sus4": "dom",
    "m7b5": "dim", "dim7": "dim", "dim": "dim", "aug": "aug",
}
# Tensions admises (notes qu'une mélodie peut tenir sur l'accord).
TENSIONS = {"maj": {2, 9, 11}, "min": {2, 5, 9, 10}, "dom": {1, 2, 3, 9}, "dim": {2, 5}, "aug": {2, 10}}


def analyse(acc: Accord) -> tuple[int, str]:
    """Fondamentale (classe de hauteur) et qualité d'un accord. La basse est
    préférée comme fondamentale ; les tensions admises expliquent les notes
    en trop ; une quinte absente coûte peu."""
    connu = getattr(acc, "qualite", None)
    if connu:
        return connu
    notes = {acc.basse % 12} | {n % 12 for n in acc.voix}
    meilleur = (-99.0, acc.basse % 12, "maj")
    for r in notes:
        rel = {(n - r) % 12 for n in notes}
        for q, t in QUALITES.items():
            ts = set(t)
            manque = ts - rel
            inexpliquees = rel - ts - TENSIONS[FAMILLE[q]]
            score = 3 * len(ts & rel) - sum(0.5 if x == 7 else 2 for x in manque) - 1.5 * len(inexpliquees) + (1.5 if r == acc.basse % 12 else 0) + 0.05 * len(ts)
            if score > meilleur[0]:
                meilleur = (score, r, q)
    return meilleur[1], meilleur[2]


def tons_accord(r: int, q: str) -> set[int]:
    return {(r + i) % 12 for i in QUALITES[q]}


def fabrique(r: int, q: str, basse_ref: int, voix_ref: list[int], extra: set[int] | None = None) -> Accord:
    """Un accord neuf : basse près de l'ancienne, voix provisoires (revoicées ensuite)."""
    basse = min((n for n in range(24, 52) if n % 12 == r), key=lambda n: (abs(n - basse_ref), n))
    centre = int(np.mean(voix_ref)) if voix_ref else 60
    voix = sorted(min((n for n in range(centre - 8, centre + 10) if n % 12 == t), key=lambda n: abs(n - centre)) for t in tons_accord(r, q) if t != r)
    permises = tons_accord(r, q) | {(r + i) % 12 for i in TENSIONS[FAMILLE[q]]} | (extra or set())
    acc = Accord(basse, voix, permises)
    acc.qualite = (r, q)
    return acc


# ---------------------------------------------------------------------------
# Réglages par morceau.
# ---------------------------------------------------------------------------


@dataclass
class Style:
    """couleur : jazz, pop, classique, modal, sombre, folk, simple."""

    couleur: str = "pop"
    densite: float = 0.4
    subs: frozenset = frozenset({"secdom", "emprunt", "susp", "deceptif", "napo"})
    cliche: bool = True
    gele: set = field(default_factory=set)
    ton: tuple[int, str] | None = None
    # Contre-chant : (instrument, bas, haut, depuis la mesure, écart en dB sous la partie la plus forte, vélocité)
    contrechant: tuple | None = None


JAZZ = frozenset({"secdom", "triton", "emprunt", "backdoor", "susp", "deceptif", "napo"})
POP = frozenset({"secdom", "emprunt", "backdoor", "susp", "deceptif", "napo"})
CLASSIQUE = frozenset({"secdom", "emprunt", "susp", "napo", "deceptif"})
SOMBRE = frozenset({"secdom", "napo", "triton", "susp"})
MODAL = frozenset({"emprunt", "susp", "napo"})

STYLES: dict[str, Style] = {
    # Ambiances
    "filature": Style("jazz", 0.5, JAZZ, contrechant=("vibraphone", 57, 72, 9, 11, 0.45)),
    "planque": Style("jazz", 0.45, JAZZ, contrechant=("rhodes", 58, 72, 5, 11, 0.45)),
    "bossa": Style("jazz", 0.45, JAZZ, contrechant=("flute_basse", 57, 72, 9, 11, 0.45)),
    "brume": Style("modal", 0.35, MODAL, contrechant=("cordes", 57, 71, 5, 11, 0.4)),
    # Tension
    "infiltration": Style("sombre", 0.4, SOMBRE, gele={9}, contrechant=("cordes", 55, 69, 9, 11, 0.4)),
    "neon": Style("pop", 0.35, POP, cliche=True, contrechant=("nappe", 57, 72, 9, 11, 0.4)),
    "assaut": Style("sombre", 0.35, SOMBRE, gele={9}, contrechant=("cor", 55, 69, 5, 11, 0.5)),
    "rebours": Style("sombre", 0.4, SOMBRE, contrechant=("cordes", 55, 69, 9, 11, 0.4)),
    "chambre": Style("sombre", 0.4, SOMBRE, contrechant=("cor", 52, 67, 5, 11, 0.45)),
    "recap": Style("classique", 0.35, CLASSIQUE, contrechant=("cor", 55, 69, 9, 11, 0.45)),
    "couvre-feu": Style("sombre", 0.35, SOMBRE, contrechant=("cordes", 55, 69, 9, 11, 0.4)),
    "loi-martiale": Style("sombre", 0.35, SOMBRE, contrechant=("cordes", 62, 76, 5, 11, 0.4)),
    # Jeux
    "jeux": Style("simple", 0.3, POP, contrechant=("carre_doux", 60, 74, 9, 11, 0.4)),
    "poursuite": Style("simple", 0.2, frozenset({"secdom", "susp"})),
    # Noël
    "veillee": Style("classique", 0.35, CLASSIQUE, contrechant=("cordes", 57, 72, 17, 11, 0.4)),
    "neige": Style("classique", 0.35, CLASSIQUE, contrechant=("cordes", 55, 69, 9, 11, 0.4)),
    "traineau": Style("jazz", 0.45, JAZZ, contrechant=("clarinette", 58, 72, 9, 11, 0.45)),
    "village": Style("classique", 0.4, CLASSIQUE, contrechant=("cor", 55, 69, 5, 11, 0.4)),
    # Saint-Valentin
    "roseraie": Style("jazz", 0.5, JAZZ, contrechant=("cordes", 58, 72, 5, 11, 0.4)),
    "lettre": Style("pop", 0.4, POP, contrechant=("clarinette", 55, 69, 9, 11, 0.45)),
    "slow": Style("pop", 0.45, POP, contrechant=("vibraphone", 60, 74, 5, 11, 0.45)),
    # Grande Chasse
    "brasombre": Style("classique", 0.35, CLASSIQUE, gele={9, 17}, contrechant=("cordes", 55, 69, 9, 11, 0.4)),
    "traque": Style("modal", 0.35, SOMBRE, contrechant=("cor", 54, 67, 9, 11, 0.45)),
    "trompes": Style("classique", 0.35, CLASSIQUE, contrechant=("cordes", 62, 76, 9, 11, 0.4)),
    # Poisson d'avril
    "farce": Style("jazz", 0.4, JAZZ, contrechant=("clarinette", 55, 69, 9, 11, 0.45)),
    "abysses": Style("modal", 0.4, MODAL, contrechant=("cordes", 58, 72, 5, 11, 0.4)),
    "canular": Style("jazz", 0.45, JAZZ, contrechant=("clarinette", 55, 69, 5, 11, 0.4)),
    # Pâques
    "cloches": Style("pop", 0.4, POP, contrechant=("clarinette", 57, 71, 9, 11, 0.4)),
    "oeufs": Style("pop", 0.4, POP, contrechant=("cor", 55, 69, 9, 11, 0.4)),
    "carillon": Style("classique", 0.35, CLASSIQUE, contrechant=("cordes", 55, 69, 5, 11, 0.4)),
    # 1er mai
    "muguet": Style("folk", 0.4, POP, contrechant=("cordes", 57, 71, 9, 11, 0.4)),
    "sous-bois": Style("modal", 0.35, MODAL, contrechant=("cor", 56, 70, 5, 11, 0.4)),
    "pique-nique": Style("folk", 0.35, POP, contrechant=("accordeon", 57, 71, 9, 11, 0.4)),
    # Fête de la musique
    "scene": Style("jazz", 0.4, JAZZ, contrechant=("orgue", 59, 72, 9, 11, 0.4)),
    "minuit": Style("modal", 0.35, MODAL, contrechant=("rhodes", 60, 74, 9, 11, 0.45)),
    "kiosque": Style("simple", 0.3, POP),
    "guinguette": Style("jazz", 0.45, JAZZ, contrechant=("clarinette", 55, 69, 9, 11, 0.45)),
    # 14 juillet
    "defile": Style("classique", 0.35, CLASSIQUE, contrechant=("cor", 55, 69, 9, 11, 0.45)),
    "pompiers": Style("pop", 0.35, POP, contrechant=("clarinette", 55, 69, 5, 11, 0.4)),
    "bouquet": Style("classique", 0.4, CLASSIQUE, contrechant=("cor", 55, 69, 5, 11, 0.45)),
    # Halloween
    "manoir": Style("sombre", 0.35, SOMBRE, contrechant=("cordes", 55, 69, 17, 11, 0.4)),
    "citrouilles": Style("jazz", 0.45, JAZZ, contrechant=("clarinette", 55, 69, 9, 11, 0.45)),
    "cimetiere": Style("sombre", 0.4, SOMBRE, contrechant=("cordes", 55, 69, 3, 11, 0.4)),
    "chauves-souris": Style("simple", 0.3, frozenset({"secdom", "napo"}), contrechant=("carre_doux", 64, 79, 9, 11, 0.4)),
    # 11 novembre
    "bleuets": Style("classique", 0.35, CLASSIQUE, gele={9, 10}, contrechant=("cordes", 57, 71, 5, 11, 0.4)),
    "lettres": Style("classique", 0.4, CLASSIQUE, contrechant=("cordes", 62, 76, 5, 11, 0.4)),
    "aube": Style("pop", 0.4, POP, contrechant=("clarinette", 57, 71, 5, 11, 0.4)),
    # Élection
    "proclamation": Style("classique", 0.35, CLASSIQUE, contrechant=("cor", 55, 69, 9, 11, 0.45)),
    "campagne": Style("pop", 0.35, POP, contrechant=("cor", 57, 71, 9, 11, 0.4)),
    "depouillement": Style("sombre", 0.4, SOMBRE, contrechant=("cordes", 55, 69, 9, 11, 0.4)),
}

# ---------------------------------------------------------------------------
# Réharmonisation.
# ---------------------------------------------------------------------------


def _notes_par_mesure(notes, n_mesures: int, tpm: int) -> list[list[tuple[float, float, int]]]:
    """Pour chaque mesure : (position, durée dans la mesure, note), notes tenues depuis la mesure d'avant comprises."""
    par = [[] for _ in range(n_mesures)]
    for m, pos, d, n, *_ in notes:
        debut = (m - 1) * tpm + pos
        fin = debut + d
        for k in range(int(debut // tpm), min(n_mesures, int(np.ceil(fin / tpm - 1e-9)))):
            a = max(debut, k * tpm) - k * tpm
            b = min(fin, (k + 1) * tpm) - k * tpm
            if b - a > 1e-6:
                par[k].append((a, b - a if debut >= k * tpm else d, n))
    return par


def _forts(tpm: int) -> tuple[set, float]:
    return ({0.0, 2.0} if tpm == 4 else {0.0, 3.0} if tpm == 6 else {0.0}), (1.99 if tpm == 6 else 0.99)


def convient(acc: Accord, notes_mesure, tpm: int) -> bool:
    """La mélodie de la mesure tient-elle sur cet accord ?"""
    forts, longue = _forts(tpm)
    r, q = analyse(acc)
    tons = tons_accord(r, q)
    for pos, d, n in notes_mesure:
        x = n % 12
        if pos in forts or d >= longue:
            if x not in acc.permises:
                return False
        elif d >= 0.5 and x not in acc.permises and any((x - t) % 12 in (1, 11) for t in tons):
            return False
    return True


def _cle(an) -> tuple[int, str]:
    return an[0], FAMILLE[an[1]]


def _candidats(i: int, A: list[Accord], an, ton: tuple[int, str], style: Style) -> list[tuple[int, str]]:
    """Substitutions possibles pour la mesure i, des plus colorées aux plus sages
    (pas de simple substitut diatonique : seulement des accords plus rares)."""
    n = len(A)
    r, q = an[i]
    rn, qn = an[(i + 1) % n]
    rp = an[i - 1][0]
    tonique, mode = ton
    kinds = style.subs
    fam, fam_n = FAMILLE[q], FAMILLE[qn]
    deg = (r - tonique) % 12
    out: list[tuple[int, str]] = []
    dom_suiv = (rn + 7) % 12
    # Dominante secondaire de l'accord suivant, sa substitution tritonique, et le ii avant une dominante.
    if "secdom" in kinds and dom_suiv != r:
        out.append((dom_suiv, "7"))
    if "triton" in kinds and dom_suiv != r and (dom_suiv + 6) % 12 != r:
        out.append(((dom_suiv + 6) % 12, "7"))
    if "secdom" in kinds and fam_n == "dom" and (rn + 7) % 12 != r:
        out.append(((rn + 7) % 12, "m7"))
    # La dominante elle-même : tritonique, porte de derrière, retard sus4.
    if fam == "dom" and (r - rn) % 12 == 7:
        if "triton" in kinds:
            out.append(((r + 6) % 12, "7"))
        if "backdoor" in kinds and mode == "maj" and rn == tonique:
            out.append(((tonique + 10) % 12, "7"))
        if "susp" in kinds and q != "7sus4":
            out.append((r, "7sus4"))
    if "emprunt" in kinds:
        if mode == "maj":
            if fam == "maj" and deg == 5:
                out += [(r, "m6"), (r, "min")]
            if fam == "min" and deg == 9:
                out.append(((tonique + 8) % 12, "maj7"))
            if fam == "dom" and deg == 7:
                out.append(((tonique + 7) % 12, "m7"))
            if fam == "maj" and deg == 0 and i > 0:
                out += [((tonique + 8) % 12, "maj7"), ((tonique + 3) % 12, "maj7")]
        else:
            if fam == "min" and deg == 7:
                out.append((r, "7"))
            if fam == "min" and deg == 5:
                out.append(((tonique + 5) % 12, "7"))
            if fam == "maj" and deg == 8 and rn == (tonique + 7) % 12:
                out.append((r, "7"))
    if mode == "min" and deg in (5, 2) and rn == (tonique + 7) % 12 and "napo" in kinds:
        out.append(((tonique + 1) % 12, "maj7"))
    if fam == "maj" and r == tonique and rp == (tonique + 7) % 12 and "deceptif" in kinds:
        out.append(((tonique + 8) % 12, "maj7"))
    vus, propres = set(), []
    for c in out:
        if c not in vus and c != (r, q):
            vus.add(c)
            propres.append(c)
    return propres


def _cliches(A: list[Accord], an, notes_m, tpm: int) -> None:
    """Sur un accord tenu plusieurs mesures, une voix intérieure descend par demi-tons."""
    n = len(A)
    i = 0
    while i < n:
        j = i
        while j + 1 < n and an[j + 1] == an[i]:
            j += 1
        long_ = j - i + 1
        r, q = an[i]
        fam = FAMILLE[q]
        if long_ >= 2 and fam in ("min", "maj") and q not in ("sus2",):
            suite = ["min", "mmaj7", "m7", "m6"] if fam == "min" else ["maj", "maj7", "6", "maj7"]
            for k in range(1, long_):
                nq = suite[k % 4]
                nouveau = fabrique(r, nq, A[i + k].basse, A[i + k].voix, A[i + k].permises)
                if convient(nouveau, notes_m[i + k], tpm):
                    A[i + k] = nouveau
        i = j + 1


# ---------------------------------------------------------------------------
# Couleurs et enchaînement des voix.
# ---------------------------------------------------------------------------


def _extensions(r: int, q: str, couleur: str, suivant_mineur: bool) -> list[int]:
    fam = FAMILLE[q]
    t = set(QUALITES[q])
    if couleur == "simple":
        return [10] if fam == "dom" and 10 not in t else []
    if fam == "maj":
        base = {"jazz": [11, 2], "pop": [11, 2], "modal": [2, 11, 6], "sombre": [11, 2], "classique": [2], "folk": [2]}[couleur]
        if 9 in t:
            base = [2]
        return [x for x in base if x not in t]
    if fam == "min":
        base = {"jazz": [10, 2], "pop": [10, 2], "modal": [10, 2, 5], "sombre": [2, 10], "classique": [10], "folk": [10]}[couleur]
        if 9 in t or 11 in t:
            base = [2]
        return [x for x in base if x not in t]
    if fam == "dom":
        if q == "7sus4" or q == "sus4":
            return [x for x in (10, 2) if x not in t]
        alt = [1, 3] if couleur in ("sombre", "jazz") else [1]
        if suivant_mineur:
            return alt[:2] if couleur in ("sombre", "jazz") else [1]
        return {"jazz": [2, 9], "pop": [2], "modal": [2], "sombre": [1], "classique": [2], "folk": []}[couleur]
    if q == "m7b5":
        return [5]
    return []


def _voicing(r: int, q: str, exts: list[int], nv: int, centre: float, precedent: list[int] | None, avec_fond: bool) -> list[int]:
    t = QUALITES[q]
    ordre = [x for x in t if x not in (0, 7)] + exts + ([7] if 7 in t else []) + ([0] if avec_fond else [])
    if 7 not in t and 0 not in ordre:
        ordre.append(0)
    vus: list[int] = []
    for x in ordre:
        if x % 12 not in vus:
            vus.append(x % 12)
    classes = [(r + x) % 12 for x in vus[:nv]]
    options = [[n for n in range(int(centre) - 9, int(centre) + 11) if n % 12 == c] for c in classes]
    meilleur, cout_min = None, 1e9
    domin = FAMILLE[q] == "dom"
    for combo in itertools.product(*options):
        v = sorted(combo)
        if len(set(v)) < len(v) or v[-1] - v[0] > 19:
            continue
        ecarts = [b - a for a, b in zip(v, v[1:])]
        if any(e == 1 for e in ecarts) and not domin:
            continue
        if sum(1 for e in ecarts if e == 1) > 1:
            continue
        cout = abs(np.mean(v) - centre) * 0.35 + sum(e > 9 for e in ecarts) * 2
        if precedent:
            pv = sorted(precedent)
            cout += sum(min(abs(x - y) for y in pv) for x in v) * 0.8
        if cout < cout_min:
            meilleur, cout_min = v, cout
    return meilleur or sorted(min(o, key=lambda n: abs(n - centre)) for o in options)


def colore(A: list[Accord], notes_m, tpm: int, style: Style) -> None:
    """Ajoute septièmes et tensions, et enchaîne les voicings au plus près."""
    precedent = None
    for i, acc in enumerate(A):
        r, q = analyse(acc)
        rn, qn = analyse(A[(i + 1) % len(A)])
        exts = _extensions(r, q, style.couleur, FAMILLE[qn] == "min" and (r - rn) % 12 == 7)
        # Pas de tension à un demi-ton d'une note tenue de la mélodie.
        tenues = {n % 12 for _, d, n in notes_m[i] if d >= 0.5}
        exts = [x for x in exts if not any(((r + x) - t) % 12 in (1, 11) for t in tenues)]
        nv = 3 if style.couleur == "simple" else min(5, max(4, len(acc.voix)))
        centre = float(np.mean(acc.voix)) if acc.voix else 62.0
        voix = _voicing(r, q, exts, nv, centre, precedent, avec_fond=style.couleur in ("classique", "simple", "folk"))
        permises = acc.permises | tons_accord(r, q) | {(r + x) % 12 for x in exts}
        A[i] = Accord(acc.basse, voix, permises)
        A[i].qualite = (r, q)
        precedent = voix


def reharmonise(A: list[Accord], notes, tpm: int, style: Style, graine: int) -> int:
    """Substitutions là où la mélodie le permet ; rend le nombre de mesures changées."""
    n = len(A)
    an = [analyse(a) for a in A]
    ton = style.ton or (an[0][0], "min" if FAMILLE[an[0][1]] == "min" else "maj")
    notes_m = _notes_par_mesure(notes, n, tpm)
    rng = np.random.default_rng(graine)
    gele = {1} | {m for m in range(1, n + 1) if (m - 1) % 8 == 0} | style.gele
    origine = list(an)
    changees = 0
    derniere = -9
    for i in range(n):
        # Jamais deux mesures de suite : l'harmonie d'origine reste la charpente.
        if (i + 1) in gele or i - derniere < 2:
            continue
        densite = min(0.9, (style.densite + 0.15) * (1.3 if i >= n // 2 else 1.0) * (1.0 if notes else 0.75))
        if rng.random() > densite:
            continue
        for r, q in _candidats(i, A, origine, ton, style):
            nouveau = fabrique(r, q, A[i].basse, A[i].voix)
            if convient(nouveau, notes_m[i], tpm):
                A[i] = nouveau
                an[i] = (r, q)
                changees += 1
                derniere = i
                break
    if style.cliche:
        _cliches(A, an, notes_m, tpm)
    colore(A, notes_m, tpm, style)
    return changees


# ---------------------------------------------------------------------------
# Contre-chant sur les notes-guides, avec retards.
# ---------------------------------------------------------------------------


def contrechant(A: list[Accord], notes, tpm: int, bas: int, haut: int, depuis: int) -> list[tuple[int, float, float, int]]:
    n = len(A)
    notes_m = _notes_par_mesure(notes, n, tpm)
    ligne: list[tuple[int, float, float, int]] = []
    prec = None
    retard = 3.0 if tpm == 6 else 1.0
    moitie = 3.0 if tpm == 6 else tpm / 2 if tpm == 4 else 2.0
    for m in range(depuis, n + 1):
        acc = A[m - 1]
        r, q = analyse(acc)
        t = QUALITES[q]
        guides = {(r + x) % 12 for x in t if x not in (0, 7)}
        tenues = {nn % 12 for _, d, nn in notes_m[m - 1] if d >= 0.5}
        cands = [x for x in range(bas, haut + 1) if x % 12 in guides and not any((x - y) % 12 in (1, 11) for y in tenues)]
        if not cands:
            prec = None
            continue
        if prec is None:
            cible = min(cands, key=lambda x: abs(x - (bas + haut) / 2))
        else:
            cible = min(cands, key=lambda x: (abs(x - prec), x))
        tons = tons_accord(r, q)
        if prec is not None and 1 <= prec - cible <= 2 and prec % 12 not in tons and prec % 12 not in tenues:
            ligne.append((m, 0.0, retard, prec))
            ligne.append((m, retard, tpm - retard, cible))
            prec = cible
            continue
        autres = [x for x in cands if x != cible and abs(x - cible) <= 4]
        if autres and m % 2 == 0:
            second = min(autres, key=lambda x: abs(x - cible))
            ligne.append((m, 0.0, moitie, cible))
            ligne.append((m, moitie, tpm - moitie, second))
            prec = second
        else:
            ligne.append((m, 0.0, float(tpm), cible))
            prec = cible
    return ligne


# ---------------------------------------------------------------------------
# Points d'entrée.
# ---------------------------------------------------------------------------

_DEJA: list[list] = []
CONTEXTE: dict = {}


def prepare(nom: str, A: list[Accord], notes, tpm: int) -> None:
    """Réharmonise (une seule fois par liste d'accords) et retient le morceau pour le contre-chant."""
    style = STYLES.get(nom)
    if style is None:
        raise KeyError(f"pas de style d'harmonie pour « {nom} »")
    if not any(x is A for x in _DEJA):
        _DEJA.append(A)
        graine = sum(map(ord, nom))
        changees = reharmonise(A, notes, tpm, style, graine)
        print(f"  [{nom}] {changees} mesure(s) réharmonisée(s)")
    CONTEXTE.clear()
    CONTEXTE.update(nom=nom, A=list(A), notes=list(notes), tpm=tpm, style=style)


def _instrument(nom: str):
    from synthe import accordeon, carre, choeur, clarinette, cor, cordes, flute, nappe, orgue, piano_electrique, vibraphone

    return {
        "cordes": lambda f, d, v: cordes(f, d, v, attaque=0.35, relache=0.6, brillance=2400),
        "cor": cor,
        "clarinette": clarinette,
        "flute_basse": flute,
        "vibraphone": lambda f, d, v: vibraphone(f, d, v, trem=4.5),
        "rhodes": piano_electrique,
        "nappe": lambda f, d, v: nappe(f, d, v, ouverture=1500, attaque=0.3, relache=0.8),
        "orgue": orgue,
        "accordeon": accordeon,
        "carre_doux": lambda f, d, v: carre(f, d, v * 0.8, largeur=0.5),
        "choeur": lambda f, d, v: choeur(f, d, v, voyelle="ou"),
    }[nom]


def ornements(p, reglages: dict) -> dict:
    """Ajoute le contre-chant du morceau en cours (s'il en a un) ; rend les réglages de mixage complétés."""
    if not CONTEXTE or CONTEXTE["style"].contrechant is None:
        return reglages
    instr_nom, bas, haut, depuis, ecart_db, vel = CONTEXTE["style"].contrechant
    A, notes, tpm = CONTEXTE["A"], CONTEXTE["notes"], CONTEXTE["tpm"]
    if depuis > len(A):
        return reglages
    instr = _instrument(instr_nom)
    b = p.sec(1)
    for m, pos, d, n in contrechant(A, notes, tpm, bas, haut, depuis):
        p.joue("contrechant", instr(440.0 * 2 ** ((n - 69) / 12), d * b * 0.97, p.vel(vel, 0.04)), m, pos, pan=-0.3, humain=0.003)
    CONTEXTE.clear()
    # Niveau : `ecart_db` sous la partie la plus forte du morceau, mesuré là où le contre-chant joue.
    c = p.table.pistes.get("contrechant")
    if c is None:
        return reglages
    actif = np.abs(c).max(axis=0) > 1e-4
    rc = float(np.sqrt((c[:, actif] ** 2).mean())) if actif.any() else 0.0
    ref = max(float(np.sqrt(((x * reglages.get(k, (1.0, 0, 0))[0]) ** 2).mean())) for k, x in p.table.pistes.items() if k != "contrechant")
    gain = ref * 10 ** (-ecart_db / 20) / rc if rc > 0 else 0.0
    return {**reglages, "contrechant": (gain, 0.45, 0.1)}
