"use client";

import { useMusique } from "@/components/musique/Musique";
import { activerMusique, reglerMusique } from "@/lib/musique/moteur";
import { CLES_MORCEAUX, MORCEAUX, type CleMorceau } from "@/lib/musique/pistes";
import { Choices, SettingCard, Toggle } from "./ui";

/** Réglages → Son (Lot 113) : la musique du site, gardée sur cet appareil. */
export function SonSettings() {
  const { prefs, piste, joue, attente, chargement, erreur } = useMusique();
  const etat = !prefs.active
    ? "Coupée."
    : erreur
      ? "Ce navigateur n'a pas pu lire la musique."
      : chargement
        ? "Chargement du morceau…"
        : attente
          ? "Elle démarre au prochain clic ou toucher."
          : joue && piste
            ? `En ce moment : ${MORCEAUX[piste].titre}.`
            : "Activée.";

  return (
    <div className="space-y-5">
      <p className="note-appareil">
        Ces réglages restent sur cet appareil : la musique peut jouer sur ton ordinateur et rester coupée sur ton téléphone.
      </p>

      <SettingCard icon="notes" title="Musique" intro="Des morceaux composés pour le S.I.D., qui changent avec la page. Coupée quand l'onglet est caché, plus bas pendant les mini-jeux.">
        <Toggle checked={prefs.active} onChange={(v) => activerMusique(v)} label="Musique du site" hint={etat} />
        <label className="reglage-ligne">
          <span className="min-w-0 flex-1">
            <span className="reglage-ligne-titre">Volume</span>
            <span className="reglage-ligne-aide">{Math.round(prefs.volume * 100)} %</span>
          </span>
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            value={Math.round(prefs.volume * 100)}
            onChange={(e) => reglerMusique({ volume: Number(e.target.value) / 100 })}
            aria-label="Volume de la musique"
            className="w-40 max-w-[45%] accent-[rgb(var(--c-gold))]"
          />
        </label>
        <Toggle
          checked={prefs.fetes}
          onChange={(v) => reglerMusique({ fetes: v })}
          label="Musique des fêtes"
          hint="Pendant Noël, « Veillée » remplace « Filature » sur tout le site."
        />
      </SettingCard>

      <SettingCard icon="clef" title="Morceau" intro="Selon la page, ou toujours le même.">
        <Choices<"auto" | CleMorceau>
          label="Morceau"
          cols={2}
          value={prefs.morceau}
          onChange={(v) => reglerMusique({ morceau: v })}
          options={[
            { v: "auto", title: "Selon la page", hint: "Le morceau suit l'endroit où tu es." },
            ...CLES_MORCEAUX.map((k) => ({ v: k, title: MORCEAUX[k].titre, hint: MORCEAUX[k].lieu })),
          ]}
        />
        <p className="reglage-intro">Compositions originales du S.I.D., libres de droits (domaine public, CC0). Les sources sont dans le dépôt, dossier scripts/musique.</p>
      </SettingCard>
    </div>
  );
}
