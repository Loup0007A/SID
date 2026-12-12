"""
Synthétiseur des musiques du S.I.D.

Tout est calculé ici, note par note : pas d'échantillon ni de boucle venue
d'ailleurs. Les morceaux (morceaux.py) sont des compositions originales,
versées dans le domaine public (CC0, voir public/musique/LICENCE.txt).

Dépendances : numpy, scipy ; ffmpeg pour l'encodage (rendre.py).
"""

from __future__ import annotations

import functools
import json
from pathlib import Path

import numpy as np
from scipy import signal

import echantillons

SR = 44100
TAU = 2 * np.pi


def mtof(m: float) -> float:
    return 440.0 * 2 ** ((m - 69) / 12)


def temps(n: int) -> np.ndarray:
    return np.arange(n) / SR


def ech(sec: float) -> int:
    return max(1, int(round(sec * SR)))


def fondu(y: np.ndarray, attaque: float, fin: float, relache: float) -> np.ndarray:
    """Attaque linéaire, puis relâche (cosinus) à partir de `fin` secondes."""
    n = y.shape[-1]
    t = temps(n)
    e = np.ones(n)
    if attaque > 0:
        e = np.minimum(1.0, t / attaque)
    if relache > 0:
        r = np.clip((t - fin) / relache, 0, 1)
        e = e * (0.5 + 0.5 * np.cos(np.pi * r))
    return y * e


# Phrasé lié (Lot 121) : une note liée à la précédente part de sa hauteur et y
# glisse, sans nouvelle attaque ; une note suivie d'une note liée s'arrête vite.
# Posé par `rejoue` (appelé par phrase.py), lu par les instruments.
_LIE = {"de": None, "glisse": 0.0, "suite": False, "fondu": 0.03, "phase0": 0.0, "ph": None, "vers": None, "glisse_vers": 0.0, "fin": 0.0, "f_fin": None}
_RECETTE: dict = {"son": None}
_PROFONDEUR = [0]


def lie_attaque(a: float) -> float:
    return _LIE["fondu"] if _LIE["de"] is not None else a


def lie_relache(r: float) -> float:
    """Une note suivie d'une note liée s'éteint pendant que l'autre entre (fondu complémentaire)."""
    return _LIE["fondu"] if _LIE["suite"] else r


def _ph(fr: np.ndarray) -> np.ndarray:
    """Phase d'un instrument à une voix ; une note liée reprend la phase de la précédente."""
    ph = _LIE["phase0"] + np.cumsum(fr / SR)
    _LIE["ph"] = ph
    return ph


def lie_marque() -> float:
    """0 pour une note liée : ni coup de langue, ni glissé d'attaque."""
    return 0.0 if _LIE["de"] is not None else 1.0


def _lisse(x: np.ndarray) -> np.ndarray:
    x = np.clip(x, 0, 1)
    return x * x * (3 - 2 * x)


def _liaison(fr: np.ndarray, f: float) -> np.ndarray:
    """Hauteur d'une note liée. Elle part de la hauteur réelle de la précédente et
    glisse vers la sienne ; une note suivie d'une note liée fige son vibrato à
    l'instant du passage et glisse avec la suivante : les deux restent à l'unisson
    pendant le fondu."""
    de, duree = _LIE["de"], _LIE["glisse"]
    t = None
    if de is not None and abs(de / f - 1) > 1e-4:
        t = temps(len(fr))
        x = _lisse(t / duree) if duree > 0 else np.ones(len(fr))
        fr = fr * (de / f) ** (1 - x)
    vers = _LIE["vers"]
    if vers is not None:
        t = temps(len(fr)) if t is None else t
        k = min(len(fr) - 1, ech(_LIE["fin"]))
        f0 = float(fr[k])
        duree = _LIE["glisse_vers"]
        x = _lisse((t[k:] - _LIE["fin"]) / duree) if duree > 0 else np.ones(len(fr) - k)
        fr = fr.copy()
        fr[k:] = f0 * (vers / f0) ** x
        _LIE["f_fin"] = f0
    return fr


def lie(liaison: float, portamento: float, port_ms=(60, 110), lie_ms=(14, 24), fondu_ms: float = 30):
    """Instrument qui sait lier ses notes. `liaison` : chance qu'une note enchaînée
    soit liée ; `portamento` : chance qu'un lien s'entende comme un vrai glissé
    (`port_ms`), sinon passage net d'un doigt à l'autre (`lie_ms`)."""

    def deco(fn):
        @functools.wraps(fn)
        def g(*args, **kw):
            _PROFONDEUR[0] += 1
            try:
                son = fn(*args, **kw)
            finally:
                _PROFONDEUR[0] -= 1
            if _PROFONDEUR[0] == 0:
                _RECETTE.update(son=son, fn=fn, args=args, kw=kw, liaison=liaison, portamento=portamento, port_ms=port_ms, lie_ms=lie_ms, fondu=fondu_ms / 1000)
            return son

        return g

    return deco


def recette(son) -> dict | None:
    """La recette de `son` s'il sort tout juste d'un instrument qui sait lier."""
    if son is not _RECETTE["son"]:
        return None
    r = dict(_RECETTE)
    _RECETTE["son"] = None
    return r


def rejoue(r: dict, de: float | None, glisse: float, vers: float | None = None, glisse_vers: float = 0.0, duree: float | None = None, phase0: float = 0.0):
    """Rejoue une note avec son phrasé ; rend (son, phase de l'instrument ou None,
    hauteur réelle au passage vers la note suivante ou None)."""
    args, kw = list(r["args"]), dict(r["kw"])
    if duree is not None:
        if len(args) >= 2:
            args[1] = duree
        else:
            kw["duree"] = duree
    _LIE.update(de=de, glisse=glisse, suite=vers is not None, fondu=r["fondu"], phase0=phase0, ph=None, vers=vers, glisse_vers=glisse_vers, fin=duree or 0.0, f_fin=None)
    _PROFONDEUR[0] += 1
    try:
        return r["fn"](*args, **kw), _LIE["ph"], _LIE["f_fin"]
    finally:
        _PROFONDEUR[0] -= 1
        _LIE.update(de=None, glisse=0.0, suite=False, fondu=0.03, phase0=0.0, ph=None, vers=None, glisse_vers=0.0, fin=0.0, f_fin=None)


# Échantillons enregistrés (Lot 122, echantillons.py) : les instruments
# acoustiques jouent de vraies notes quand le cache est là, sinon leur synthèse.
_NIVEAUX_ECH = Path(__file__).with_name("echantillons_niveaux.json")
NIVEAUX_ECH: dict[str, float] = json.loads(_NIVEAUX_ECH.read_text()) if _NIVEAUX_ECH.exists() else {}
_SYNTHE_SEULE = [False]
# Notes jouées par instrument enregistré (ou rendues à la synthèse, hors tessiture), pour rendre.py.
STATS_ECH: dict[str, int] = {}


def _ech(fonction: str, nom: str, f: float | None, duree: float, vel: float, relache: float = 0.15, attaque: float = 0.0):
    """Note enregistrée pour l'instrument `fonction`, ou None (pas de cache, hors tessiture)."""
    if _SYNTHE_SEULE[0] or not echantillons.disponible(nom):
        return None
    lie = None
    if _LIE["de"] is not None or _LIE["suite"]:
        lie = {"entree": _LIE["fondu"] if _LIE["de"] is not None else None, "sortie": _LIE["fondu"] if _LIE["suite"] else None}
    fr = None
    if f is not None and (_LIE["de"] is not None or _LIE["vers"] is not None):
        n = ech(duree + (lie["sortie"] if lie and lie["sortie"] else relache)) + 1
        fr = _liaison(np.full(n, float(f)), float(f))
    y = echantillons.joue(nom, f, duree, vel, relache, attaque, fr, lie, rng=alea())
    cle = nom if y is not None else f"{nom} (synthèse)"
    STATS_ECH[cle] = STATS_ECH.get(cle, 0) + 1
    if y is None:
        return None
    return y * NIVEAUX_ECH.get(f"{fonction}:{nom}", 1.0)


def _mono(y):
    return y if y is None or y.ndim == 1 else y.mean(axis=0)


def _acoustique() -> bool:
    """Batterie enregistrée seulement dans les morceaux acoustiques (pas dans l'électro)."""
    return _VIVANT["expr"] >= 0.8


def _court(duree: float, seuil: float = 0.3) -> bool:
    """Note brève jouée détachée (enregistrement « staccato »), sauf si elle est liée."""
    return duree < seuil and _LIE["de"] is None and not _LIE["suite"]


def _cuivre_ech(f: float, duree: float) -> str:
    nom = "tuba" if f < 87 else "trombone" if f < 175 else "cor" if f < 330 else "trompette"
    return nom + ("_stac" if _court(duree) else "")


def _cordes_ech(f: float) -> str:
    return "contrebasse_arco" if f < 62 else "violoncelles" if f < 175 else "altos" if f < 330 else "violons"


def passe_bas(x: np.ndarray, fc: float, ordre: int = 2) -> np.ndarray:
    sos = signal.butter(ordre, min(fc, SR * 0.45), "low", fs=SR, output="sos")
    return signal.sosfilt(sos, x, axis=-1)


def passe_haut(x: np.ndarray, fc: float, ordre: int = 2) -> np.ndarray:
    sos = signal.butter(ordre, fc, "high", fs=SR, output="sos")
    return signal.sosfilt(sos, x, axis=-1)


def passe_bande(x: np.ndarray, f1: float, f2: float, ordre: int = 2) -> np.ndarray:
    sos = signal.butter(ordre, [f1, min(f2, SR * 0.45)], "band", fs=SR, output="sos")
    return signal.sosfilt(sos, x, axis=-1)


# ---------------------------------------------------------------------------
# Oscillateurs à bande limitée (PolyBLEP) : pas de repliement audible.
# ---------------------------------------------------------------------------


def _polyblep(ph: np.ndarray, dt: np.ndarray) -> np.ndarray:
    y = np.zeros_like(ph)
    a = ph < dt
    u = ph[a] / dt[a]
    y[a] = u + u - u * u - 1
    b = ph > 1 - dt
    u = (ph[b] - 1) / dt[b]
    y[b] = u * u + u + u + 1
    return y


def phase(freq: np.ndarray, depart: float = 0.0) -> np.ndarray:
    return (depart + np.cumsum(freq / SR)) % 1.0


def scie(freq: np.ndarray, depart: float = 0.0) -> np.ndarray:
    freq = freq * derive(len(freq), 1.6, 1.0)
    ph = phase(freq, depart)
    dt = np.clip(freq / SR, 1e-6, 0.5)
    return 2 * ph - 1 - _polyblep(ph, dt)


def pulsation(freq: np.ndarray, largeur: float = 0.5, depart: float = 0.0) -> np.ndarray:
    freq = freq * derive(len(freq), 1.6, 1.0)
    ph = phase(freq, depart)
    dt = np.clip(freq / SR, 1e-6, 0.5)
    s1 = 2 * ph - 1 - _polyblep(ph, dt)
    ph2 = (ph + largeur) % 1.0
    s2 = 2 * ph2 - 1 - _polyblep(ph2, dt)
    return 0.5 * (s1 - s2)


def vibrato(f: float, n: int, vitesse: float = 5.0, cents: float = 10.0, retard: float = 0.25) -> np.ndarray:
    """Vibrato d'instrumentiste : vitesse, ampleur et départ un peu différents à chaque note,
    vitesse qui flotte, hauteur qui dérive légèrement."""
    a = alea()
    vitesse *= a.uniform(0.92, 1.08)
    cents *= a.uniform(0.75, 1.25)
    retard *= a.uniform(0.7, 1.3)
    t = temps(n)
    prof = np.clip((t - retard) / 0.4, 0, 1) * cents * (1 + 0.15 * lent(n, 0.7))
    ph = TAU * np.cumsum(vitesse * derive(n, 70, 0.8)) / SR + a.uniform(0, TAU)
    fr = f * 2 ** (prof * np.sin(ph) / 1200) * derive(n, 2.0, 1.2)
    return _liaison(fr, f) if (_LIE["de"] is not None or _LIE["vers"] is not None) else fr


# ---------------------------------------------------------------------------
# Instruments : chacun rend une note (tableau mono), vélocité 0..1.
# ---------------------------------------------------------------------------


def piano_electrique(f: float, duree: float, vel: float = 0.7) -> np.ndarray:
    """Piano électrique à lames (synthèse FM) : rond, avec un « tine » à l'attaque."""
    rel = 0.28
    n = ech(min(duree, 6.0) + rel)
    t = temps(n)
    tenue = np.exp(-(0.9 + f / 900) * t) * 0.8 + 0.2 * np.exp(-0.35 * t)
    indice = (0.6 + 1.5 * vel) * np.exp(-4.5 * t) + 0.22
    corps = np.sin(TAU * f * t + indice * np.sin(TAU * f * t))
    lame = np.sin(TAU * f * t + 1.2 * np.exp(-60 * t) * np.sin(TAU * 13.98 * f * t)) * np.exp(-14 * t) * 0.3 * vel
    y = (corps * tenue + lame) * (0.35 + 0.65 * vel)
    return fondu(y, 0.002, min(duree, 6.0), rel)


def vibraphone(f: float, duree: float, vel: float = 0.7, trem: float = 5.4) -> np.ndarray:
    e = _mono(_ech("vibraphone", "vibraphone", f, duree, vel))
    if e is not None:
        t = temps(len(e))
        return e * (1 - 0.18 * (0.5 + 0.5 * np.sin(TAU * trem * t))) if trem else e
    anneau = min(max(duree + 1.4, 2.2), 4.5)
    n = ech(anneau)
    t = temps(n)
    y = np.sin(TAU * f * t) * np.exp(-1.05 * j(0.08) * t)
    y += 0.30 * j(0.2) * (0.7 + 0.6 * vel) * np.sin(TAU * 3.98 * j(0.002) * f * t + 0.3) * np.exp(-5.5 * t)
    y += 0.06 * j(0.3) * (0.5 + vel) * np.sin(TAU * 9.92 * j(0.003) * f * t + 1.1) * np.exp(-13 * t)
    maillet = passe_bas(alea().standard_normal(n), 2500 * j(0.2)) * np.exp(-260 * t) * 0.12 * (0.5 + vel)
    y = (y + maillet) * (1 - 0.3 * (0.5 + 0.5 * np.sin(TAU * trem * t - np.pi / 2)))
    return fondu(y * (0.3 + 0.7 * vel), 0.001, anneau - 0.5, 0.5)


def celesta(f: float, duree: float, vel: float = 0.7) -> np.ndarray:
    anneau = min(max(duree + 0.9, 1.6), 3.2)
    n = ech(anneau)
    t = temps(n)
    y = np.sin(TAU * f * t) * np.exp(-1.6 * j(0.08) * t)
    y += 0.28 * j(0.15) * np.sin(TAU * 2.0 * f * t + 0.4) * np.exp(-4.2 * t)
    y += 0.12 * j(0.2) * (0.6 + 0.8 * vel) * np.sin(TAU * 3.01 * j(0.002) * f * t + 0.9) * np.exp(-7.5 * t)
    y += 0.05 * j(0.3) * (0.4 + vel) * np.sin(TAU * 4.03 * j(0.003) * f * t) * np.exp(-11 * t)
    tic = passe_haut(alea().standard_normal(n), 3000) * np.exp(-400 * t) * 0.05 * j(0.3)
    return fondu((y + tic) * (0.3 + 0.7 * vel), 0.0008, anneau - 0.4, 0.4)


def glockenspiel(f: float, duree: float, vel: float = 0.7) -> np.ndarray:
    e = _ech("glockenspiel", "glockenspiel", f, duree, vel)
    if e is not None:
        return e
    anneau = 2.4
    n = ech(anneau)
    t = temps(n)
    y = np.sin(TAU * f * t) * np.exp(-2.0 * j(0.08) * t)
    y += 0.40 * j(0.15) * np.sin(TAU * 2.756 * j(0.002) * f * t) * np.exp(-4.0 * t)
    y += 0.18 * j(0.2) * (0.6 + 0.8 * vel) * np.sin(TAU * 5.404 * j(0.003) * f * t) * np.exp(-8.0 * t)
    y += 0.08 * j(0.3) * (0.4 + vel) * np.sin(TAU * 8.933 * j(0.004) * f * t) * np.exp(-13 * t)
    return fondu(y * (0.3 + 0.7 * vel), 0.0005, anneau - 0.4, 0.4)


def pincee(f: float, duree: float, vel: float = 0.7, brillance: float = 1.0, amorti: float = 2.5, position: float = 0.18, tenue_max: float = 4.0) -> np.ndarray:
    """Corde pincée par synthèse additive : les harmoniques aiguës s'éteignent plus vite."""
    rel = 0.12
    d = min(duree, tenue_max)
    n = ech(d + rel)
    t = temps(n)
    K = int(max(2, min(48, 9000 / f)))
    k = np.arange(1, K + 1)[:, None]
    a = alea()
    # Chaque pincement : un peu plus près ou plus loin du chevalet, plus ou moins fort.
    position = position * a.uniform(0.88, 1.12)
    brillance = brillance * a.uniform(0.92, 1.08) * (0.85 + 0.3 * vel)
    amp = np.abs(np.sin(np.pi * k * position)) / k ** (1.35 - 0.35 * brillance) * a.uniform(0.85, 1.15, (K, 1))
    dec = amorti * a.uniform(0.9, 1.1) * (1 + 0.55 * (k - 1) / max(brillance, 0.3))
    inharm = 1 + 0.00025 * k * k
    ph = a.uniform(0, 1, (K, 1)) * 0.3
    # La corde part un peu trop haut puis se détend (quelques millisecondes).
    tension = 0.0025 * a.uniform(0.5, 1.5) * 0.03 * (1 - np.exp(-t / 0.03))
    y = (amp * np.sin(TAU * (f * k * inharm * (t + tension) + ph)) * np.exp(-dec * t)).sum(axis=0)
    y /= amp.sum()
    doigt = passe_bande(a.standard_normal(n), 300, 3000) * np.exp(-t * 250) * 0.04 * a.uniform(0.5, 1.5)
    return fondu((y + doigt) * (0.3 + 0.7 * vel), 0.0012, d, rel)


def contrebasse(f: float, duree: float, vel: float = 0.75) -> np.ndarray:
    e = _ech("contrebasse", "contrebasse_pizz", f, duree, vel, relache=0.12)
    if e is not None:
        return e
    y = pincee(f, duree, vel, brillance=0.45, amorti=1.1, position=0.22, tenue_max=2.2)
    n = y.shape[0]
    t = temps(n)
    choc = np.sin(TAU * f * t * (1 + 0.4 * np.exp(-60 * t))) * np.exp(-18 * t) * 0.35
    return passe_bas(y + choc * (0.3 + 0.7 * vel), 1800)


def nappe(f: float, duree: float, vel: float = 0.6, ouverture: float = 1800, voix: int = 3, ecart: float = 9.0, attaque: float = 0.7, relache: float = 1.4, graine: int = 0) -> np.ndarray:
    """Nappe : scies désaccordées, filtrées, attaque lente. Rend (2, n)."""
    n = ech(duree + relache)
    rng = alea()
    st = np.zeros((2, n))
    for v in range(voix):
        c = (v - (voix - 1) / 2) * ecart * 2 / max(voix - 1, 1)
        fr = np.full(n, f * 2 ** (c / 1200)) * (1 + 0.0015 * np.sin(TAU * (0.2 + 0.1 * v) * temps(n) + v))
        s = scie(fr, rng.uniform())
        pan = (v / max(voix - 1, 1)) * 2 - 1 if voix > 1 else 0
        st[0] += s * np.cos((pan + 1) * np.pi / 4)
        st[1] += s * np.sin((pan + 1) * np.pi / 4)
    st = passe_bas(st, ouverture, 2) / voix
    return fondu(st * vel, attaque, duree, relache)


@lie(0.85, 0.12, (60, 100), (16, 28), fondu_ms=80)
def cordes(f: float, duree: float, vel: float = 0.6, attaque: float = 0.25, relache: float = 0.5, brillance: float = 2600) -> np.ndarray:
    """Pupitre de cordes tenues : vibrato, plusieurs archets. Rend (2, n)."""
    nom_e = _cordes_ech(f)
    e = _ech("cordes", nom_e, f, duree, vel, relache=lie_relache(relache), attaque=lie_attaque(attaque))
    if e is not None:
        e = np.vstack([e, e]) if e.ndim == 1 else e
        return passe_bas(e, brillance * 2.5, 1) if brillance < 2400 else e
    attaque, relache = lie_attaque(attaque), lie_relache(relache)
    n = ech(duree + relache)
    st = np.zeros((2, n))
    rng = alea()
    for v, (c, pan) in enumerate([(-6, -0.6), (0, 0.0), (7, 0.6)]):
        fr = vibrato(f * 2 ** ((c + rng.uniform(-3, 3)) / 1200), n, vitesse=5.2 + 0.3 * v, cents=9, retard=0.15)
        archet = 1 + 0.05 * lent(n, 1.2)
        s = (scie(fr, rng.uniform()) + passe_bande(rng.standard_normal(n), 1500, 6000) * 0.035) * archet
        st[0] += s * np.cos((pan + 1) * np.pi / 4)
        st[1] += s * np.sin((pan + 1) * np.pi / 4)
    st = passe_bas(st, brillance * (0.85 + 0.3 * vel), 2) / 3
    return fondu(st * vel, attaque, duree, relache)


@lie(0.55, 0.1, (40, 70), (12, 20))
def cuivre(f: float, duree: float, vel: float = 0.7) -> np.ndarray:
    """Cuivre synthétique : plus il souffle fort, plus le son s'éclaire (additif)."""
    nom_e = _cuivre_ech(f, duree)
    e = _ech("cuivre", nom_e, f, duree, vel, relache=lie_relache(0.2))
    if e is not None:
        return e
    entree, sortie = _LIE["de"] is not None, _LIE["suite"]
    rel = lie_relache(0.22)
    n = ech(duree + rel)
    t = temps(n)
    # Lié : le souffle reste plein d'une note à l'autre, le fondu se fait sur le son.
    souffle = (1.0 if entree else np.minimum(1, t / 0.06)) * (0.82 + 0.18 * lie_marque() * np.exp(-6 * t))
    if not sortie:
        souffle = fondu(souffle, 0, duree, rel)
    K = int(max(2, min(30, 7000 / f)))
    a = alea()
    glisse = a.uniform(0.006, 0.02) * np.exp(-t / a.uniform(0.02, 0.05)) * lie_marque()
    fr = vibrato(f, n, vitesse=5.0, cents=7, retard=0.35) * (1 - glisse)
    ph = _ph(fr)
    y = np.zeros(n)
    eclat = a.uniform(0.28, 0.36) - 0.06 * (vel - 0.6)
    for k in range(1, K + 1):
        y += (a.uniform(0.88, 1.12) / k) * souffle ** (1 + eclat * k) * np.sin(TAU * k * ph + 0.2 * k)
    levres = passe_bande(a.standard_normal(n), max(300, 2 * f), min(4000, 9 * f)) * souffle**2 * 0.04 * vel
    y = (y + levres) * 0.55 * (0.35 + 0.65 * vel)
    if entree or sortie:
        y = fondu(y, _LIE["fondu"] if entree else 0, duree if sortie else n / SR, rel if sortie else 0)
    return y


def carre(f: float, duree: float, vel: float = 0.6, largeur: float = 0.25, vib: bool = True) -> np.ndarray:
    """Mélodie de console 8 bits, adoucie."""
    rel = 0.06
    n = ech(duree + rel)
    fr = vibrato(f, n, vitesse=6.0, cents=12, retard=0.22) if vib else np.full(n, f)
    y = pulsation(fr, largeur)
    y = passe_bas(y, 6500, 2)
    t = temps(n)
    y *= 0.85 + 0.15 * np.exp(-8 * t)
    return fondu(y * vel, 0.004, duree, rel)


def triangle_8bits(f: float, duree: float, vel: float = 0.7) -> np.ndarray:
    rel = 0.03
    n = ech(duree + rel)
    ph = phase(np.full(n, f))
    y = 2 * np.abs(2 * ph - 1) - 1
    y = np.round(y * 8) / 8
    y = passe_bas(y, 3000, 2)
    return fondu(y * vel, 0.002, duree, rel)


# ---------------------------------------------------------------------------
# Percussions.
# ---------------------------------------------------------------------------


# Hasard « vivant » (Lot 120) : chaque note un peu différente de la précédente,
# mais le même rendu à chaque fois pour un morceau donné (`vivant(graine)`
# est appelé au début de chaque morceau par Partition).
_VIVANT = {"rng": np.random.default_rng(0), "expr": 1.0}


def vivant(graine: int) -> None:
    _VIVANT["rng"] = np.random.default_rng(graine + 7919)


def alea() -> np.random.Generator:
    return _VIVANT["rng"]


def j(ecart: float = 0.1) -> float:
    """Facteur proche de 1 (1 ± ecart), tiré pour chaque note."""
    return float(alea().uniform(1 - ecart, 1 + ecart))


def lent(n: int, vitesse: float = 1.5) -> np.ndarray:
    """Bruit lent, lissé, d'écart-type ~1 (dérives, souffle, pression d'archet)."""
    pts = max(4, int(n / SR * vitesse) + 4)
    r = alea().standard_normal(pts)
    x = np.linspace(0, pts - 3, n)
    i = np.floor(x).astype(int)
    u = x - i
    u = u * u * (3 - 2 * u)
    return r[i] * (1 - u) + r[i + 1] * u


def derive(n: int, cents: float = 2.0, vitesse: float = 1.2) -> np.ndarray:
    """Dérive de hauteur (facteur), comme un oscillateur analogique ou un musicien."""
    return 2 ** (lent(n, vitesse) * cents / 1200)


def _bruit(n: int, graine: int) -> np.ndarray:
    return np.random.default_rng((graine, int(alea().integers(1 << 30)))).standard_normal(n)


def grosse_caisse(vel: float = 0.8, douce: bool = True, graine: int = 0) -> np.ndarray:
    n = ech(0.5)
    t = temps(n)
    f = (44 + 95 * np.exp(-t * 32 * j(0.1))) * j(0.025)
    y = np.sin(TAU * np.cumsum(f) / SR) * np.exp(-t * (7 if douce else 5) * j(0.08))
    clic = passe_bande(_bruit(n, graine), 1500, 6000) * np.exp(-t * 600) * (0.08 if douce else 0.2)
    return (y + clic) * vel


def caisse_claire(vel: float = 0.7, graine: int = 1) -> np.ndarray:
    e = _ech("caisse_claire", "caisse_claire", None, 0.5, vel) if _acoustique() else None
    if e is not None:
        return e
    n = ech(0.35)
    t = temps(n)
    peau = np.sin(TAU * 188 * j(0.03) * t) * np.exp(-t * 28 * j(0.1)) * 0.5 * j(0.15)
    timbre = passe_bande(_bruit(n, graine), 1400, 7500) * np.exp(-t * 17)
    return (peau + timbre * 0.8) * vel


def balais(vel: float = 0.5, graine: int = 2) -> np.ndarray:
    """Coup de balai sur la caisse claire : souffle feutré."""
    n = ech(0.32)
    t = temps(n)
    e = np.minimum(1, t / 0.012) * np.exp(-t * 11)
    return passe_bande(_bruit(n, graine), 1800, 7000) * e * vel * 0.8


def charleston(vel: float = 0.4, ouvert: bool = False, graine: int = 3) -> np.ndarray:
    e = _ech("charleston", "charleston_ouvert" if ouvert else "charleston", None, 0.3, vel) if _acoustique() else None
    if e is not None:
        return e
    n = ech(0.45 if ouvert else 0.09)
    t = temps(n)
    y = passe_haut(_bruit(n, graine), 7200, 2) * np.exp(-t * (9 if ouvert else 55))
    return y * vel


def ride(vel: float = 0.35, graine: int = 4) -> np.ndarray:
    n = ech(1.2)
    t = temps(n)
    cloche = sum(np.sin(TAU * f * t + i) * a for i, (f, a) in enumerate([(3150, 0.5), (4870, 0.3), (6730, 0.2), (8300, 0.12)]))
    souffle = passe_haut(_bruit(n, graine), 5500) * 0.6
    return (cloche * 0.4 + souffle) * np.exp(-t * 4.2) * np.minimum(1, t / 0.001) * vel


def rimshot(vel: float = 0.5, graine: int = 5) -> np.ndarray:
    n = ech(0.12)
    t = temps(n)
    y = passe_bande(_bruit(n, graine), 1200, 4200) * np.exp(-t * 70) + np.sin(TAU * 1700 * t) * np.exp(-t * 90) * 0.6
    return y * vel


def claquement(vel: float = 0.6, graine: int = 6) -> np.ndarray:
    """Claquement de doigts."""
    n = ech(0.15)
    t = temps(n)
    y = passe_bande(_bruit(n, graine), 1800, 3600, 3) * np.exp(-t * 45)
    return y * vel * 1.4


def grelots(vel: float = 0.5, graine: int = 7) -> np.ndarray:
    """Grelots de traîneau : une poignée de clochettes secouées."""
    rng = np.random.default_rng(graine)
    n = ech(0.6)
    y = np.zeros(n)
    for _ in range(9):
        d = ech(rng.uniform(0, 0.06))
        m = n - d
        t = temps(m)
        base = rng.uniform(3600, 5200)
        son = sum(np.sin(TAU * base * r * t + rng.uniform(0, 6)) * a for r, a in [(1, 1), (1.47, 0.6), (2.09, 0.4), (2.56, 0.25)])
        y[d:] += son * np.exp(-t * rng.uniform(14, 22)) * rng.uniform(0.4, 1.0)
    y += passe_haut(_bruit(n, graine + 1), 6000) * np.exp(-temps(n) * 18) * 0.6
    return passe_haut(y, 2500) * vel * 0.2


def triangle(vel: float = 0.4) -> np.ndarray:
    e = _ech("triangle", "triangle", None, 2.0, vel) if _acoustique() else None
    if e is not None:
        return e
    n = ech(2.5)
    t = temps(n)
    y = sum(np.sin(TAU * f * t) * a * np.exp(-t * d) for f, a, d in [(1250, 0.5, 1.6), (3720, 0.4, 2.0), (6230, 0.3, 2.6), (8810, 0.2, 3.2)])
    return y * vel * 0.5


def timbale(f: float, vel: float = 0.8, graine: int = 8) -> np.ndarray:
    e = _ech("timbale", "timbales", f, 2.2, vel)
    if e is not None:
        return e
    n = ech(2.2)
    t = temps(n)
    fr = f * (1 + 0.06 * np.exp(-t * 9))
    ph = np.cumsum(fr) / SR
    y = np.sin(TAU * ph) * np.exp(-t * 1.7) + 0.4 * np.sin(TAU * 1.505 * ph) * np.exp(-t * 3) + 0.25 * np.sin(TAU * 1.99 * ph) * np.exp(-t * 4)
    y += passe_bas(_bruit(n, graine), 900) * np.exp(-t * 40) * 0.5
    return y * vel * 0.8


def tom(f: float, vel: float = 0.8, graine: int = 9) -> np.ndarray:
    """Tambour grave (façon taiko) : peau qui descend, souffle."""
    e = _ech("tom", "tom", f, 1.2, vel) if _acoustique() else None
    if e is not None:
        return e
    n = ech(0.9)
    t = temps(n)
    fr = f * (1 + 0.5 * np.exp(-t * 25))
    y = np.sin(TAU * np.cumsum(fr) / SR) * np.exp(-t * 6)
    y += passe_bas(_bruit(n, graine), 1200) * np.exp(-t * 30) * 0.4
    return y * vel


def bruit_8bits(vel: float = 0.5, longueur: float = 0.12, graine: int = 10, grave: bool = False) -> np.ndarray:
    n = ech(longueur)
    rng = np.random.default_rng(graine)
    pas = 6 if grave else 2
    y = np.repeat(rng.choice([-1.0, 1.0], n // pas + 1), pas)[:n]
    t = temps(n)
    y = y * np.exp(-t * (28 if grave else 45))
    return passe_bas(y, 6500 if not grave else 2500) * vel * 0.6


def craquements(n: int, densite: float = 6.0, graine: int = 11) -> np.ndarray:
    """Craquements de disque très discrets (stéréo)."""
    rng = np.random.default_rng(graine)
    st = np.zeros((2, n))
    for c in range(2):
        k = rng.poisson(densite * n / SR)
        pos = rng.integers(0, n - 200, k)
        for p in pos:
            l = rng.integers(20, 120)
            st[c, p : p + l] += rng.standard_normal(l) * np.exp(-np.arange(l) / (l / 4)) * rng.uniform(0.2, 1)
    souffle = rng.standard_normal((2, n)) * 0.04
    return passe_bande(st * 0.25 + souffle, 300, 7000)


# ---------------------------------------------------------------------------
# Effets.
# ---------------------------------------------------------------------------


def reverberation(st: np.ndarray, duree: float = 2.0, predelai: float = 0.02, sombre: float = 0.5, graine: int = 21) -> np.ndarray:
    """Réverbération par convolution avec une réponse synthétique (stéréo décorrélée)."""
    n = ech(duree * 1.4)
    t = temps(n)
    rng = np.random.default_rng(graine)
    ir = rng.standard_normal((2, n)) * np.exp(-6.9 * t / duree)
    clair = ir * np.exp(-t * 3.0)
    feutre = passe_bas(ir, 1200 + 6000 * (1 - sombre), 1)
    ir = 0.35 * clair + feutre
    # Premières réflexions.
    for d, g in [(0.011, 0.5), (0.019, 0.35), (0.027, 0.3), (0.041, 0.22)]:
        i = ech(d)
        ir[0, i] += g * rng.choice([-1, 1])
        ir[1, ech(d * 1.13)] += g * rng.choice([-1, 1])
    ir = np.pad(ir, ((0, 0), (ech(predelai), 0)))
    ir /= np.sqrt((ir**2).sum(axis=1, keepdims=True))
    out = np.stack([signal.fftconvolve(st[c], ir[c])[: st.shape[1]] for c in range(2)])
    return passe_haut(out, 120)


def echo(st: np.ndarray, delai: float, retour: float = 0.35, repetitions: int = 6, croise: bool = True, fc: float = 3500) -> np.ndarray:
    out = np.zeros_like(st)
    d = ech(delai)
    y = st.copy()
    for _ in range(repetitions):
        y = passe_bas(y, fc, 1) * retour
        y = np.pad(y, ((0, 0), (d, 0)))[:, : st.shape[1]]
        if croise:
            y = y[::-1]
        out += y
    return out


def chorus(st: np.ndarray, profondeur: float = 0.0025, vitesse: float = 0.8, melange: float = 0.4) -> np.ndarray:
    n = st.shape[1]
    t = temps(n)
    out = np.empty_like(st)
    for c in range(2):
        retard = (0.008 + profondeur * (1 + np.sin(TAU * vitesse * t + c * np.pi / 2)) / 2) * SR
        idx = np.arange(n) - retard
        out[c] = (1 - melange) * st[c] + melange * np.interp(idx, np.arange(n), st[c], left=0, right=0)
    return out


def trem_stereo(st: np.ndarray, vitesse: float = 3.8, profondeur: float = 0.35) -> np.ndarray:
    """Balance qui oscille (trémolo stéréo des pianos électriques)."""
    t = temps(st.shape[1])
    m = profondeur * np.sin(TAU * vitesse * t)
    return np.stack([st[0] * (1 - m), st[1] * (1 + m)])


def saturation(x: np.ndarray, force: float = 1.5) -> np.ndarray:
    return np.tanh(force * x) / np.tanh(force)


def maitrise(st: np.ndarray, rms_cible_db: float = -19.0, plafond_db: float = -1.2) -> np.ndarray:
    """Mastering doux : nettoyage du grave, compression lente, niveau, limiteur."""
    st = passe_haut(st, 32, 2)
    mono = st.mean(axis=0)
    fen = ech(0.05)
    env = np.sqrt(np.convolve(mono**2, np.ones(fen) / fen, mode="same") + 1e-12)
    seuil = 10 ** (-20 / 20)
    # Les morceaux expressifs gardent leurs nuances, les morceaux électroniques restent tassés.
    taux = float(np.clip(2.4 - 0.8 * _VIVANT["expr"], 1.35, 1.9))
    gain = np.where(env > seuil, (env / seuil) ** (1 / taux - 1), 1.0)
    # Lissage : réaction en 20 ms, retour en 300 ms.
    b_att, b_rel = np.exp(-1 / (0.02 * SR)), np.exp(-1 / (0.3 * SR))
    g = np.empty_like(gain)
    acc = 1.0
    for i in range(len(gain)):
        x = gain[i]
        coef = b_att if x < acc else b_rel
        acc = coef * acc + (1 - coef) * x
        g[i] = acc
    st = st * g
    rms = np.sqrt((st**2).mean())
    st *= 10 ** (rms_cible_db / 20) / rms
    plafond = 10 ** (plafond_db / 20)
    return np.where(np.abs(st) > plafond * 0.8, np.sign(st) * (plafond * 0.8 + plafond * 0.2 * np.tanh((np.abs(st) - plafond * 0.8) / (plafond * 0.2))), st)


# ---------------------------------------------------------------------------
# Table de mixage.
# ---------------------------------------------------------------------------


class Table:
    """Pistes stéréo nommées ; chaque note est posée à son instant, avec panoramique."""

    def __init__(self, duree: float):
        self.n = ech(duree)
        self._pistes: dict[str, np.ndarray] = {}
        # Appelé avant toute lecture des pistes : rend les notes liées en attente.
        self.avant_lecture = None

    @property
    def pistes(self) -> dict[str, np.ndarray]:
        if self.avant_lecture:
            self.avant_lecture()
        return self._pistes

    def piste(self, nom: str) -> np.ndarray:
        if nom not in self._pistes:
            self._pistes[nom] = np.zeros((2, self.n))
        return self._pistes[nom]

    def pose(self, nom: str, son: np.ndarray, t: float, pan: float = 0.0, gain: float = 1.0) -> None:
        p = self.piste(nom)
        i = ech(t) if t > 0 else 0
        if i >= self.n:
            return
        if son.ndim == 1:
            a = (pan + 1) * np.pi / 4
            son = np.stack([son * np.cos(a), son * np.sin(a)]) * np.sqrt(2)
        elif pan:
            a = (pan + 1) * np.pi / 4
            son = np.stack([son[0] * np.cos(a), son[1] * np.sin(a)]) * np.sqrt(2)
        m = min(son.shape[1], self.n - i)
        p[:, i : i + m] += son[:, :m] * gain


# ---------------------------------------------------------------------------
# Instruments ajoutés au Lot 114.
# ---------------------------------------------------------------------------


@lie(0.75, 0.08, (40, 70), (10, 18))
def flute(f: float, duree: float, vel: float = 0.7) -> np.ndarray:
    """Flûte douce : sinus, un peu de deuxième harmonique, souffle et vibrato tardif."""
    e = _ech("flute", "flute_stac" if _court(duree, 0.25) else "flute", f, duree, vel, relache=lie_relache(0.15))
    if e is not None:
        return e
    rel = lie_relache(0.18)
    n = ech(duree + rel)
    t = temps(n)
    fr = vibrato(f, n, vitesse=5.0, cents=14, retard=0.3)
    ph = _ph(fr)
    h2, h3 = (0.08 + 0.1 * vel) * j(0.2), (0.02 + 0.05 * vel) * j(0.3)
    y = np.sin(TAU * ph) + h2 * np.sin(TAU * 2 * ph + 0.5) + h3 * np.sin(TAU * 3 * ph)
    souffle = passe_bande(_bruit(n, int(f)), f * 0.8, min(f * 6, 15000)) * 0.06 * (1 + 0.3 * lent(n, 3))
    chiff = passe_bande(_bruit(n, int(f) + 1), min(f * 2, 9000), min(f * 5, 15000)) * np.exp(-t / 0.035) * 0.12 * j(0.4) * lie_marque()
    y = (y + souffle + chiff) * (1 + 0.04 * lent(n, 0.8))
    return fondu(y * (0.3 + 0.7 * vel), lie_attaque(0.07), duree, rel)


def orgue(f: float, duree: float, vel: float = 0.6) -> np.ndarray:
    """Orgue à tirettes, avec un peu de cabine tournante."""
    rel = 0.06
    n = ech(duree + rel)
    t = temps(n)
    y = np.zeros(n)
    for k, a in [(1, 1.0), (2, 0.8), (3, 0.55), (4, 0.35), (6, 0.2), (8, 0.14)]:
        y += a * j(0.06) * np.sin(TAU * f * k * t + 0.4 * np.sin(TAU * 6.2 * t) * (k > 2) + alea().uniform(0, TAU))
    clic = passe_haut(_bruit(n, int(f) + 9), 2000) * np.exp(-t * 300) * 0.15 * j(0.4)
    y = (y / 3.0 + clic) * (1 - 0.12 * np.sin(TAU * 6.2 * t))
    return fondu(y * vel, 0.004, duree, rel)


def piano_feutre(f: float, duree: float, vel: float = 0.6) -> np.ndarray:
    """Piano à sourdine de feutre : doux, deux cordes qui battent un peu."""
    e = _mono(_ech("piano_feutre", "piano", f, duree, vel, relache=0.3))
    if e is not None:
        return passe_bas(e, 6500, 1)
    rel = 0.35
    d = min(duree, 5.0)
    n = ech(d + rel)
    t = temps(n)
    K = int(max(2, min(24, 6000 / f)))
    y = np.zeros(n)
    hasard = alea()
    B = 0.00025 * (f / 262) ** 0.6 * hasard.uniform(0.85, 1.15)
    pente = 2.0 - 0.6 * vel
    cordes_ = [c + hasard.uniform(-0.4, 0.4) for c in (-0.9, 0.0, 0.8)]
    for k in range(1, K + 1):
        a = hasard.uniform(0.88, 1.12) / k**pente
        dec = (0.7 + 0.5 * k + f / 900) * hasard.uniform(0.92, 1.08)
        fk = f * k * np.sqrt(1 + B * k * k)
        for desac in cordes_:
            y += a * np.sin(TAU * fk * (1 + desac / 1200) * t + k + hasard.uniform(0, 0.4)) * np.exp(-dec * t)
    marteau = passe_bas(_bruit(n, int(f) + 5), 900 + 900 * vel) * np.exp(-t * 90) * 0.08
    y = passe_bas(y / 3.2 + marteau, 2200 + 2200 * vel, 1)
    return fondu(y * (0.3 + 0.7 * vel), 0.003, d, rel)


def boite_a_musique(f: float, duree: float = 1.0, vel: float = 0.7) -> np.ndarray:
    """Lame de boîte à musique : claire, inharmonique, vite éteinte."""
    n = ech(2.2)
    t = temps(n)
    y = np.sin(TAU * f * t) * np.exp(-2.2 * t)
    y += 0.16 * np.sin(TAU * 2.0 * f * t) * np.exp(-6 * t)
    y += 0.10 * np.sin(TAU * 5.93 * f * t + 1) * np.exp(-14 * t)
    y += 0.05 * np.sin(TAU * 9.1 * f * t) * np.exp(-25 * t)
    pic = passe_haut(_bruit(n, int(f) + 2), 4000) * np.exp(-t * 700) * 0.06
    return fondu((y + pic) * (0.3 + 0.7 * vel), 0.0004, 1.8, 0.4)


def basse_douce(f: float, duree: float, vel: float = 0.75) -> np.ndarray:
    rel = 0.08
    n = ech(duree + rel)
    t = temps(n)
    y = np.sin(TAU * f * t) + 0.25 * np.sin(TAU * 2 * f * t) + 0.06 * np.sin(TAU * 3 * f * t)
    y = np.tanh(1.4 * y) * (0.75 + 0.25 * np.exp(-t * 6))
    return fondu(y * vel, 0.006, duree, rel)


def basse_mediator(f: float, duree: float, vel: float = 0.8) -> np.ndarray:
    y = pincee(f, duree, vel, brillance=0.95, amorti=2.2, position=0.12, tenue_max=1.5)
    return passe_bas(y, 2800)


def shaker(vel: float = 0.3, graine: int = 12) -> np.ndarray:
    e = _ech("shaker", "shaker", None, 0.3, vel) if _acoustique() else None
    if e is not None:
        return e
    n = ech(0.12)
    t = temps(n)
    e = np.minimum(1, t / 0.018) * np.exp(-t * 32)
    return passe_bande(_bruit(n, graine), 4000, 11000) * e * vel


def cymbale(vel: float = 0.5, graine: int = 13) -> np.ndarray:
    e = _mono(_ech("cymbale", "cymbale", None, 3.0, vel)) if _acoustique() else None
    if e is not None:
        return e
    n = ech(2.0)
    t = temps(n)
    y = passe_haut(_bruit(n, graine), 4500) * np.exp(-t * 2.4)
    y += sum(np.sin(TAU * f * t + i) * 0.08 for i, f in enumerate([3210, 4520, 5870, 7330])) * np.exp(-t * 3)
    return y * np.minimum(1, t / 0.002) * vel * 0.7


def pleurage(st: np.ndarray, ms: float = 2.5, vitesse: float = 0.55) -> np.ndarray:
    """Pleurage de bande / vinyle : la hauteur ondule très légèrement."""
    n = st.shape[1]
    t = temps(n)
    dec = (ms / 1000) * SR * (np.sin(TAU * vitesse * t) + 0.3 * np.sin(TAU * 3.1 * vitesse * t))
    idx = np.arange(n) - dec - ms / 1000 * SR * 1.3
    return np.stack([np.interp(idx, np.arange(n), st[c], left=0, right=0) for c in range(2)])


# ---------------------------------------------------------------------------
# Instruments ajoutés au Lot 115 (musiques de tension).
# ---------------------------------------------------------------------------

# Formants des voyelles (fréquence, largeur, gain).
_VOYELLES = {
    "a": [(800, 80, 1.0), (1150, 90, 0.5), (2900, 120, 0.12), (3900, 130, 0.08)],
    "o": [(450, 70, 1.0), (800, 80, 0.4), (2830, 100, 0.08), (3500, 130, 0.04)],
    "ou": [(325, 50, 1.0), (700, 60, 0.25), (2530, 170, 0.04), (3500, 180, 0.02)],
}


@lie(0.8, 0.1, (60, 100), (18, 30), fondu_ms=80)
def choeur(f: float, duree: float, vel: float = 0.6, voyelle: str = "a", attaque: float = 0.6, relache: float = 1.0, graine: int = 0) -> np.ndarray:
    """Chœur « aah » : plusieurs voix, harmoniques pesées par les formants. Rend (2, n)."""
    attaque, relache = lie_attaque(attaque), lie_relache(relache)
    n = ech(duree + relache)
    rng = alea()
    K = int(max(2, min(60, 5000 / f)))
    k = np.arange(1, K + 1)
    form = np.zeros(K)
    for fc, bw, g in _VOYELLES[voyelle]:
        form += g / (1 + ((k * f - fc) / bw) ** 2)
    form = form / k**0.3
    st = np.zeros((2, n))
    for v, pan in enumerate((-0.7, -0.25, 0.25, 0.7)):
        fr = vibrato(f * 2 ** (rng.uniform(-8, 8) / 1200), n, vitesse=rng.uniform(4.6, 5.6), cents=rng.uniform(8, 14), retard=0.2)
        ph = np.cumsum(fr / SR)
        voix = np.zeros(n)
        for i in range(K):
            if form[i] > 0.01:
                voix += form[i] * np.sin(TAU * (i + 1) * ph + rng.uniform(0, TAU))
        voix += passe_bande(_bruit(n, graine + v), 2000, 6000) * 0.02
        a = (pan + 1) * np.pi / 4
        st[0] += voix * np.cos(a)
        st[1] += voix * np.sin(a)
    st /= np.abs(form).sum() * 2
    return fondu(st * vel, attaque, duree, relache)


def braam(f: float, duree: float = 2.5, vel: float = 0.9) -> np.ndarray:
    """Coup de cuivres graves saturés, façon bande-annonce. Rend (2, n)."""
    n = ech(duree + 1.2)
    t = temps(n)
    st = np.zeros((2, n))
    souffle = np.minimum(1, t / 0.12) * np.exp(-t * 0.9)
    for v, (ecart, pan) in enumerate([(-9, -0.5), (0, 0), (8, 0.5)]):
        for oct_ in (1, 2):
            fr = f * oct_ * 2 ** (ecart / 1200) * (1 - 0.02 * np.exp(-t * 6))
            y = scie(fr, v * 0.3) * (1 if oct_ == 1 else 0.45)
            a = (pan + 1) * np.pi / 4
            st[0] += y * np.cos(a)
            st[1] += y * np.sin(a)
    st = passe_bas(st * souffle, 1400, 2)
    st = np.tanh(2.2 * st) * 0.6
    return fondu(st * vel, 0.0, duree, 1.0)


def supersaw(f: float, duree: float, vel: float = 0.6, ouverture: float = 4200, attaque: float = 0.01, relache: float = 0.3) -> np.ndarray:
    """Lead synthwave : sept scies désaccordées. Rend (2, n)."""
    n = ech(duree + relache)
    rng = np.random.default_rng(int(f * 11))
    st = np.zeros((2, n))
    for v in range(7):
        c = (v - 3) * 7.5
        fr = vibrato(f * 2 ** (c / 1200), n, vitesse=5.5, cents=6, retard=0.3)
        y = scie(fr, rng.uniform())
        pan = (v - 3) / 3 * 0.8
        a = (pan + 1) * np.pi / 4
        st[0] += y * np.cos(a)
        st[1] += y * np.sin(a)
    st = passe_bas(st / 4, ouverture, 2)
    return fondu(st * vel, attaque, duree, relache)


def synth_pince(f: float, duree: float, vel: float = 0.7, brillance: float = 1.0, tenue: float = 0.15) -> np.ndarray:
    """Synthé pincé (scie dont le filtre se referme) : arpèges et basses."""
    rel = 0.05
    n = ech(duree + rel)
    t = temps(n)
    K = int(max(2, min(40, 8000 / f)))
    y = np.zeros(n)
    for k in range(1, K + 1):
        dec = (3 + 2.2 * k) / brillance
        y += (1 / k) * np.sin(TAU * f * k * t) * (tenue + (1 - tenue) * np.exp(-dec * t))
    y *= 0.6
    return fondu(y * vel, 0.002, duree, rel)


def caisse_80(vel: float = 0.8, graine: int = 14) -> np.ndarray:
    """Caisse claire des années 80 : réverbération coupée net (gated)."""
    n = ech(0.42)
    t = temps(n)
    peau = np.sin(TAU * 200 * t) * np.exp(-t * 20) * 0.6
    porte = np.clip((0.3 - t) / 0.02, 0, 1)
    queue = passe_bande(_bruit(n, graine), 900, 8000) * 0.9 * np.exp(-t * 3) * porte
    return (peau + queue) * vel


def montee(duree: float, vel: float = 0.5, graine: int = 15) -> np.ndarray:
    """Montée de bruit filtré (riser) qui finit sur le temps. Rend (2, n)."""
    n = ech(duree)
    t = temps(n)
    st = np.stack([_bruit(n, graine), _bruit(n, graine + 1)])
    # Filtre passe-bande qui monte : par blocs.
    out = np.zeros_like(st)
    bloc = 2048
    for i in range(0, n, bloc):
        x = (i + bloc / 2) / n
        fc = 400 * (12000 / 400) ** x
        sos = signal.butter(2, [fc * 0.7, min(fc * 1.4, SR * 0.45)], "band", fs=SR, output="sos")
        out[:, i : i + bloc] = signal.sosfilt(sos, st[:, i : i + bloc], axis=-1)
    return out * (t / duree) ** 2 * vel


def impact(vel: float = 0.9, graine: int = 16) -> np.ndarray:
    """Impact de bande-annonce : chute grave et souffle. Rend (2, n)."""
    n = ech(3.0)
    t = temps(n)
    fr = 30 + 60 * np.exp(-t * 4)
    grave = np.sin(TAU * np.cumsum(fr) / SR) * np.exp(-t * 1.3)
    souffle = passe_bas(_bruit(n, graine), 3000) * np.exp(-t * 5) * 0.5
    y = np.tanh(1.6 * (grave + souffle))
    st = np.stack([y, y]) + np.stack([passe_haut(_bruit(n, graine + 1), 3000), passe_haut(_bruit(n, graine + 2), 3000)]) * np.exp(-t * 7) * 0.12
    return st * vel


def coeur(vel: float = 0.8) -> np.ndarray:
    """Battement de cœur : deux coups sourds."""
    n = ech(0.8)
    y = np.zeros(n)
    for d, v in ((0.0, 1.0), (0.22, 0.7)):
        i = ech(d) if d else 0
        m = n - i
        t = temps(m)
        y[i:] += np.sin(TAU * (40 + 30 * np.exp(-t * 30)) * t) * np.exp(-t * 9) * v
    return passe_bas(y, 300) * vel


def enclume(f: float = 820, vel: float = 0.6, graine: int = 17) -> np.ndarray:
    """Frappe métallique (enclume, tuyau)."""
    n = ech(1.8)
    t = temps(n)
    y = sum(np.sin(TAU * f * r * t + i) * a * np.exp(-t * d) for i, (r, a, d) in enumerate([(1, 1, 3), (2.32, 0.6, 4), (4.25, 0.4, 6), (6.63, 0.25, 9)]))
    y += passe_haut(_bruit(n, graine), 2500) * np.exp(-t * 60) * 0.4
    return y * vel * 0.4


def pompe(st: np.ndarray, bpm: float, profondeur: float = 0.6) -> np.ndarray:
    """Effet de pompe (compression déclenchée par la grosse caisse) sur chaque temps."""
    n = st.shape[1]
    t = temps(n)
    phase_ = (t * bpm / 60) % 1.0
    g = 1 - profondeur * np.exp(-phase_ * 9)
    return st * g


# ---------------------------------------------------------------------------
# Instruments ajoutés au Lot 116 (musiques des événements).
# ---------------------------------------------------------------------------


def xylophone(f: float, duree: float = 0.5, vel: float = 0.7) -> np.ndarray:
    """Lame de bois frappée : sec, l'harmonique accordée à la douzième."""
    e = _ech("xylophone", "xylophone", f, duree, vel)
    if e is not None:
        return e
    n = ech(1.2)
    t = temps(n)
    y = np.sin(TAU * f * t) * np.exp(-9 * j(0.1) * t)
    y += 0.35 * j(0.2) * (0.6 + 0.8 * vel) * np.sin(TAU * 3.0 * j(0.003) * f * t + 0.3) * np.exp(-16 * t)
    y += 0.08 * j(0.3) * (0.4 + vel) * np.sin(TAU * 6.1 * j(0.004) * f * t + 1.0) * np.exp(-30 * t)
    choc = passe_bande(_bruit(n, int(f) + 21), 1500, 7000) * np.exp(-t * 500) * 0.25
    return fondu((y + choc) * (0.3 + 0.7 * vel), 0.0004, 1.0, 0.2)


def cloche(f: float, vel: float = 0.7, duree: float = 6.0) -> np.ndarray:
    """Cloche d'église : bourdon, tierce mineure, quinte, nominale ; longue résonance."""
    e = _mono(_ech("cloche", "cloches_tubes", f, duree, vel))
    if e is not None:
        return e
    n = ech(duree)
    t = temps(n)
    y = np.zeros(n)
    for r, a, d in [(0.5, 0.5, 0.5), (1.0, 0.8, 0.9), (1.183, 0.55, 1.1), (1.506, 0.3, 1.3), (2.0, 0.6, 1.6), (2.514, 0.2, 2.4), (2.662, 0.18, 2.6), (3.011, 0.15, 3.2), (4.166, 0.1, 4.5)]:
        y += a * np.sin(TAU * f * r * t + r) * np.exp(-d * t)
    frappe = passe_bande(_bruit(n, int(f) + 23), 800, 6000) * np.exp(-t * 120) * 0.3
    return fondu((y / 2.5 + frappe) * vel, 0.001, duree - 1.0, 1.0)


@lie(0.65, 0.12, (40, 70), (12, 20))
def cor(f: float, duree: float, vel: float = 0.7) -> np.ndarray:
    """Cor : cuivre rond, pavillon tourné vers l'arrière."""
    e = _ech("cor", "cor_stac" if _court(duree) else "cor", f, duree, vel, relache=lie_relache(0.2))
    if e is not None:
        return e
    y = cuivre(f, duree, vel * 0.9)
    return passe_bas(y, min(2.4 * f + 400, 2600), 2)


def bulle(vel: float = 0.5, graine: int = 24) -> np.ndarray:
    """Bulle qui remonte : un sinus qui grimpe vite."""
    rng = np.random.default_rng(graine)
    f0 = rng.uniform(350, 900)
    n = ech(0.09)
    t = temps(n)
    fr = f0 * (1 + 2.2 * t / 0.09)
    y = np.sin(TAU * np.cumsum(fr) / SR) * np.exp(-t * 40) * np.minimum(1, t / 0.003)
    return y * vel


def sifflet(f1: float, f2: float, duree: float, vel: float = 0.5) -> np.ndarray:
    """Sifflet à coulisse : glissando entre deux hauteurs, avec un peu de souffle."""
    n = ech(duree)
    t = temps(n)
    x = np.clip(t / duree, 0, 1)
    fr = f1 * (f2 / f1) ** (x * x * (3 - 2 * x))
    fr = fr * (1 + 0.006 * np.sin(TAU * 7 * t))
    y = np.sin(TAU * np.cumsum(fr) / SR) + 0.06 * np.sin(TAU * 2 * np.cumsum(fr) / SR)
    y += passe_bande(_bruit(n, 25), 1500, 6000) * 0.05
    return fondu(y * vel, 0.03, duree - 0.08, 0.08)


def grand_orgue(f: float, duree: float, vel: float = 0.6) -> np.ndarray:
    """Orgue à tuyaux : jeux de 16, 8, 4, 2 2/3 et 2 pieds, petit « chiff » à l'attaque."""
    e = _mono(_ech("grand_orgue", "orgue", f, duree, vel, relache=0.35))
    if e is not None:
        return e
    rel = 0.25
    n = ech(duree + rel)
    t = temps(n)
    y = np.zeros(n)
    for k, a in [(0.5, 0.5), (1, 1.0), (2, 0.6), (3, 0.3), (4, 0.3), (6, 0.12), (8, 0.1)]:
        fk = f * k
        if fk > 9000:
            continue
        for desac in (-1.5, 1.5):
            y += a * np.sin(TAU * fk * (1 + desac / 1200 / k) * t + k)
    chiff = passe_bande(_bruit(n, int(f) + 27), f * 2, min(f * 8, 12000)) * np.exp(-t * 25) * 0.4
    return fondu((y / 5.0 + chiff) * vel, 0.035, duree, rel)


@lie(1.0, 1.0, (90, 160), (90, 160))
def theremine(f: float, duree: float, vel: float = 0.6) -> np.ndarray:
    """Thérémine : sinus glissé, vibrato large."""
    rel = lie_relache(0.2)
    n = ech(duree + rel)
    t = temps(n)
    fr = vibrato(f, n, vitesse=6.0, cents=28, retard=0.1) * (1 - 0.03 * lie_marque() * np.exp(-t * 18))
    ph = _ph(fr)
    y = np.sin(TAU * ph) + 0.15 * np.sin(TAU * 2 * ph) + 0.05 * np.sin(TAU * 3 * ph)
    return fondu(y * vel, lie_attaque(0.12), duree, rel)


def clavecin(f: float, duree: float, vel: float = 0.7) -> np.ndarray:
    """Clavecin : corde pincée très près du chevalet, claire et nerveuse."""
    e = _mono(_ech("clavecin", "clavecin", f, duree, vel, relache=0.12))
    if e is not None:
        return e
    y = pincee(f, duree, vel, brillance=1.8, amorti=1.3, position=0.09, tenue_max=2.5)
    n = y.shape[0]
    plectre = passe_haut(_bruit(n, int(f) + 29), 3000) * np.exp(-temps(n) * 300) * 0.08
    return y + plectre


def oiseau(vel: float = 0.4, graine: int = 30) -> np.ndarray:
    """Chant d'oiseau : deux à quatre syllabes qui glissent."""
    rng = np.random.default_rng(graine)
    syll = int(rng.integers(2, 5))
    morceaux = []
    for _ in range(syll):
        d = rng.uniform(0.05, 0.11)
        n = ech(d)
        t = temps(n)
        f0, f1 = rng.uniform(2600, 4200), rng.uniform(3000, 5200)
        fr = f0 + (f1 - f0) * t / d
        y = np.sin(TAU * np.cumsum(fr) / SR) * np.sin(np.pi * t / d) ** 2
        morceaux += [y, np.zeros(ech(rng.uniform(0.03, 0.08)))]
    return np.concatenate(morceaux) * vel


def feu_artifice(vel: float = 0.5, graine: int = 31) -> np.ndarray:
    """Fusée lointaine : sifflement qui monte, éclatement sourd, crépitements. Rend (2, n)."""
    rng = np.random.default_rng(graine)
    monte = 0.9
    n = ech(monte + 3.0)
    t = temps(n)
    st = np.zeros((2, n))
    nm = ech(monte)
    tm = temps(nm)
    fr = 900 + 1800 * tm / monte
    sif = np.sin(TAU * np.cumsum(fr) / SR) * (tm / monte) * 0.12
    sif += passe_bande(_bruit(nm, graine), 2000, 6000) * (tm / monte) * 0.05
    st[:, :nm] += sif
    te = t[nm:] - t[nm]
    boum = passe_bas(_bruit(n - nm, graine + 1), 400) * np.exp(-te * 4) * 1.4
    st[:, nm:] += boum
    for _ in range(40):
        i = nm + ech(0.15 + rng.exponential(0.5))
        if i + 400 < n:
            c = passe_haut(_bruit(400, int(rng.integers(1e6))), 3000) * np.exp(-np.arange(400) / 40) * rng.uniform(0.05, 0.2)
            cote = rng.uniform()
            st[0, i : i + 400] += c * cote
            st[1, i : i + 400] += c * (1 - cote)
    return st * vel


# ---------------------------------------------------------------------------
# Instruments ajoutés au Lot 117 (plus de musiques par événement).
# ---------------------------------------------------------------------------


@lie(0.6, 0.0, (8, 12), (8, 12), fondu_ms=20)
def accordeon(f: float, duree: float, vel: float = 0.6, musette: float = 9.0) -> np.ndarray:
    """Accordéon : deux anches désaccordées (musette), souffle du soufflet."""
    rel = lie_relache(0.08)
    n = ech(duree + rel)
    t = temps(n)
    y = np.zeros(n)
    for c in (-musette, 0.0, musette):
        fr = np.full(n, f * 2 ** (c / 1200))
        y += pulsation(fr, 0.32, depart=abs(c) / 40)
    y = passe_bas(y / 3, min(3200, f * 9), 2)
    souffle = 1 + 0.05 * np.sin(TAU * 4.5 * t)
    return fondu(y * souffle * vel, lie_attaque(0.03), duree, rel)


@lie(0.75, 0.08, (40, 70), (10, 18))
def clarinette(f: float, duree: float, vel: float = 0.6) -> np.ndarray:
    """Clarinette : harmoniques impaires, son boisé."""
    e = _ech("clarinette", "clarinette", f, duree, vel, relache=lie_relache(0.12))
    if e is not None:
        return e
    rel = lie_relache(0.1)
    n = ech(duree + rel)
    t = temps(n)
    fr = vibrato(f, n, vitesse=5.0, cents=6, retard=0.4)
    ph = _ph(fr)
    y = np.zeros(n)
    for k, a in ((1, 1.0), (3, 0.45), (5, 0.22), (7, 0.1), (2, 0.06), (9, 0.05)):
        if f * k < 12000:
            y += a * np.sin(TAU * k * ph + 0.3 * k)
    souffle = passe_bande(_bruit(n, int(f) + 33), f, min(f * 8, 12000)) * 0.03
    y = (y + souffle) * (0.9 + 0.1 * lie_marque() * np.exp(-t * 8))
    return fondu(y * 0.6 * (0.35 + 0.65 * vel), lie_attaque(0.04), duree, rel)


def guitare_satur(f: float, duree: float, vel: float = 0.7, quinte: bool = True) -> np.ndarray:
    """Guitare saturée : accord de puissance (fondamentale, quinte, octave)."""
    rel = 0.1
    n = ech(duree + rel)
    t = temps(n)
    y = scie(np.full(n, f)) + (0.8 * scie(np.full(n, f * 1.4983), 0.3) if quinte else 0) + 0.5 * scie(np.full(n, f * 2.003), 0.6)
    y = passe_bas(y, 4200, 2) * (0.6 + 0.4 * np.exp(-t * 3))
    y = np.tanh(5 * y) * 0.5
    y = passe_bas(y, 3600, 2)
    return fondu(y * vel, 0.004, duree, rel)


def vent(duree: float, vel: float = 0.4, graine: int = 34) -> np.ndarray:
    """Vent qui souffle par rafales. Rend (2, n)."""
    n = ech(duree)
    t = temps(n)
    st = np.zeros((2, n))
    for c in range(2):
        x = _bruit(n, graine + c)
        bas = passe_bande(x, 250, 700)
        haut = passe_bande(x, 700, 1800)
        rafale = 0.5 + 0.5 * np.sin(TAU * (0.11 + 0.03 * c) * t + c) * np.sin(TAU * 0.047 * t + 1)
        st[c] = bas * (0.6 + 0.4 * rafale) + haut * rafale * 0.5
    return st * vel


def sirene(duree: float, vel: float = 0.3) -> np.ndarray:
    """Sirène lointaine qui monte et descend."""
    n = ech(duree)
    t = temps(n)
    x = 0.5 - 0.5 * np.cos(TAU * t / duree)
    fr = 330 + 330 * x
    ph = np.cumsum(fr) / SR
    y = np.sin(TAU * ph) + 0.3 * np.sin(TAU * 2 * ph) + 0.15 * np.sin(TAU * 3 * ph)
    y = passe_bas(y, 1800, 2)
    return fondu(y * vel, 0.4, duree - 0.6, 0.6)


# ---------------------------------------------------------------------------
# Lot 119 : vraies basses et voix solistes, pour que chaque morceau ait son son.
# ---------------------------------------------------------------------------


def basse_808(f: float, duree: float, vel: float = 0.8, depuis: float | None = None) -> np.ndarray:
    """Basse 808 : sinus profond, attaque qui tombe en hauteur, glissé depuis la note d'avant."""
    rel = 0.12
    n = ech(duree + rel)
    t = temps(n)
    fr = f * (1 + 0.6 * np.exp(-t / 0.012))
    if depuis:
        g = np.clip(t / 0.09, 0, 1)
        fr = fr * (depuis / f) ** (1 - g * g * (3 - 2 * g))
    ph = np.cumsum(fr / SR)
    y = np.sin(TAU * ph)
    y = np.tanh(2.2 * y) / np.tanh(2.2)
    clic = passe_bande(_bruit(n, int(f) + 41), 800, 4000) * np.exp(-t * 300) * 0.15
    env = np.exp(-t / max(0.35, duree * 0.9))
    return fondu((y * env + clic) * vel, 0.002, duree, rel)


def basse_reese(f: float, duree: float, vel: float = 0.8) -> np.ndarray:
    """Basse « reese » : scies désaccordées qui grondent, filtre qui respire, sous-grave."""
    rel = 0.2
    n = ech(duree + rel)
    t = temps(n)
    y = sum(scie(np.full(n, f * 2 ** (c / 1200)), depart=i / 3) for i, c in enumerate((-14, 0, 13)))
    y = y / 3
    respire = 500 + 450 * (0.5 + 0.5 * np.sin(TAU * 0.35 * t - 1.2))
    morceaux_ = []
    bloc = ech(0.02)
    for i in range(0, n, bloc):
        morceaux_.append(passe_bas(y[max(0, i - bloc) : i + bloc], float(respire[i]), 2)[min(i, bloc) : min(i, bloc) + bloc])
    y = np.concatenate(morceaux_)[:n]
    y = np.tanh(2.0 * y) * 0.6 + 0.7 * np.sin(TAU * f * t)
    return fondu(y * vel, 0.02, duree, rel)


def basse_slap(f: float, duree: float, vel: float = 0.8, pop: bool = False) -> np.ndarray:
    """Basse slap : pouce qui frappe (ou corde tirée, « pop »), timbre qui se ferme vite."""
    rel = 0.06
    n = ech(duree + rel)
    t = temps(n)
    y = scie(np.full(n, f)) * 0.6 + pulsation(np.full(n, f), 0.4) * 0.4
    ouverture = (4500 if pop else 2600) * np.exp(-t * 18) + 300
    y = passe_bas(y, 2200 if pop else 1500, 2) * (0.6 + 0.4 * (ouverture / ouverture[0]))
    y += 0.8 * np.sin(TAU * f * t) * np.exp(-t * 4)
    frappe = passe_bande(_bruit(n, int(f) + 43), 1800 if pop else 300, 6000 if pop else 1800) * np.exp(-t * 180) * (0.6 if pop else 0.4)
    return fondu((np.tanh(1.6 * y) + frappe) * vel, 0.001, duree, rel)


def basse_synth(f: float, duree: float, vel: float = 0.8, brillance: float = 1.0) -> np.ndarray:
    """Basse de synthé : scie et carré, filtre qui se referme (années 80, house)."""
    rel = 0.05
    n = ech(duree + rel)
    t = temps(n)
    y = scie(np.full(n, f)) * 0.7 + pulsation(np.full(n, f * 0.5), 0.5) * 0.5
    fc = 250 + 2200 * brillance * np.exp(-t * 14)
    y = passe_bas(y * (0.7 + 0.3 * np.exp(-t * 14)), float(fc.mean()) + 200, 2)
    y = np.tanh(1.8 * y) + 0.5 * np.sin(TAU * f * t)
    return fondu(y * vel, 0.003, duree, rel)


def sub_sinus(f: float, duree: float, vel: float = 0.7, attaque: float = 0.25) -> np.ndarray:
    """Sous-grave tenu : sinus et un peu d'harmoniques (pour qu'il s'entende aussi sur un téléphone)."""
    rel = 0.6
    n = ech(duree + rel)
    t = temps(n)
    y = np.sin(TAU * f * t) + 0.22 * np.sin(TAU * 2 * f * t + 0.3) + 0.08 * np.sin(TAU * 3 * f * t + 0.7)
    return fondu(y * vel, attaque, duree, rel)


def tuba(f: float, duree: float, vel: float = 0.8) -> np.ndarray:
    """Tuba : cuivre grave, rond, avec du corps."""
    e = _ech("tuba", "tuba_stac" if _court(duree) else "tuba", f, duree, vel, relache=lie_relache(0.2))
    if e is not None:
        return e
    y = passe_bas(cuivre(f, duree, vel), min(1400, 7 * f), 2) * 1.4
    n = y.shape[0]
    t = temps(n)
    corps = np.sin(TAU * f * t) * np.minimum(1, t / 0.04) * np.exp(-t / max(0.3, duree)) * 0.5 * vel
    return y + corps


@lie(0.8, 0.35, (45, 90), (12, 20))
def saxo(f: float, duree: float, vel: float = 0.7) -> np.ndarray:
    """Saxophone : anche (harmoniques fortes), souffle, vibrato expressif, attaque un peu glissée."""
    e = _ech("saxo", "saxo", f, duree, vel, relache=lie_relache(0.12))
    if e is not None:
        return e
    rel = lie_relache(0.12)
    n = ech(duree + rel)
    t = temps(n)
    fr = vibrato(f, n, vitesse=5.2, cents=18, retard=0.25) * (1 - 0.02 * lie_marque() * np.exp(-t * 25))
    ph = _ph(fr)
    y = np.zeros(n)
    eclat = 0.55 + 0.45 * vel
    for k in range(1, int(min(24, 9000 / f)) + 1):
        y += (eclat ** (k * 0.5)) / k**0.9 * np.sin(TAU * k * ph + 0.4 * k)
    y = passe_bande(y, f * 0.8, min(5500, f * 14), 1)
    souffle = passe_bande(_bruit(n, int(f) + 45), 1500, 7000) * 0.05
    y = np.tanh(1.4 * y) + souffle
    return fondu(y * 0.6 * (0.35 + 0.65 * vel), lie_attaque(0.035), duree, rel)


@lie(0.6, 0.25, (40, 80), (12, 20))
def trompette_sourdine(f: float, duree: float, vel: float = 0.7) -> np.ndarray:
    """Trompette bouchée (sourdine wah-wah) : nasillarde, lointaine."""
    e = _ech("trompette_sourdine", "trompette_sourdine", f, duree, vel, relache=lie_relache(0.15))
    if e is not None:
        return e
    y = cuivre(f, duree, vel)
    y = passe_bande(y, max(500, f * 1.4), min(4200, f * 7), 2) * 2.2
    n = y.shape[0]
    t = temps(n)
    return y * (0.85 + 0.15 * np.sin(TAU * 3.2 * t))


@lie(0.75, 0.08, (40, 70), (10, 18))
def hautbois(f: float, duree: float, vel: float = 0.7) -> np.ndarray:
    """Hautbois : anche double, nasillard et chantant."""
    e = _ech("hautbois", "hautbois", f, duree, vel, relache=lie_relache(0.12))
    if e is not None:
        return e
    rel = lie_relache(0.1)
    n = ech(duree + rel)
    fr = vibrato(f, n, vitesse=5.5, cents=10, retard=0.3)
    ph = _ph(fr)
    y = np.zeros(n)
    for k, a in ((1, 0.6), (2, 1.0), (3, 0.8), (4, 0.55), (5, 0.35), (6, 0.2), (7, 0.12)):
        if f * k < 12000:
            y += a * np.sin(TAU * k * ph + 0.5 * k)
    y = passe_bande(y, 700, 6000, 1)
    souffle = passe_bande(_bruit(n, int(f) + 47), 2000, 7000) * 0.03
    return fondu((y * 0.45 + souffle) * (0.35 + 0.65 * vel), lie_attaque(0.05), duree, rel)


@lie(0.8, 0.6, (40, 80), (14, 22))
def sifflement(f: float, duree: float, vel: float = 0.6) -> np.ndarray:
    """Quelqu'un qui siffle : sinus pur, souffle, petit glissé d'attaque."""
    rel = lie_relache(0.08)
    n = ech(duree + rel)
    t = temps(n)
    fr = vibrato(f, n, vitesse=6.0, cents=20, retard=0.2) * (1 - 0.03 * lie_marque() * np.exp(-t * 30))
    ph = _ph(fr)
    y = np.sin(TAU * ph) + 0.04 * np.sin(TAU * 2 * ph)
    souffle = passe_bande(_bruit(n, int(f) + 49), f * 0.9, f * 1.3) * 0.12
    return fondu((y + souffle) * (0.3 + 0.7 * vel), lie_attaque(0.03), duree, rel)


@lie(0.75, 0.08, (40, 70), (10, 18))
def ocarina(f: float, duree: float, vel: float = 0.6) -> np.ndarray:
    """Ocarina : rond, presque un sinus, souffle doux et attaque « soufflée »."""
    e = _ech("ocarina", "ocarina", f, duree, vel, relache=lie_relache(0.12))
    if e is not None:
        return e
    rel = lie_relache(0.1)
    n = ech(duree + rel)
    t = temps(n)
    fr = vibrato(f, n, vitesse=4.5, cents=9, retard=0.35)
    ph = _ph(fr)
    y = np.sin(TAU * ph) + 0.06 * np.sin(TAU * 3 * ph)
    souffle = passe_bande(_bruit(n, int(f) + 51), f * 0.7, f * 2.5) * (0.05 + 0.15 * lie_marque() * np.exp(-t * 20))
    return fondu((y + souffle) * (0.3 + 0.7 * vel), lie_attaque(0.04), duree, rel)


@lie(0.6, 0.15, (30, 60), (10, 18))
def harmonica(f: float, duree: float, vel: float = 0.7) -> np.ndarray:
    """Harmonica : anche libre, un peu de battement, souffle."""
    e = _ech("harmonica", "harmonica", f, duree, vel, relache=lie_relache(0.12))
    if e is not None:
        return e
    rel = lie_relache(0.08)
    n = ech(duree + rel)
    t = temps(n)
    y = pulsation(np.full(n, f), 0.42) * 0.6 + pulsation(np.full(n, f * 1.004), 0.42) * 0.4
    y = passe_bande(y, 500, 4500, 2) * (0.9 + 0.1 * np.sin(TAU * 5.5 * t))
    souffle = passe_bande(_bruit(n, int(f) + 53), 1500, 5000) * 0.04
    return fondu((y + souffle) * 0.8 * (0.3 + 0.7 * vel), lie_attaque(0.03), duree, rel)


def steel(f: float, duree: float, vel: float = 0.7) -> np.ndarray:
    """Steel drum : tôle frappée, harmoniques accordées (1, 2, 3), un peu métallique."""
    n = ech(max(1.2, duree + 0.6))
    t = temps(n)
    y = np.sin(TAU * f * t) * np.exp(-t * 2.5) + 0.5 * np.sin(TAU * 2 * f * t + 0.4) * np.exp(-t * 4) + 0.25 * np.sin(TAU * 3.02 * f * t + 1) * np.exp(-t * 6)
    y *= 1 + 0.08 * np.sin(TAU * 7 * t)
    frappe = passe_bande(_bruit(n, int(f) + 55), 2000, 8000) * np.exp(-t * 400) * 0.2
    return fondu((y + frappe) * vel, 0.002, n / SR - 0.3, 0.3)


@lie(0.85, 0.3, (70, 120), (14, 24))
def violon(f: float, duree: float, vel: float = 0.7) -> np.ndarray:
    """Violon solo : archet, vibrato marqué, brillant."""
    e = _ech("violon", "violon", f, duree, vel, relache=lie_relache(0.15))
    if e is not None:
        return e
    rel = lie_relache(0.15)
    n = ech(duree + rel)
    fr = vibrato(f, n, vitesse=5.8, cents=22, retard=0.15)
    ph = _ph(fr)
    phm = ph % 1.0
    dent = 2 * phm - 1 - _polyblep(phm, np.clip(fr / SR, 1e-6, 0.5))
    y = dent * 0.7 + np.sin(TAU * ph) * 0.3
    y = passe_bande(y, 250, 5500, 2)
    y = y + 0.4 * passe_bande(y, 2500, 3500, 1)
    archet = passe_bande(_bruit(n, int(f) + 57), 2000, 8000) * 0.02
    return fondu((y + archet) * 0.7 * (0.35 + 0.65 * vel), lie_attaque(0.06), duree, rel)
