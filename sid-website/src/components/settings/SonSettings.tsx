"use client";

import { useEffect } from "react";
import clsx from "clsx";
import { MODES, useMusique } from "@/components/musique/Musique";
import { activerMusique, ecouter, reglerMusique, type Mode } from "@/lib/musique/moteur";
import { CLES_LIEUX, CLES_MORCEAUX, LIEUX, MORCEAUX, type CleMorceau } from "@/lib/musique/pistes";
import { Choices, SettingCard, Toggle } from "./ui";

const duree = (s: number) => (s < 59.5 ? `${Math.round(s)} s` : `${Math.floor(s / 60)} min ${String(Math.round(s % 60)).padStart(2, "0")}`);

/** Réglages → Son (Lots 113-114) : la musique du site, gardée sur cet appareil. */
export function SonSettings() {
  const { prefs, piste, essai, joue, attente, chargement, erreur } = useMusique();
  // En quittant les réglages, l'extrait s'arrête.
  useEffect(() => () => ecouter(null), []);

  const etat = !prefs.active
    ? "Coupée."
    : erreur
      ? "Ce navigateur n'a pas pu lire la musique."
      : chargement
        ? "Chargement du morceau…"
        : attente
          ? "Elle démarre au prochain clic ou toucher."
          : joue && piste && !essai
            ? `En ce moment : ${MORCEAUX[piste].titre}.`
            : "Activée.";

  const dansListe = (k: CleMorceau) => prefs.liste.includes(k);
  const basculer = (k: CleMorceau) => reglerMusique({ liste: dansListe(k) ? prefs.liste.filter((x) => x !== k) : CLES_MORCEAUX.filter((x) => x === k || prefs.liste.includes(x)) });

  return (
    <div className="space-y-5">
      <p className="note-appareil">
        Ces réglages restent sur cet appareil : la musique peut jouer sur ton ordinateur et rester coupée sur ton téléphone.
      </p>

      <SettingCard icon="notes" title="Musique" intro="Neuf morceaux composés pour le S.I.D. Coupée quand l'onglet est caché, plus bas pendant les mini-jeux.">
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
            className="min-w-0 max-w-[12rem] flex-1 accent-[#c8261f]"
          />
        </label>
      </SettingCard>

      <SettingCard icon="clef" title="Comment choisir">
        <Choices<Mode> label="Façon de choisir" cols={3} value={prefs.mode} onChange={(v) => reglerMusique({ mode: v })} options={MODES.map((m) => ({ v: m.v, title: m.titre, hint: m.aide }))} />

        {prefs.mode === "page" && (
          <div className="space-y-2">
            {CLES_LIEUX.map((l) => (
              <label key={l} className="reglage-ligne">
                <span className="min-w-0 flex-1">
                  <span className="reglage-ligne-titre">{LIEUX[l].nom}</span>
                  <span className="reglage-ligne-aide">{LIEUX[l].aide}</span>
                </span>
                <select className="son-choix" value={prefs.lieux[l]} onChange={(e) => reglerMusique({ lieux: { ...prefs.lieux, [l]: e.target.value as CleMorceau } })} aria-label={`Morceau : ${LIEUX[l].nom}`}>
                  {CLES_MORCEAUX.map((k) => (
                    <option key={k} value={k}>
                      {MORCEAUX[k].titre}
                    </option>
                  ))}
                </select>
              </label>
            ))}
            <Toggle checked={prefs.fetes} onChange={(v) => reglerMusique({ fetes: v })} label="Musique des fêtes" hint="Pendant Noël, le morceau des fêtes remplace celui du Dossier Central." />
          </div>
        )}

        {prefs.mode === "liste" && (
          <div className="space-y-2">
            <Toggle checked={prefs.hasard} onChange={(v) => reglerMusique({ hasard: v })} label="Au hasard" hint="Sinon, dans l'ordre de la liste." />
            <Choices<string>
              label="Changer de morceau après"
              cols={4}
              value={String(prefs.tours)}
              onChange={(v) => reglerMusique({ tours: Number(v) })}
              options={[1, 2, 3, 5].map((n) => ({ v: String(n), title: n === 1 ? "1 tour" : `${n} tours`, hint: n === 1 ? "Environ 40 s" : `Environ ${Math.round((n * 40) / 60)} min` }))}
            />
            <p className="reglage-intro">Coche les morceaux de ta sélection ci-dessous.</p>
          </div>
        )}
      </SettingCard>

      <SettingCard icon="notes" title="Les morceaux" intro="Écoute un extrait, même la musique coupée. Compositions originales du S.I.D., libres de droits (domaine public, CC0) ; les sources sont dans le dépôt, dossier scripts/musique.">
        <ul className="space-y-2">
          {CLES_MORCEAUX.map((k) => {
            const m = MORCEAUX[k];
            const enEcoute = essai === k;
            const choisi = prefs.mode === "un" ? prefs.unique === k : prefs.mode === "liste" ? dansListe(k) : CLES_LIEUX.some((l) => prefs.lieux[l] === k);
            return (
              <li key={k} className={clsx("son-morceau", choisi && "is-on", piste === k && joue && "is-joue")}>
                <span className="son-morceau-texte">
                  <span className="reglage-ligne-titre">
                    {m.titre}
                    {m.fetes && <span className="son-badge">Noël</span>}
                  </span>
                  <span className="reglage-ligne-aide">
                    {m.style} · boucle de {duree(m.boucle)}
                    {prefs.mode === "page" && choisi ? ` · ${CLES_LIEUX.filter((l) => prefs.lieux[l] === k).map((l) => LIEUX[l].nom).join(", ")}` : ""}
                  </span>
                </span>
                <span className="flex shrink-0 items-center gap-2">
                  <button type="button" className="son-bouton" aria-pressed={enEcoute} onClick={() => ecouter(enEcoute ? null : k)}>
                    {enEcoute ? "Arrêter" : "Écouter"}
                  </button>
                  {prefs.mode === "un" && (
                    <button type="button" className="son-bouton plein" aria-pressed={choisi} onClick={() => reglerMusique({ unique: k })} disabled={choisi}>
                      {choisi ? "Choisi" : "Choisir"}
                    </button>
                  )}
                  {prefs.mode === "liste" && (
                    <label className="son-case">
                      <input type="checkbox" checked={choisi} onChange={() => basculer(k)} aria-label={`${m.titre} dans ma sélection`} />
                      <span aria-hidden>Dans ma sélection</span>
                    </label>
                  )}
                </span>
              </li>
            );
          })}
        </ul>
      </SettingCard>
    </div>
  );
}
