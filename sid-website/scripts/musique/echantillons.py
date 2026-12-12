"""
Échantillons enregistrés (Lot 122).

Les instruments acoustiques (piano, cordes, cuivres, bois, saxo, maillets,
timbales, batterie acoustique…) ne sont plus calculés : ils jouent de vraies
notes enregistrées, tirées de deux banques du domaine public (CC0) de
Versilian Studios :

- VS Chamber Orchestra 2, Community Edition (orchestre) ;
- Versilian Community Sample Library (piano, saxo, percussions…).

Les fichiers ne sont pas dans le dépôt : `python3 echantillons.py telecharge`
les récupère (seulement les dossiers utiles, au commit noté ici), puis
`python3 -I echantillons.py prepare` les découpe et les range dans un cache
(`SID_ECHANTILLONS`, par défaut ~/.cache/sid-echantillons). Sans ce cache,
les instruments retombent sur leur synthèse d'origine.

Préparation : chaque note est mise en mono (sauf piano, pupitres de cordes,
orgue, vibraphone, cymbale, cloches), au début de l'attaque, à 44,1 kHz, au
même niveau. Sa hauteur est mesurée (les banques ne numérotent pas toutes les
octaves de la même façon) et corrigée au cent près.

Jeu : la couche de nuance suit la force de la note, la hauteur la plus proche
est transposée (interpolation cubique), une note tenue plus longue que
l'enregistrement boucle sur sa partie stable avec des fondus croisés, et les
notes liées (phrase.py) partent de la partie tenue de l'enregistrement en
glissant depuis la note précédente.
"""

from __future__ import annotations

import json
import math
import os
import re
import subprocess
import sys
from pathlib import Path

import numpy as np

SR = 44100

BANQUES = {
    "vsco": {
        "url": "https://github.com/sgossner/VSCO-2-CE",
        "commit": "440300901dfe9275fd84e0b7763af1f8443ae62e",
        "dossier": "vsco-2-ce",
        "nom": "VS Chamber Orchestra 2: Community Edition (Versilian Studios, CC0)",
    },
    "vcsl": {
        "url": "https://github.com/sgossner/VCSL",
        "commit": "c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e",
        "dossier": "vcsl",
        "nom": "Versilian Community Sample Library (Versilian Studios, CC0)",
    },
}

# nom: banque, dossier, filtre sur le nom de fichier, tenu (boucle) ou non,
# stéréo, durée gardée (s), hauteur (False = sans hauteur), étouffé (le son
# s'arrête quand la note finit : piano, pincé ; sinon il résonne).
INSTRUMENTS: dict[str, dict] = {
    "violons": dict(banque="vsco", dossier="Strings/Violin Section/susVib", tenu=True, stereo=True),
    "altos": dict(banque="vsco", dossier="Strings/Viola Section/susvib", tenu=True, stereo=True),
    "violoncelles": dict(banque="vsco", dossier="Strings/Cello Section/susvib", tenu=True, stereo=True),
    "violon": dict(banque="vsco", dossier="Strings/Solo Violin/Arco Vib", tenu=True),
    "contrebasse_arco": dict(banque="vsco", dossier="Strings/Solo Contrabass/SusVib", tenu=True),
    "contrebasse_pizz": dict(banque="vsco", dossier="Strings/Solo Contrabass/Pizz", etouffe=True, garde=3.0),
    "trompette": dict(banque="vsco", dossier="Brass/Trumpet/sus", tenu=True),
    "trompette_stac": dict(banque="vsco", dossier="Brass/Trumpet/stac", garde=1.2),
    "trompette_sourdine": dict(banque="vsco", dossier="Brass/Trumpet/straightM-sus", tenu=True),
    "cor": dict(banque="vsco", dossier="Brass/F Horn/sus", tenu=True),
    "cor_stac": dict(banque="vsco", dossier="Brass/F Horn/stac", garde=1.2),
    "trombone": dict(banque="vsco", dossier="Brass/Tenor Trombone/sus", tenu=True),
    "trombone_stac": dict(banque="vsco", dossier="Brass/Tenor Trombone/stac", garde=1.2),
    "tuba": dict(banque="vsco", dossier="Brass/Tuba/sus", tenu=True),
    "tuba_stac": dict(banque="vsco", dossier="Brass/Tuba/stac", garde=1.2),
    "flute": dict(banque="vsco", dossier="Woodwinds/Flute/susvib", tenu=True),
    "flute_stac": dict(banque="vsco", dossier="Woodwinds/Flute/stac", garde=1.0),
    "hautbois": dict(banque="vsco", dossier="Woodwinds/Oboe/Vib", tenu=True),
    "clarinette": dict(banque="vsco", dossier="Woodwinds/Clarinet/susLong", tenu=True),
    "timbales": dict(banque="vsco", dossier="Percussion/Timpani", filtre=r"^Timpani\d_Hit_v", garde=3.0, hauteur="mesure"),
    "piano": dict(banque="vcsl", dossier="Chordophones/Zithers/Grand Piano, Steinway B/Sus", stereo=True, etouffe=True, garde=7.0),
    "saxo": dict(banque="vcsl", dossier="Aerophones/Reed Aerophones/Tenor Saxophone/Vibrato", tenu=True),
    "glockenspiel": dict(banque="vcsl", dossier="Idiophones/Struck Idiophones/Glockenspiel", garde=3.0),
    "xylophone": dict(banque="vcsl", dossier="Idiophones/Struck Idiophones/Xylophone/Medium Mallets", garde=1.5),
    "vibraphone": dict(banque="vcsl", dossier="Idiophones/Struck Idiophones/Vibraphone/Soft Mallets", stereo=True, garde=5.0),
    "cloches_tubes": dict(banque="vcsl", dossier="Idiophones/Struck Idiophones/Tubular Bells 1", stereo=True, garde=7.0),
    "orgue": dict(banque="vcsl", dossier="Aerophones/Edge-blown Aerophones/Pipe Organ/Loud", tenu=True, stereo=True),
    "ocarina": dict(banque="vcsl", dossier="Aerophones/Edge-blown Aerophones/Ocarina, Typical/Sustains/Sus", tenu=True),
    "harmonica": dict(banque="vcsl", dossier="Aerophones/Free Aerophones/Harmonica-Hohner-Special20-C/Sustains/Normal", tenu=True),
    "clavecin": dict(banque="vcsl", dossier="Chordophones/Zithers/Harpsichord, French/Sustains", etouffe=True, garde=4.0),
    "caisse_claire": dict(banque="vcsl", dossier="Membranophones/Struck Membranophones/Snare Drum, Modern 1", filtre=r"_HitSN_v", garde=1.0, hauteur=False),
    "tom": dict(banque="vcsl", dossier="Membranophones/Struck Membranophones/Tom 1/Stick", filtre=r"_HitS_v", garde=1.5, hauteur="mesure"),
    "charleston": dict(banque="vcsl", dossier="Idiophones/Struck Idiophones/Hi-Hat Cymbal", filtre=r"_HitC_v", garde=0.5, hauteur=False),
    "charleston_ouvert": dict(banque="vcsl", dossier="Idiophones/Struck Idiophones/Hi-Hat Cymbal", filtre=r"_HitO_", garde=1.5, hauteur=False),
    "cymbale": dict(banque="vcsl", dossier="Idiophones/Struck Idiophones/Suspended Cymbal 1", filtre=r"_hit_(pp|mp|f|fff)1", stereo=True, garde=4.0, hauteur=False),
    "triangle": dict(banque="vcsl", dossier="Idiophones/Struck Idiophones/Triangles", filtre=r"^Triangle1_Hit_v", garde=2.5, hauteur=False),
    "shaker": dict(banque="vcsl", dossier="Idiophones/Struck Idiophones/Shaker, Small", filtre=r"HighFaster_(Down|Up)", garde=0.6, hauteur=False),
}

NUANCES = {"ppp": 0, "pp": 1, "p": 2, "mp": 3, "mf": 4, "f": 5, "ff": 6, "fff": 7, "soft": 1, "medium": 3, "loud": 5}
NOTES = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}


def dossier_cache() -> Path:
    return Path(os.environ.get("SID_ECHANTILLONS", Path.home() / ".cache" / "sid-echantillons"))


# --- Téléchargement -----------------------------------------------------------


def telecharge() -> None:
    """Clone partiel (seulement les dossiers utiles) de chaque banque, au commit noté."""
    racine = dossier_cache() / "banques"
    racine.mkdir(parents=True, exist_ok=True)
    for cle, b in BANQUES.items():
        cible = racine / b["dossier"]
        dossiers = sorted({i["dossier"] for i in INSTRUMENTS.values() if i["banque"] == cle})
        env = dict(os.environ, GIT_LFS_SKIP_SMUDGE="1")
        if not (cible / ".git").exists():
            subprocess.run(["git", "clone", "-q", "--filter=blob:none", "--no-checkout", b["url"], str(cible)], check=True, env=env)
        subprocess.run(["git", "-C", str(cible), "fetch", "-q", "--filter=blob:none", "origin", b["commit"]], check=True, env=env)
        subprocess.run(["git", "-C", str(cible), "sparse-checkout", "set", "--cone", *dossiers], check=True, env=env)
        subprocess.run(["git", "-C", str(cible), "checkout", "-q", b["commit"]], check=True, env=env)
        print(f"{b['nom']} : {len(dossiers)} dossiers au commit {b['commit'][:10]}")


# --- Préparation --------------------------------------------------------------


def _note(nom: str) -> int | None:
    m = re.search(r"(?:^|[_\- ])([A-G])(#|b)?(-?\d)(?=[_\-. ]|$)", nom)
    if not m:
        return None
    n = NOTES[m.group(1)] + (1 if m.group(2) == "#" else -1 if m.group(2) == "b" else 0)
    return 12 * (int(m.group(3)) + 1) + n  # C4 = 60 ; l'octave réelle est vérifiée à l'oreille (mesure)


def _couche(nom: str) -> int:
    m = re.search(r"_vl?(\d+)(?=[_.]|$)", nom)
    if m:
        return int(m.group(1))
    mots = re.split(r"[_\-. ]", nom.lower())
    for mot in mots:  # nuances écrites d'abord (pp, mf, ff…), puis soft / medium / loud
        if mot in NUANCES and mot not in ("soft", "medium", "loud"):
            return NUANCES[mot]
    for mot in mots:
        if mot in NUANCES:
            return NUANCES[mot]
    return 0


def _yin(x: np.ndarray, fmin: float = 25.0, fmax: float = 2500.0) -> float | None:
    """Hauteur fondamentale (méthode YIN) d'un extrait mono ; None si incertaine."""
    n = len(x)
    if n < 4096:
        return None
    w = 4096
    tmax = int(SR / fmin)
    if tmax * 2 >= n:
        tmax = n // 2 - 1
    res = []
    for debut in np.linspace(0, n - w - tmax - 1, 5).astype(int):
        seg = x[debut : debut + w + tmax]
        if np.sqrt((seg**2).mean()) < 1e-4:
            continue
        cum = np.concatenate([[0.0], np.cumsum(seg**2)])
        e0 = cum[w] - cum[0]
        taus = np.arange(1, tmax)
        et = cum[taus + w] - cum[taus]
        spec = np.fft.rfft(seg, 2 * len(seg))
        corr = np.fft.irfft(spec * np.conj(np.fft.rfft(seg[:w], 2 * len(seg))))[: tmax]
        d = e0 + et - 2 * corr[1:tmax]
        dn = d * taus / np.maximum(np.cumsum(d), 1e-12)
        lo = int(SR / fmax)
        dn[:lo] = 1.0
        cand = np.where(dn < 0.15)[0]
        if not len(cand):
            continue
        i = cand[0]
        while i + 1 < len(dn) and dn[i + 1] < dn[i]:
            i += 1
        if 1 <= i < len(dn) - 1:
            a, b, c = dn[i - 1], dn[i], dn[i + 1]
            i = i + 0.5 * (a - c) / max(a - 2 * b + c, 1e-12)
        res.append(SR / (i + 1))
    if len(res) < 2:
        return None
    m = float(np.median(res))
    return m if np.std(np.log2(res)) < 0.05 else None


def _lit(chemin: Path):
    import soundfile as sf

    x, sr = sf.read(str(chemin), dtype="float32", always_2d=True)
    x = x.T
    if sr != SR:
        from scipy.signal import resample_poly

        g = math.gcd(SR, sr)
        x = resample_poly(x, SR // g, sr // g, axis=1).astype(np.float32)
    return x


def prepare() -> None:
    """Découpe, mesure et range les notes de chaque instrument dans le cache."""
    racine = dossier_cache()
    for nom, inst in INSTRUMENTS.items():
        b = BANQUES[inst["banque"]]
        dossier = racine / "banques" / b["dossier"] / inst["dossier"]
        fichiers = sorted(p for p in dossier.glob("*.wav") if re.search(inst.get("filtre", ""), p.name))
        if not fichiers:
            raise SystemExit(f"{nom} : aucun fichier dans {dossier} (lancer d'abord « telecharge »)")
        sortie = racine / "prep" / nom
        sortie.mkdir(parents=True, exist_ok=True)
        notes = []
        decalages = []
        for i, p in enumerate(fichiers):
            x = _lit(p)
            if not inst.get("stereo"):
                x = x.mean(axis=0, keepdims=True)
            mono = x.mean(axis=0)
            crete = float(np.abs(mono).max()) or 1.0
            debut = int(np.argmax(np.abs(mono) > crete * 0.02))
            debut = max(0, debut - int(0.003 * SR))
            x = x[:, debut:]
            garde = inst.get("garde")
            if garde and x.shape[1] > garde * SR:
                x = x[:, : int(garde * SR)]
                x[:, -int(0.15 * SR) :] *= np.linspace(1, 0, int(0.15 * SR))
            mono = x.mean(axis=0)
            corps = mono[int(0.02 * SR) : int(0.6 * SR)]
            rms = float(np.sqrt((corps**2).mean())) or 1e-6
            x = x / rms * 0.1
            hauteur = inst.get("hauteur", True)
            midi = _note(p.stem) if hauteur is True else None
            f0 = _yin(mono[int(0.08 * SR) : int(1.2 * SR)]) if hauteur else None
            if hauteur == "mesure":
                midi = 69 + 12 * math.log2(f0 / 440) if f0 else None  # hauteur incertaine : note écartée
            elif hauteur is True and midi is not None and f0:
                decalages.append(round((69 + 12 * math.log2(f0 / 440) - midi) / 12))
            fichier = f"{i:04d}.npy"
            np.save(sortie / fichier, np.clip(x * 32767 / 4, -32767, 32767).astype(np.int16))
            notes.append({"fichier": fichier, "source": p.name, "midi": midi, "f0": f0, "couche": _couche(p.stem), "longueur": x.shape[1]})
        # Octave de la banque : la plus fréquente entre le nom et la hauteur entendue.
        octave = int(np.median(decalages)) if decalages else 0
        for n in notes:
            if hauteur_est(inst) and n["midi"] is not None and inst.get("hauteur", True) is True:
                m = n["midi"] + 12 * octave
                if n["f0"]:
                    mesure = 69 + 12 * math.log2(n["f0"] / 440)
                    if abs(mesure - m) < 1.5:
                        m = mesure  # accord au cent près (et note mal nommée d'un demi-ton)
                n["midi"] = m
        couches = sorted({n["couche"] for n in notes})
        for n in notes:
            n["couche"] = couches.index(n["couche"])
        (sortie / "index.json").write_text(json.dumps({"instrument": nom, "octave": octave, "couches": len(couches), "notes": notes}, indent=0))
        print(f"{nom:20s} {len(notes):4d} notes, {len(couches)} couches, octave {octave:+d}")


def hauteur_est(inst: dict) -> bool:
    return inst.get("hauteur", True) is not False


# --- Jeu ----------------------------------------------------------------------

_CHARGES: dict[str, dict] = {}
_DISPO: dict[str, bool] = {}


def disponible(nom: str) -> bool:
    if os.environ.get("SID_SYNTHE") == "1":
        return False
    if nom not in _DISPO:
        _DISPO[nom] = (dossier_cache() / "prep" / nom / "index.json").exists()
    return _DISPO[nom]


def tous_disponibles() -> bool:
    return all(disponible(n) for n in INSTRUMENTS)


def _instrument(nom: str) -> dict:
    if nom not in _CHARGES:
        d = dossier_cache() / "prep" / nom
        idx = json.loads((d / "index.json").read_text())
        for n in idx["notes"]:
            n["x"] = np.load(d / n["fichier"], mmap_mode="r")
        _CHARGES[nom] = idx
    return _CHARGES[nom]


def _hermite(x: np.ndarray, pos: np.ndarray) -> np.ndarray:
    """Lecture à positions fractionnaires (interpolation cubique d'Hermite), x de forme (c, L)."""
    L = x.shape[1]
    i = np.floor(pos).astype(np.int64)
    u = (pos - i).astype(np.float32)
    def at(k):
        return x[:, np.clip(i + k, 0, L - 1)]
    y0, y1, y2, y3 = at(-1), at(0), at(1), at(2)
    c1 = 0.5 * (y2 - y0)
    c2 = y0 - 2.5 * y1 + 2 * y2 - 0.5 * y3
    c3 = 0.5 * (y3 - y0) + 1.5 * (y1 - y2)
    return ((c3 * u + c2) * u + c1) * u + y1


def _zone_tenue(x: np.ndarray) -> tuple[int, int]:
    """Début et fin de la partie stable d'une note tenue (après l'attaque, avant que le
    musicien ne relâche), d'après son enveloppe."""
    m = x.mean(axis=0)
    w = int(0.02 * SR)
    L = len(m) // w
    env = np.sqrt((m[: L * w].reshape(L, w) ** 2).mean(axis=1)) + 1e-9
    corps = env[int(0.15 * SR / w) : max(int(0.15 * SR / w) + 1, int(L * 0.6))]
    seuil = np.median(corps) * 10 ** (-6 / 20)
    stable = np.where(env >= seuil)[0]
    if not len(stable):
        return int(0.1 * SR), len(m)
    fin = (stable[-1] + 1) * w - int(0.05 * SR)
    debut = next((i * w for i in stable if i * w >= 0.25 * SR), int(0.25 * SR))
    if fin - debut < 0.6 * SR:
        debut = max(int(0.1 * SR), fin - int(0.6 * SR))
    return int(debut), int(min(fin, len(m)))


def _prolonge(x: np.ndarray, besoin: int, rng, zone: tuple[int, int]) -> np.ndarray:
    """Allonge une note tenue en bouclant sa partie stable, fondus croisés à puissance constante."""
    a, b = zone
    if besoin <= b:
        return x
    f = min(int(0.18 * SR), (b - a) // 3)
    morceaux = [x[:, :b]]
    total = b
    r = np.linspace(0, 1, f, dtype=np.float32)
    sortie_, entree = np.cos(r * np.pi / 2), np.sin(r * np.pi / 2)
    while total < besoin + f:
        d = int(rng.uniform(a, max(a + 1, b - f - int(0.4 * SR))))
        seg = x[:, d:b].copy()
        prec = morceaux[-1]
        fondu = prec[:, -f:] * sortie_ + seg[:, :f] * entree
        morceaux[-1] = prec[:, :-f]
        morceaux.append(fondu)
        morceaux.append(seg[:, f:])
        total += seg.shape[1] - f
    y = np.concatenate(morceaux, axis=1)
    # La partie bouclée garde le niveau atteint à la fin de l'enregistrement : pas de creux
    # ni de houle quand une boucle commence dans un passage plus faible du musicien.
    m = y.mean(axis=0)
    w = int(0.25 * SR)
    env = np.sqrt(np.convolve(m**2, np.ones(w, dtype=np.float32) / w, mode="same")) + 1e-6
    cible = float(env[max(0, b - int(0.3 * SR)) : b].mean())
    g = np.ones(len(m), dtype=np.float32)
    g[b:] = np.clip(cible / env[b:], 0.5, 2.5)
    g = np.convolve(g, np.ones(int(0.05 * SR), dtype=np.float32) / int(0.05 * SR), mode="same")
    g[: b - int(0.03 * SR)] = 1.0
    return y * g


# Au-delà, une note transposée sonne faux (timbre de Mickey ou de géant).
LIMITE_TRANSPOSITION = 7.0


def joue(nom: str, f: float | None, duree: float, vel: float, relache: float = 0.15, attaque: float = 0.0, fr: np.ndarray | None = None, lie: dict | None = None, rng=None) -> np.ndarray | None:
    """Une note de l'instrument `nom`. Rend (n,) en mono, (2, n) en stéréo, None hors tessiture.

    `fr` : hauteur au cours du temps (glissés) ; `lie` : {"entree": fondu, "sortie": fondu}
    pour une note liée (phrase.py)."""
    inst = INSTRUMENTS[nom]
    idx = _instrument(nom)
    rng = rng or np.random.default_rng()
    couche = int(round(min(max(vel, 0.0), 1.0) * (idx["couches"] - 1) * 1.15 - 0.1))
    couche = min(max(couche, 0), idx["couches"] - 1)
    toutes = [n for n in idx["notes"] if n["midi"] is not None or not hauteur_est(inst)]
    notes = [n for n in toutes if n["couche"] == couche] or toutes
    if f is not None and hauteur_est(inst):
        cible = 69 + 12 * math.log2(f / 440)
        ecart = min(abs(n["midi"] - cible) for n in notes)
        if ecart > 3:  # cette nuance n'a pas été enregistrée si près : une autre fera mieux
            notes = toutes
            ecart = min(abs(n["midi"] - cible) for n in notes)
        if ecart > LIMITE_TRANSPOSITION:
            return None  # hors de la tessiture enregistrée : la synthèse reprend la main
        notes = [n for n in notes if abs(n["midi"] - cible) <= ecart + 0.3]
    n_ = notes[int(rng.integers(len(notes)))]
    x = np.asarray(n_["x"], dtype=np.float32) * (4 / 32767)
    tenu = inst.get("tenu", False)
    sortie = relache if not (lie and lie.get("sortie")) else lie["sortie"]
    n = int((duree + sortie) * SR)
    if not tenu and not inst.get("etouffe"):
        n = max(n, x.shape[1])  # maillets, cloches, percussions : ça résonne
    n = max(n, 16)
    if f is not None and hauteur_est(inst):
        fs = 440 * 2 ** ((n_["midi"] - 69) / 12)
        fr_ = np.full(n, f, dtype=np.float64) if fr is None else fr[:n]
        if len(fr_) < n:
            fr_ = np.concatenate([fr_, np.full(n - len(fr_), fr_[-1])])
        pas = fr_ / fs
    else:
        pas = np.ones(n)
    depart = 0.0
    if lie and lie.get("entree"):
        depart = min(0.12 * SR, x.shape[1] * 0.2)  # on entre dans la partie tenue, sans nouvelle attaque
    pos = depart + np.concatenate([[0.0], np.cumsum(pas[:-1])])
    if tenu:
        if "zone" not in n_:
            n_["zone"] = _zone_tenue(x)
        x = _prolonge(x, int(pos[-1]) + 8, rng, n_["zone"])
    y = _hermite(x, pos)
    y[:, pos >= x.shape[1] - 2] = 0.0
    # Enveloppe : attaque ajoutée (nappes), fondu d'entrée liée, extinction.
    t = np.arange(n) / SR
    env = np.ones(n, dtype=np.float32)
    entree = lie.get("entree") if lie else None
    if entree:
        env *= np.clip(t / entree, 0, 1)
    elif attaque > 0.05:
        env *= np.clip(t / attaque, 0, 1)
    if tenu or inst.get("etouffe") or (lie and lie.get("sortie")):
        r = np.clip((t - duree) / max(sortie, 1e-3), 0, 1)
        env *= 0.5 + 0.5 * np.cos(np.pi * r)
    y = y * env
    force = (0.3 + 0.7 * vel) ** 1.3
    y = y * force
    return y[0] if y.shape[0] == 1 else y


if __name__ == "__main__":
    action = sys.argv[1] if len(sys.argv) > 1 else ""
    if action == "telecharge":
        telecharge()
    elif action == "prepare":
        prepare()
    else:
        print("usage : python3 echantillons.py telecharge | python3 -I echantillons.py prepare")
