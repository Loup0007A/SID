"""
Identité sonore de chaque morceau (Lot 119) : qu'on entende tout de suite
quand la musique change.

Pour chaque morceau, un profil (`PROFILS`, clé = nom passé à `verifie`) :

- **basse** : une vraie ligne de basse générée sur les accords du morceau
  (808 qui glisse, reese qui gronde, slap, basse de synthé, sous-grave tenu,
  pédale d'orgue, tuba, contrebasse à l'archet…), à la place de l'ancienne
  (`remplace`), ou la basse du morceau gardée mais renforcée (`renforce` :
  grave remonté, harmoniques pour qu'elle s'entende aussi sur un téléphone).
  Son niveau est réglé à `niveau` dB de la partie la plus forte.
- **espace** : la pièce où l'on joue (pièce sèche, club, salle, cathédrale,
  caverne, plein air avec écho, sous l'eau…).
- **teinte** : la couleur du son (chaud, brillant, sombre, d'époque, cinéma…).
- **grain** : vinyle, lo-fi, radio, bande, 78 tours, 8 bits, saturé.
- **largeur** : de presque mono (radio, 78 tours) à très large (ambiances) ;
  le grave reste au centre.
- **cibles** : niveau fixe (dB) de certaines pistes, pour les voix solistes
  changées au même lot.

Entrées : `prepare_mix()` et `finit_mix()`, appelées par `morceaux.mixe()`.
"""

from __future__ import annotations

from dataclasses import dataclass, field

import numpy as np

from synthe import (
    SR,
    TAU,
    _bruit,
    basse_808,
    basse_douce,
    basse_reese,
    basse_slap,
    basse_synth,
    cordes,
    grand_orgue,
    passe_bande,
    passe_bas,
    passe_haut,
    sub_sinus,
    tuba,
)


@dataclass
class Profil:
    basse: str | None = None
    remplace: tuple = ()
    renforce: tuple = ()
    niveau: float = -3.0
    espace: str = "salle"
    teinte: str = "neutre"
    grain: str | None = None
    largeur: float = 1.0
    pompe: float = 0.0
    pompe_pistes: tuple = ()
    cibles: dict = field(default_factory=dict)


PROFILS: dict[str, Profil] = {
    # Ambiances
    "filature": Profil(renforce=("basse",), niveau=-3, espace="club", teinte="chaud", grain="vinyle", largeur=0.9),
    "planque": Profil("lofi", remplace=("basse",), niveau=-2, espace="chambre", teinte="sombre", grain="lofi", largeur=0.75, pompe=0.3, pompe_pistes=("piano", "sourdine"), cibles={"sourdine": -18}),
    "bossa": Profil(renforce=("basse",), niveau=-4, espace="terrasse", teinte="brillant", largeur=1.15),
    "brume": Profil("pedale", remplace=("basse",), niveau=-3, espace="cathedrale", teinte="doux", largeur=1.6),
    # Tension
    "infiltration": Profil("808", remplace=("pulsation",), niveau=-1, espace="souterrain", teinte="sombre", largeur=1.2),
    "neon": Profil("synthwave", remplace=("basse",), niveau=-2, espace="plaque", teinte="brillant", grain="bande", largeur=1.35, pompe=0.45, pompe_pistes=("nappe", "arpege")),
    "assaut": Profil("cine", remplace=("sub",), niveau=-2, espace="hall", teinte="cinema", largeur=1.4),
    "rebours": Profil("pulse16", remplace=("basse",), niveau=-2, espace="sec", teinte="clair", largeur=0.85),
    "chambre": Profil("reese", niveau=-2, espace="caverne", teinte="sombre", grain="sature", largeur=1.1),
    "recap": Profil(renforce=("basse",), niveau=-3, espace="salle", teinte="cinema", largeur=1.3),
    "couvre-feu": Profil("reese", remplace=("pulsation",), niveau=-1, espace="entrepot", teinte="sature", largeur=1.1),
    "loi-martiale": Profil(renforce=("tuba", "graves"), niveau=-3, espace="rue", teinte="neutre", largeur=1.0),
    # Jeux
    "jeux": Profil(renforce=("basse",), niveau=-3, espace="sec", grain="8bits", largeur=0.55),
    "poursuite": Profil(renforce=("basse",), niveau=-3, espace="ressort", teinte="vintage", grain="bande", largeur=0.9),
    # Noël
    "veillee": Profil(renforce=("contrebasse",), niveau=-5, espace="salon", teinte="chaud", largeur=1.0),
    "neige": Profil("pedale_douce", niveau=-6, espace="chambre", teinte="doux", largeur=0.9),
    "traineau": Profil(renforce=("basse",), niveau=-3, espace="salle_bal", teinte="brillant", grain="vinyle", largeur=1.1),
    "village": Profil("orgue", remplace=("graves",), niveau=-4, espace="cathedrale", teinte="doux", largeur=1.4, cibles={"violon": -19}),
    # Saint-Valentin
    "roseraie": Profil(renforce=("basse",), niveau=-4, espace="club", teinte="chaud", largeur=1.0, cibles={"saxo": -16}),
    "lettre": Profil(renforce=("basse",), niveau=-4, espace="bistrot", teinte="vintage", grain="vinyle", largeur=0.8),
    "slow": Profil(renforce=("basse",), niveau=-2, espace="plaque", teinte="vintage", grain="radio", largeur=0.6, cibles={"saxo": -17}),
    # Grande Chasse
    "brasombre": Profil("cine", remplace=("sub",), niveau=-1, espace="volcan", teinte="cinema", largeur=1.4),
    "traque": Profil("impulsions", niveau=-2, espace="foret", teinte="sombre", largeur=1.3),
    "trompes": Profil("tuba", remplace=("basse",), niveau=-3, espace="plein_air", teinte="brillant", largeur=1.2),
    # Poisson d'avril
    "farce": Profil("tuba", remplace=("basse",), niveau=-3, espace="sec", teinte="brillant", largeur=1.0, cibles={"steel": -21}),
    "abysses": Profil("pedale", remplace=("basse",), niveau=-3, espace="sous_marin", teinte="sous_marin", largeur=1.6),
    "canular": Profil("tuba", niveau=-4, espace="salon", teinte="vintage", grain="78tours", largeur=0.4),
    # Pâques
    "cloches": Profil(renforce=("pizz",), niveau=-5, espace="eglise", teinte="brillant", largeur=1.2, cibles={"hautbois": -17}),
    "oeufs": Profil(renforce=("pizz",), niveau=-5, espace="plein_air", teinte="clair", largeur=1.1),
    "carillon": Profil("orgue", niveau=-4, espace="cathedrale", teinte="doux", largeur=1.4),
    # 1er mai
    "muguet": Profil(renforce=("basse",), niveau=-5, espace="jardin", teinte="doux", largeur=1.1, cibles={"sifflement": -18}),
    "sous-bois": Profil("pedale_douce", niveau=-5, espace="foret", teinte="doux", largeur=1.6, cibles={"ocarina": -21}),
    "pique-nique": Profil(renforce=("basse",), niveau=-2, espace="plein_air", teinte="clair", largeur=1.0, cibles={"harmonica": -24}),
    # Fête de la musique
    "scene": Profil("slap", remplace=("basse",), niveau=-1, espace="scene", teinte="punch", largeur=1.15),
    "minuit": Profil("house", remplace=("basse",), niveau=-1, espace="club_electro", teinte="brillant", largeur=1.35),
    "kiosque": Profil(renforce=("basse",), niveau=-2, espace="rue", teinte="sature", largeur=1.2),
    "guinguette": Profil(renforce=("basse",), niveau=-4, espace="bistrot", teinte="vintage", grain="vinyle", largeur=0.8, cibles={"violon": -20}),
    # 14 juillet
    "defile": Profil(renforce=("tuba",), niveau=-3, espace="avenue", teinte="brillant", largeur=1.3),
    "pompiers": Profil(renforce=("tuba",), niveau=-2, espace="plein_air", teinte="vintage", grain="radio", largeur=0.9),
    "bouquet": Profil("cine", remplace=("graves",), niveau=-2, espace="grand_air", teinte="cinema", largeur=1.5),
    # Halloween
    "manoir": Profil(renforce=("pizz",), niveau=-3, espace="manoir", teinte="sombre", grain="vinyle", largeur=1.0),
    "citrouilles": Profil(renforce=("basse",), niveau=-3, espace="cave", teinte="vintage", grain="vinyle", largeur=0.8),
    "cimetiere": Profil("drone", niveau=-3, espace="caverne", teinte="sombre", largeur=1.6),
    "chauves-souris": Profil(renforce=("basse",), niveau=-3, espace="sec", grain="8bits", largeur=0.7),
    # 11 novembre
    "bleuets": Profil(renforce=("graves",), niveau=-4, espace="monument", teinte="doux", largeur=1.2),
    "lettres": Profil("arco", niveau=-5, espace="chambre", teinte="chaud", grain="vinyle", largeur=0.8),
    "aube": Profil(renforce=("graves",), niveau=-4, espace="salle", teinte="lumineux", largeur=1.4),
    # Élection
    "proclamation": Profil("orgue", remplace=("graves",), niveau=-3, espace="palais", teinte="brillant", largeur=1.3),
    "campagne": Profil(renforce=("basse",), niveau=-2, espace="meeting", teinte="punch", largeur=1.2),
    "depouillement": Profil("808_lent", remplace=("graves",), niveau=-2, espace="sec", teinte="neutre", largeur=0.9),
}

# Pièces : réverbération (durée, couleur, prédélai), écho éventuel, et dose envoyée.
ESPACES: dict[str, dict] = {
    "sec": dict(duree=0.45, sombre=0.4, predelai=0.004, envoi=0.3),
    "chambre": dict(duree=0.7, sombre=0.65, predelai=0.008, envoi=0.7),
    "cave": dict(duree=0.9, sombre=0.75, predelai=0.01, envoi=0.8),
    "bistrot": dict(duree=0.8, sombre=0.5, predelai=0.01, envoi=0.7),
    "salon": dict(duree=1.0, sombre=0.55, predelai=0.01, envoi=0.8),
    "club": dict(duree=1.2, sombre=0.65, predelai=0.015, envoi=0.8),
    "ressort": dict(duree=1.3, sombre=0.15, predelai=0.0, envoi=0.9),
    "terrasse": dict(duree=1.1, sombre=0.3, predelai=0.01, envoi=0.6),
    "jardin": dict(duree=1.0, sombre=0.3, predelai=0.0, envoi=0.6),
    "scene": dict(duree=1.1, sombre=0.3, predelai=0.015, envoi=0.6, echo=0.11, retour=0.2),
    "plaque": dict(duree=1.8, sombre=0.2, predelai=0.0, envoi=1.0),
    "salle_bal": dict(duree=1.6, sombre=0.35, predelai=0.02, envoi=0.8),
    "club_electro": dict(duree=1.8, sombre=0.4, predelai=0.02, envoi=0.8),
    "salle": dict(duree=2.6, sombre=0.5, predelai=0.03, envoi=1.0),
    "hall": dict(duree=3.2, sombre=0.45, predelai=0.04, envoi=1.1),
    "meeting": dict(duree=2.2, sombre=0.35, predelai=0.03, envoi=0.9, echo=0.32, retour=0.22),
    "palais": dict(duree=3.2, sombre=0.3, predelai=0.035, envoi=1.1),
    "manoir": dict(duree=2.8, sombre=0.6, predelai=0.03, envoi=1.1),
    "foret": dict(duree=2.2, sombre=0.7, predelai=0.02, envoi=0.9),
    "souterrain": dict(duree=2.2, sombre=0.8, predelai=0.02, envoi=1.0),
    "entrepot": dict(duree=2.0, sombre=0.2, predelai=0.025, envoi=0.9),
    "eglise": dict(duree=3.5, sombre=0.4, predelai=0.04, envoi=1.2),
    "monument": dict(duree=4.0, sombre=0.5, predelai=0.05, envoi=1.2),
    "grand_air": dict(duree=3.0, sombre=0.35, predelai=0.05, envoi=1.1),
    "volcan": dict(duree=4.0, sombre=0.75, predelai=0.04, envoi=1.2),
    "caverne": dict(duree=4.5, sombre=0.85, predelai=0.05, envoi=1.3),
    "cathedrale": dict(duree=5.5, sombre=0.55, predelai=0.06, envoi=1.4),
    "sous_marin": dict(duree=4.0, sombre=0.9, predelai=0.03, envoi=1.4),
    "plein_air": dict(duree=0.6, sombre=0.3, predelai=0.0, envoi=0.5, echo=0.28, retour=0.3),
    "rue": dict(duree=1.4, sombre=0.35, predelai=0.02, envoi=0.7, echo=0.35, retour=0.25),
    "avenue": dict(duree=1.8, sombre=0.35, predelai=0.02, envoi=0.8, echo=0.45, retour=0.3),
}

# ---------------------------------------------------------------------------
# Lignes de basse.
# ---------------------------------------------------------------------------

REGISTRES = {"808": (28, 39), "808_lent": (28, 39), "pedale": (28, 39), "pedale_douce": (31, 42), "cine": (26, 37), "drone": (26, 37), "reese": (28, 39), "impulsions": (28, 39), "orgue": (36, 47)}


def _grave(pc_: int, bas: int, haut: int) -> int:
    return next(n for n in range(bas, haut + 1) if n % 12 == pc_)


def _mtof(n: float) -> float:
    return 440.0 * 2 ** ((n - 69) / 12)


def _somme(*sons: np.ndarray) -> np.ndarray:
    """Additionne des sons de longueurs différentes."""
    n = max(x.shape[-1] for x in sons)
    return sum(np.pad(x, (0, n - x.shape[-1])) for x in sons)


def _tenues(A, tpm: int) -> list[tuple[int, float, int]]:
    """Mesures regroupées tant que la basse ne change pas : (mesure, durée en temps, classe de hauteur)."""
    out = []
    for m, acc in enumerate(A, 1):
        x = acc.basse % 12
        if out and out[-1][2] == x:
            out[-1] = (out[-1][0], out[-1][1] + tpm, x)
        else:
            out.append((m, float(tpm), x))
    return out


def genere_basse(p, A, tpm: int, sorte: str) -> None:
    """Pose la ligne de basse `sorte` sur la piste « fondation »."""
    b = p.sec(1)
    bas, haut = REGISTRES.get(sorte, (33, 44))
    P = "fondation"
    if sorte in ("pedale", "pedale_douce", "cine", "drone", "reese", "orgue", "arco"):
        for m, d, x in _tenues(A, tpm):
            n = _grave(x, bas, haut)
            f, duree = _mtof(n), d * b * 0.98
            if sorte == "pedale":
                son = sub_sinus(f, duree, 0.85, attaque=0.3)
            elif sorte == "pedale_douce":
                son = sub_sinus(f, duree, 0.6, attaque=0.7)
            elif sorte == "cine":
                son = _somme(sub_sinus(f, duree, 0.9, attaque=0.04), 0.35 * basse_reese(f * 2, duree, 0.5))
            elif sorte == "drone":
                son = _somme(sub_sinus(f, duree, 0.8, attaque=1.0), 0.5 * basse_reese(f, duree, 0.45))
            elif sorte == "reese":
                son = basse_reese(f, duree, 0.85)
            elif sorte == "orgue":
                son = grand_orgue(f, duree, 0.75)
            else:
                son = cordes(f, duree, 0.75, attaque=0.15, relache=0.5, brillance=900)
            p.joue(P, son, m, 0.0, humain=0)
        return
    precedent = None
    for m, acc in enumerate(A, 1):
        r = _grave(acc.basse % 12, bas, haut)
        quinte = r + 7 if r + 7 <= haut + 2 else r - 5
        if sorte == "808":
            motif = {4: [(0, 1.5, r, 1.0), (1.75, 0.5, r, 0.6), (2.5, 1.4, r, 0.85)], 3: [(0, 2.0, r, 1.0), (2.5, 0.5, r, 0.6)], 6: [(0, 3.0, r, 1.0), (4, 2.0, r, 0.7)]}[tpm]
        elif sorte == "808_lent":
            motif = [(0, float(tpm), r, 1.0)]
        elif sorte == "impulsions":
            motif = {4: [(0, 1.8, r, 1.0), (2, 1.5, r, 0.75)], 3: [(0, 2.5, r, 1.0)], 6: [(0, 2.5, r, 1.0), (3, 2.5, r, 0.7)]}[tpm]
        elif sorte == "synthwave":
            motif = [(i * 0.5, 0.42, r + (12 if i % 2 else 0), 0.9 if i % 2 == 0 else 0.7) for i in range(2 * tpm)]
        elif sorte == "house":
            motif = [(i + 0.5, 0.36, r + 12, 0.85) for i in range(tpm)] + [(tpm - 0.25, 0.2, r + 12, 0.5)]
        elif sorte == "pulse16":
            motif = [(i * 0.25, 0.18, r + (12 if i % 8 == 6 else 0), 0.95 if i % 4 == 0 else 0.55) for i in range(4 * tpm)]
        elif sorte == "lofi":
            motif = [(0, 1.25, r, 1.0), (1.75, 0.25, r, 0.6), (2, 1.0, r, 0.85), (3.5, 0.5, quinte, 0.7)]
        elif sorte == "tuba":
            motif = {4: [(0, 0.8, r, 1.0), (2, 0.8, quinte, 0.85)], 3: [(0, 1.0, r, 1.0)], 6: [(0, 1.6, r, 1.0), (3, 1.6, quinte, 0.85)]}[tpm]
        elif sorte == "slap":
            sept = r + (11 if (acc.basse + 11) % 12 in {v % 12 for v in acc.voix} else 10)
            motif = [(0, 0.4, r, 1.0, False), (0.75, 0.2, r + 12, 0.8, True), (1.0, 0.2, r, 0.5, False), (1.5, 0.25, sept, 0.7, False), (2, 0.4, r, 0.9, False),
                     (2.5, 0.2, quinte, 0.6, False), (2.75, 0.2, r + 12, 0.8, True), (3.25, 0.25, r, 0.6, False), (3.5, 0.4, sept, 0.75, False)]
        else:
            raise KeyError(sorte)
        for ev in motif:
            pos, d, n, v = ev[:4]
            f = _mtof(n)
            if sorte in ("808", "808_lent", "impulsions"):
                son = basse_808(f, d * b, v, depuis=precedent if sorte != "impulsions" and precedent and abs(precedent - f) > 0.5 else None)
            elif sorte in ("synthwave", "house", "pulse16"):
                son = basse_synth(f, d * b, v, brillance={"synthwave": 1.0, "house": 0.7, "pulse16": 0.55}[sorte])
            elif sorte == "lofi":
                son = basse_douce(f, d * b, v) * 1.3
            elif sorte == "tuba":
                son = tuba(f, d * b, v)
            else:
                son = basse_slap(f, d * b, v, pop=ev[4])
            p.joue(P, son, m, pos, humain=0.002)
            precedent = f


def _rms(x: np.ndarray) -> float:
    return float(np.sqrt((x**2).mean()) + 1e-12)


def _renforce(x: np.ndarray) -> np.ndarray:
    """Basse gardée : grave remonté, harmoniques pour qu'elle passe partout."""
    grave = passe_bas(x, 160, 2)
    x = x + 0.9 * grave
    pic = float(np.abs(x).max()) or 1.0
    return x + 0.35 * pic * np.tanh(3.0 * x / pic)


# ---------------------------------------------------------------------------
# Points d'entrée.
# ---------------------------------------------------------------------------


def prepare_mix(p, reglages: dict, rev: dict, contexte: dict) -> tuple[dict, dict]:
    """Avant le mixage : basse, niveaux cibles, pompe, pièce."""
    nom = contexte.get("nom")
    prof = PROFILS.get(nom)
    if prof is None:
        return reglages, rev
    reglages = dict(reglages)
    pistes = p.table.pistes
    for k in prof.remplace:
        pistes.pop(k, None)
    if prof.basse:
        genere_basse(p, contexte["A"], contexte["tpm"], prof.basse)
        pistes = p.table.pistes  # rend les notes liées de la basse (arco)
    for k in prof.renforce:
        if k in pistes:
            pistes[k] = _renforce(pistes[k])
    for k in prof.pompe_pistes:
        if k in pistes and prof.pompe:
            from synthe import pompe

            pistes[k] = pompe(pistes[k], p.bpm, prof.pompe)
    # Niveaux fixes (voix solistes changées).
    for k, db in prof.cibles.items():
        if k in pistes:
            g0, r0, e0 = reglages.get(k, (1.0, 0.2, 0.0))
            reglages[k] = (10 ** (db / 20) / _rms(pistes[k]), r0, e0)
    # La basse à `niveau` dB de la partie la plus forte.
    basses = (["fondation"] if prof.basse else []) + [k for k in prof.renforce if k in pistes]
    autres = [k for k in pistes if k not in basses]
    if basses and autres:
        ref = max(_rms(pistes[k]) * reglages.get(k, (1.0, 0.2, 0.0))[0] for k in autres)
        for k in basses:
            _, r0, e0 = reglages.get(k, (1.0, 0.05, 0.0))
            reglages[k] = (ref * 10 ** (prof.niveau / 20) / _rms(pistes[k]), min(r0, 0.08), 0.0)
    # La pièce.
    esp = ESPACES[prof.espace]
    envoi = esp["envoi"]
    reglages = {k: (g, r * envoi, e) for k, (g, r, e) in reglages.items()}
    rev = {**rev, "duree": esp["duree"], "sombre": esp["sombre"], "predelai": esp["predelai"]}
    if "echo" in esp:
        rev["echo"] = esp["echo"]
        rev["retour"] = esp["retour"]
        reglages = {k: (g, r, max(e, 0.12) if k not in basses else 0.0) for k, (g, r, e) in reglages.items()}
    return reglages, rev


def _plateau(x: np.ndarray, fc: float, gain_db: float, haut: bool) -> np.ndarray:
    g = 10 ** (gain_db / 20) - 1
    return x + g * (passe_haut(x, fc, 2) if haut else passe_bas(x, fc, 2))


def _cloche_eq(x: np.ndarray, f1: float, f2: float, gain_db: float) -> np.ndarray:
    return x + (10 ** (gain_db / 20) - 1) * passe_bande(x, f1, f2, 1)


def _pleurage(x: np.ndarray, boucle: float, profondeur: float, graine: int = 71) -> np.ndarray:
    """Pleurage de bande ou de disque, périodique sur la boucle (pas de saut à la couture)."""
    n = x.shape[1]
    t = np.arange(n) / SR
    k = max(1, round(boucle * 0.55))
    d = profondeur * SR * (0.5 + 0.5 * np.sin(TAU * k * t / boucle)) + 0.3 * profondeur * SR * np.sin(TAU * 3 * k * t / boucle + 1)
    idx = np.clip(np.arange(n) - d, 0, n - 1)
    return np.stack([np.interp(idx, np.arange(n), x[c]) for c in range(2)])


def _craquements(n: int, densite: float, niveau: float, graine: int = 73) -> np.ndarray:
    rng = np.random.default_rng(graine)
    out = np.zeros((2, n))
    for i in rng.integers(0, n - 200, int(densite * n / SR)):
        clic = rng.standard_normal(60) * np.exp(-np.arange(60) / 8) * rng.uniform(0.3, 1.0)
        out[:, i : i + 60] += clic * niveau
    souffle = passe_bande(_bruit(n, graine), 2000, 9000) * niveau * 0.08
    return passe_haut(out, 1200) + souffle


def finit_mix(sec: np.ndarray, p, contexte: dict) -> np.ndarray:
    """Après le mixage : teinte, grain, largeur (le grave reste au centre)."""
    prof = PROFILS.get(contexte.get("nom"))
    if prof is None:
        return sec
    x = sec
    pic = float(np.abs(x).max()) or 1.0
    t = prof.teinte
    if t == "chaud":
        x = _plateau(_plateau(x, 220, 2.5, False), 6000, -3.5, True)
    elif t == "brillant":
        x = _cloche_eq(_plateau(x, 5000, 3.5, True), 250, 450, -2.0)
    elif t == "clair":
        x = _plateau(x, 4000, 2.0, True)
    elif t == "lumineux":
        x = _plateau(x, 8000, 2.5, True)
    elif t == "sombre":
        x = _plateau(passe_bas(x, 5500, 1) * 0.6 + x * 0.4, 120, 2.5, False)
    elif t == "doux":
        x = _plateau(x, 4000, -4.0, True)
    elif t == "cinema":
        x = _cloche_eq(_plateau(_plateau(x, 90, 3.5, False), 8000, 2.0, True), 600, 1200, -2.0)
    elif t == "punch":
        x = _cloche_eq(_plateau(x, 110, 2.5, False), 1200, 2500, 2.5)
    elif t == "vintage":
        x = _cloche_eq(passe_bas(x, 7000, 2), 800, 1600, 2.0)
    elif t == "sature":
        x = passe_bas(np.tanh(2.2 * x / pic) * pic * 0.7, 9000, 2)
    elif t == "sous_marin":
        bloc = 2048
        n = x.shape[1]
        sortie = np.zeros_like(x)
        tt = np.arange(n) / SR
        k = max(1, round(p.boucle * 0.12))
        coupure = 1400 + 900 * np.sin(TAU * k * tt / p.boucle)
        for i in range(0, n, bloc):
            a, b_ = max(0, i - bloc), min(n, i + 2 * bloc)
            sortie[:, i : i + bloc] = passe_bas(x[:, a:b_], float(coupure[i]), 2)[:, i - a : i - a + bloc]
        x = sortie * 0.75 + passe_bas(x, 400, 2) * 0.4
    g = prof.grain
    if g == "vinyle":
        x = _pleurage(x, p.boucle, 0.0006) + _craquements(x.shape[1], 6, pic * 0.05)
    elif g == "lofi":
        x = passe_bas(_pleurage(x, p.boucle, 0.0014), 4200, 2)
        pas = pic / 2**10
        x = np.round(x / pas) * pas + _craquements(x.shape[1], 9, pic * 0.06)
    elif g == "radio":
        x = _cloche_eq(passe_bas(passe_haut(np.tanh(1.4 * x / pic) * pic, 55, 2), 4500, 2), 900, 2200, 3.0)
    elif g == "78tours":
        x = _cloche_eq(passe_bas(passe_haut(_pleurage(x, p.boucle, 0.0009), 45, 2), 5000, 2), 700, 2000, 3.0) + _craquements(x.shape[1], 22, pic * 0.12)
    elif g == "bande":
        x = passe_bas(np.tanh(1.3 * x / pic) * pic, 12000, 2)
        x = _pleurage(x, p.boucle, 0.0004)
    elif g == "8bits":
        n = x.shape[1]
        idx = (np.arange(n) // 3) * 3
        x = x[:, idx]
        pas = pic / 2**7
        x = passe_bas(np.round(x / pas) * pas, 9000, 2)
    elif g == "sature":
        x = np.tanh(1.8 * x / pic) * pic * 0.8
    # Largeur : côtés élargis ou resserrés au-dessus de 150 Hz, grave au centre.
    milieu = (x[0] + x[1]) / 2
    cotes = (x[0] - x[1]) / 2
    cotes = passe_haut(cotes, 150, 2) * prof.largeur
    return np.stack([milieu + cotes, milieu - cotes])
