"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import clsx from "clsx";
import { MODES, OptionsPistes, useMusique } from "@/components/musique/Musique";
import { activerMusique, ajouterFichiers, choixEvenement, ecouter, ecoutes, effacerEcoutes, effacerFichier, infosPiste, reglerMusique, type Mode } from "@/lib/musique/moteur";
import { MAX_PERSO } from "@/lib/musique/perso";
import { CLES_LIEUX, CLES_MORCEAUX, GENRES, LIEUX, MORCEAUX, MUSIQUES_EVENEMENT, ORDRE_EVENEMENTS, ORDRE_GENRES, estMorceau, nomEvenement, periodeEvenement, type Evenement, type Piste } from "@/lib/musique/pistes";
import { Choices, SettingCard, Toggle } from "./ui";

const duree = (s: number) => (s < 59.5 ? `${Math.round(s)} s` : `${Math.floor(s / 60)} min ${String(Math.round(s % 60)).padStart(2, "0")}`);
const poids = (o: number) => `${(o / 1048576).toFixed(o < 10485760 ? 1 : 0).replace(".", ",")} Mo`;
/** Temps d'écoute lisible : « 12 min », « 3 h 05 ». */
const temps = (s: number) => (s < 3600 ? `${Math.max(1, Math.round(s / 60))} min` : `${Math.floor(s / 3600)} h ${String(Math.round((s % 3600) / 60)).padStart(2, "0")}`);

const FORMATS = "audio/*,.mp3,.ogg,.oga,.opus,.m4a,.aac,.wav,.flac,.webm";

/** Réglages → Son (Lots 113-117) : la musique du site, gardée sur cet appareil. */
export function SonSettings() {
  const { prefs, piste, essai, persos, evenement, joue, attente, chargement, erreur } = useMusique();
  const evenements: Evenement[] = evenement === "election_force" ? [...ORDRE_EVENEMENTS, "election_force"] : ORDRE_EVENEMENTS;
  const [ajout, setAjout] = useState<{ en: boolean; erreurs: string[] }>({ en: false, erreurs: [] });
  const [aEffacer, setAEffacer] = useState<string | null>(null);
  const [survol, setSurvol] = useState(false);
  const champ = useRef<HTMLInputElement>(null);
  // En quittant les réglages, l'extrait s'arrête.
  useEffect(() => () => ecouter(null), []);
  // Temps d'écoute, relu de temps en temps (il avance pendant que la musique joue).
  const [top, setTop] = useState<ReturnType<typeof ecoutes>>([]);
  useEffect(() => {
    const lire = () => setTop(ecoutes());
    lire();
    const t = setInterval(lire, 15000);
    return () => clearInterval(t);
  }, [piste]);
  useEffect(() => {
    if (!aEffacer) return;
    const t = setTimeout(() => setAEffacer(null), 4000);
    return () => clearTimeout(t);
  }, [aEffacer]);

  const etat = !prefs.active
    ? "Coupée."
    : erreur
      ? "Ce navigateur n'a pas pu lire la musique."
      : chargement
        ? "Chargement du morceau…"
        : attente
          ? "Elle démarre au prochain clic ou toucher."
          : joue && piste && !essai
            ? `En ce moment : ${infosPiste(piste, persos).titre}.`
            : "Activée.";

  const toutes: Piste[] = [...CLES_MORCEAUX, ...persos.map((p) => `perso:${p.id}` as const)];
  const dansListe = (k: Piste) => prefs.liste.includes(k);
  const basculer = (k: Piste) => reglerMusique({ liste: dansListe(k) ? prefs.liste.filter((x) => x !== k) : toutes.filter((x) => x === k || prefs.liste.includes(x)) });
  const boucles = prefs.liste.filter(estMorceau).map((k) => MORCEAUX[k].boucle);
  const moyenne = boucles.length ? boucles.reduce((a, b) => a + b, 0) / boucles.length : 36;

  async function ajouter(fichiers: File[]) {
    if (!fichiers.length) return;
    setAjout({ en: true, erreurs: [] });
    const erreurs = await ajouterFichiers(fichiers);
    setAjout({ en: false, erreurs });
    if (champ.current) champ.current.value = "";
  }

  /** Une ligne de la liste : texte, Écouter, puis Choisir ou la case de la sélection. */
  const ligneMorceau = (k: (typeof CLES_MORCEAUX)[number]) => ligne(k, MORCEAUX[k].titre, `${MORCEAUX[k].style} · boucle de ${duree(MORCEAUX[k].boucle)}`);

  function ligne(cle: Piste, titre: string, aide: string, fin?: ReactNode) {
    const enEcoute = essai === cle;
    const choisi = prefs.mode === "un" ? prefs.unique === cle : prefs.mode === "liste" ? dansListe(cle) : CLES_LIEUX.some((l) => prefs.lieux[l] === cle);
    const ou = prefs.mode === "page" && choisi ? ` · ${CLES_LIEUX.filter((l) => prefs.lieux[l] === cle).map((l) => LIEUX[l].nom).join(", ")}` : "";
    return (
      <li key={cle} className={clsx("son-morceau", choisi && "is-on", piste === cle && joue && "is-joue")}>
        <span className="son-morceau-texte">
          <span className="reglage-ligne-titre break-words">{titre}</span>
          <span className="reglage-ligne-aide">
            {aide}
            {ou}
          </span>
        </span>
        <span className="flex max-w-full flex-wrap items-center gap-2">
          <button type="button" className="son-bouton" aria-pressed={enEcoute} onClick={() => ecouter(enEcoute ? null : cle)} aria-label={`${enEcoute ? "Arrêter" : "Écouter"} : ${titre}`}>
            {enEcoute ? "Arrêter" : "Écouter"}
          </button>
          {prefs.mode === "un" && (
            <button type="button" className="son-bouton plein" aria-pressed={choisi} onClick={() => reglerMusique({ unique: cle })} disabled={choisi}>
              {choisi ? "Choisi" : "Choisir"}
            </button>
          )}
          {prefs.mode === "liste" && (
            <label className="son-case">
              <input type="checkbox" checked={choisi} onChange={() => basculer(cle)} aria-label={`${titre} dans ma sélection`} />
              <span aria-hidden>Dans ma sélection</span>
            </label>
          )}
          {fin}
        </span>
      </li>
    );
  }

  return (
    <div className="space-y-5">
      <p className="note-appareil">
        Ces réglages restent sur cet appareil : la musique peut jouer sur ton ordinateur et rester coupée sur ton téléphone.
      </p>

      <SettingCard icon="notes" title="Musique" intro={`${CLES_MORCEAUX.length} morceaux composés pour le S.I.D. Coupée quand l'onglet est caché, plus bas pendant les mini-jeux.`}>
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

        {prefs.mode === "page" && prefs.fetes && evenement && (
          <p className="son-avis" role="note">
            En ce moment, les morceaux de l&apos;événement ({nomEvenement(evenement)}) passent avant ces choix, sauf dans les mini-jeux et le récap.{" "}
            <button type="button" className="font-bold underline underline-offset-2" onClick={() => reglerMusique({ fetes: false })}>
              Garder mes choix
            </button>
          </p>
        )}
        {prefs.mode !== "page" && evenement && (
          <p className="reglage-intro">Ton choix passe aussi pendant les événements ({nomEvenement(evenement)} en ce moment).</p>
        )}
        {prefs.mode === "page" && (
          <div className="space-y-2">
            {CLES_LIEUX.map((l) => (
              <label key={l} className="reglage-ligne">
                <span className="min-w-0 flex-1">
                  <span className="reglage-ligne-titre">{LIEUX[l].nom}</span>
                  <span className="reglage-ligne-aide">{LIEUX[l].aide}</span>
                </span>
                <select className="son-choix" value={prefs.lieux[l]} onChange={(e) => reglerMusique({ lieux: { ...prefs.lieux, [l]: e.target.value as Piste } })} aria-label={`Morceau : ${LIEUX[l].nom}`}>
                  <OptionsPistes persos={persos} />
                </select>
              </label>
            ))}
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
              options={[1, 2, 3, 5].map((n) => ({ v: String(n), title: n === 1 ? "1 tour" : `${n} tours`, hint: `Environ ${duree(n * moyenne)}` }))}
            />
            <p className="reglage-intro">Coche les morceaux de ta sélection ci-dessous. Tes propres fichiers passent une fois chacun.</p>
          </div>
        )}
      </SettingCard>

      <SettingCard icon="firework" title="Événements" intro="Chaque événement du site a trois ou quatre morceaux, joués à la suite pendant qu'il est affiché. Tous restent au choix toute l'année, dans les listes et ci-dessous.">
        <Toggle
          checked={prefs.fetes}
          onChange={(v) => reglerMusique({ fetes: v })}
          label="Musique de l'événement en priorité"
          hint={`Avec « Selon l'endroit » : pendant un événement, ses morceaux passent partout sauf dans les mini-jeux et le récap. « Toujours le même » et « Ma sélection » gardent ton choix.${evenement ? ` En ce moment : ${nomEvenement(evenement)}.` : ""}`}
        />
        <div className="space-y-2">
          {evenements.map((ev) => (
            <label key={ev} className={clsx("reglage-ligne", ev === evenement && "son-en-cours")}>
              <span className="min-w-0 flex-1">
                <span className="reglage-ligne-titre">
                  {nomEvenement(ev)}
                  {ev === evenement && <span className="son-badge">En ce moment</span>}
                </span>
                <span className="reglage-ligne-aide">{periodeEvenement(ev)}</span>
              </span>
              <select className="son-choix" value={choixEvenement(prefs, ev)} onChange={(e) => reglerMusique({ evenements: { [ev]: e.target.value as Piste | "tous" } })} aria-label={`Morceau : ${nomEvenement(ev)}`}>
                <OptionsPistes persos={persos} tous={`Ses ${MUSIQUES_EVENEMENT[ev].length} morceaux`} />
              </select>
            </label>
          ))}
        </div>
      </SettingCard>

      {top.length > 0 && (
        <SettingCard icon="trophy" title="Tes plus écoutés" intro={`Temps passé à écouter chaque morceau sur cet appareil : ${temps(top.reduce((a, x) => a + x.secondes, 0))} en tout. Les extraits ne comptent pas.`}>
          <ol className="space-y-2">
            {top.slice(0, 5).map((x, i) => {
              const enEcoute = essai === x.cle;
              const { titre } = infosPiste(x.cle, persos);
              const part = x.secondes / top[0].secondes;
              return (
                <li key={x.cle} className="son-top">
                  <span className="son-top-rang" aria-hidden>
                    {i + 1}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="reglage-ligne-titre block break-words">{titre}</span>
                    <span className="son-top-barre" aria-hidden>
                      <i style={{ width: `${Math.max(4, part * 100)}%` }} />
                    </span>
                    <span className="reglage-ligne-aide">{temps(x.secondes)}</span>
                  </span>
                  <button type="button" className="son-bouton" aria-pressed={enEcoute} onClick={() => ecouter(enEcoute ? null : x.cle)} aria-label={`${enEcoute ? "Arrêter" : "Écouter"} : ${titre}`}>
                    {enEcoute ? "Arrêter" : "Écouter"}
                  </button>
                </li>
              );
            })}
          </ol>
          <button
            type="button"
            className="son-bouton"
            onClick={() => {
              effacerEcoutes();
              setTop([]);
            }}
          >
            Remettre à zéro
          </button>
        </SettingCard>
      )}
      <SettingCard icon="film" title="Les morceaux" intro="Écoute un extrait, même la musique coupée. Compositions originales du S.I.D., libres de droits (domaine public, CC0), jouées avec des instruments enregistrés par Versilian Studios (eux aussi dans le domaine public) ; les sources sont dans le dépôt, dossier scripts/musique.">
        {ORDRE_GENRES.filter((g) => g !== "fetes").map((g) => (
          <section key={g} aria-label={GENRES[g]}>
            <h3 className="son-genre">{GENRES[g]}</h3>
            <ul className="space-y-2">{CLES_MORCEAUX.filter((k) => MORCEAUX[k].genre === g).map(ligneMorceau)}</ul>
          </section>
        ))}
        <section aria-label={GENRES.fetes}>
          <h3 className="son-genre">{GENRES.fetes}</h3>
          <div className="space-y-2">
            {ORDRE_EVENEMENTS.map((ev) => {
              const cles = MUSIQUES_EVENEMENT[ev].filter((k) => MORCEAUX[k].genre === "fetes");
              return (
                <details key={ev} className="son-groupe" open={ev === evenement || cles.includes(piste as (typeof cles)[number])}>
                  <summary>
                    {nomEvenement(ev)}
                    <span className="reglage-ligne-aide"> · {cles.length} morceaux</span>
                    {ev === evenement && <span className="son-badge">En ce moment</span>}
                  </summary>
                  <ul className="mt-2 space-y-2">{cles.map(ligneMorceau)}</ul>
                </details>
              );
            })}
          </div>
        </section>
      </SettingCard>

      <SettingCard icon="backpack" title="Tes morceaux" intro="Ajoute des fichiers audio de ton appareil. Ils restent dans ce navigateur : rien n'est envoyé au site, personne d'autre ne les entend.">
        <p className="reglage-intro">
          Pour de l&apos;électro façon NoCopyrightSounds, télécharge les morceaux sur{" "}
          <a href="https://ncs.io/" target="_blank" rel="noopener noreferrer" className="font-bold underline underline-offset-2">
            ncs.io
          </a>{" "}
          puis ajoute-les ici. Leurs conditions autorisent les vidéos et les streams, pas la diffusion sur un site : c&apos;est pour ça qu&apos;ils restent sur ton appareil.
        </p>

        <label
          className={clsx("son-ajout", survol && "is-survol", (ajout.en || persos.length >= MAX_PERSO) && "is-off")}
          onDragOver={(e) => {
            e.preventDefault();
            setSurvol(true);
          }}
          onDragLeave={() => setSurvol(false)}
          onDrop={(e) => {
            e.preventDefault();
            setSurvol(false);
            void ajouter([...e.dataTransfer.files]);
          }}
        >
          <input
            ref={champ}
            type="file"
            accept={FORMATS}
            multiple
            className="sr-only"
            disabled={ajout.en || persos.length >= MAX_PERSO}
            onChange={(e) => void ajouter([...(e.target.files ?? [])])}
          />
          <span className="son-bouton plein">{ajout.en ? "Ajout…" : "Ajouter des fichiers"}</span>
          <span className="reglage-ligne-aide">MP3, OGG, M4A, WAV ou FLAC · 40 Mo et {MAX_PERSO} fichiers au plus</span>
        </label>

        {ajout.erreurs.length > 0 && (
          <ul role="alert" className="son-erreurs">
            {ajout.erreurs.map((m) => (
              <li key={m}>{m}</li>
            ))}
          </ul>
        )}

        {persos.length > 0 ? (
          <ul className="space-y-2">
            {persos.map((p) =>
              ligne(
                `perso:${p.id}`,
                p.nom,
                `${duree(p.duree)} · ${poids(p.taille)}`,
                <button
                  type="button"
                  className={clsx("son-bouton", aEffacer === p.id && "danger")}
                  onClick={() => {
                    if (aEffacer !== p.id) return setAEffacer(p.id);
                    setAEffacer(null);
                    void effacerFichier(p.id);
                  }}
                  aria-label={aEffacer === p.id ? `Confirmer : effacer ${p.nom}` : `Effacer ${p.nom}`}
                >
                  {aEffacer === p.id ? "Effacer ?" : "Effacer"}
                </button>,
              ),
            )}
          </ul>
        ) : (
          <p className="reglage-ligne-aide">Aucun fichier pour l&apos;instant. Une fois ajoutés, ils se choisissent comme les autres morceaux.</p>
        )}
      </SettingCard>
    </div>
  );
}
