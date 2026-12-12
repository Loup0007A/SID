"""
Rend les morceaux en MP3 dans public/musique/ (<clé>.v<VERSION>.mp3).

    cd sid-website/scripts/musique
    python3 rendre.py                 # tous les morceaux
    python3 rendre.py filature        # un seul
    python3 rendre.py --apercu DOSSIER   # écrit aussi deux tours enchaînés, comme sur le site

Chaque fichier contient la boucle puis sa queue ; la durée de la boucle (à
recopier dans src/lib/musique/pistes.ts) est affichée.
"""

from __future__ import annotations

import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np
from scipy.io import wavfile

from evenements import EVENEMENTS
from evenements2 import EVENEMENTS2
from morceaux import MORCEAUX
from nuances import debut
import synthe
from synthe import SR

import echantillons

if not echantillons.tous_disponibles() and __import__("os").environ.get("SID_SYNTHE") != "1":
    sys.exit(
        "Échantillons absents : python3 echantillons.py telecharge, puis python3 -I echantillons.py prepare "
        "(ou SID_SYNTHE=1 pour un rendu tout en synthèse)."
    )

ICI = Path(__file__).resolve().parent
SORTIE = ICI.parent.parent / "public" / "musique"
# À augmenter quand un morceau change : le nom du fichier change avec (cache d'un an).
VERSION = 6


def encode(st: np.ndarray, chemin: Path) -> None:
    with tempfile.NamedTemporaryFile(suffix=".wav") as f:
        wavfile.write(f.name, SR, (np.clip(st.T, -1, 1) * 32767).astype(np.int16))
        subprocess.run(
            ["ffmpeg", "-loglevel", "error", "-y", "-i", f.name, "-c:a", "libmp3lame", "-b:a", "128k", "-ac", "2", "-metadata", "artist=S.I.D.", "-metadata", "copyright=CC0", str(chemin)],
            check=True,
        )


def main() -> None:
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    apercu = None
    if "--apercu" in sys.argv:
        apercu = Path(sys.argv[sys.argv.index("--apercu") + 1])
        args = [a for a in args if Path(a) != apercu]
    SORTIE.mkdir(parents=True, exist_ok=True)
    for cle, (titre, fabrique) in {**MORCEAUX, **EVENEMENTS, **EVENEMENTS2}.items():
        if args and cle not in args:
            continue
        debut(cle)
        synthe.STATS_ECH.clear()
        st, boucle = fabrique()
        if synthe.STATS_ECH:
            print("   échantillons :", ", ".join(f"{k} {v}" for k, v in sorted(synthe.STATS_ECH.items(), key=lambda x: -x[1])))
        # Fin du fichier : les dernières notes qui sonnent encore s'éteignent sans clic.
        st[:, -int(0.4 * SR) :] *= np.linspace(1, 0, int(0.4 * SR)) ** 2
        crete = 20 * np.log10(np.abs(st).max())
        rms = 20 * np.log10(np.sqrt((st**2).mean()))
        encode(st, SORTIE / f"{cle}.v{VERSION}.mp3")
        print(f"{cle:14s} « {titre} » boucle {boucle:.4f} s, fichier {st.shape[1] / SR:.2f} s, crête {crete:.1f} dB, efficace {rms:.1f} dB")
        if apercu:
            apercu.mkdir(parents=True, exist_ok=True)
            n = int(round(boucle * SR))
            tours = np.zeros((2, 2 * n + st.shape[1]))
            for k in range(3):
                tours[:, k * n : k * n + st.shape[1]] += st
            encode(tours[:, : int(2 * n + 2 * SR)], apercu / f"{cle}-apercu.mp3")
            np.save(apercu / f"{cle}.npy", st.astype(np.float32))


if __name__ == "__main__":
    main()
