"use client";

import type { CSSProperties, ReactNode } from "react";
import { Bande, Barres, Caviar, Compteur, Embleme, Epingles, Fondu, Radar, Tampon } from "./briques";
import { JOURS, PROFILS, TRAITS, date, duree, nb, z, type Recap } from "@/types/recap";
import { BRAND } from "@/lib/brand";
import { POWERS, type TrollPower } from "@/lib/titles";
import { SIMULATION_SITES, type SimulationKind } from "@/lib/simulationSites";

/** Les planches du dossier, construites à partir des chiffres de l'année. */

export type Planche = {
  cle: string;
  titre: string;
  theme: Theme;
  trame?: "points" | "grille" | "lignes";
  /** Secondes ; 0 : on attend un geste. */
  duree: number;
  /** Moment où un tampon s'abat (pour secouer la carte). */
  tampon?: number;
  lecture: string;
  contenu: ReactNode;
  /** Classes de mise en page en plus (« couverture », « fiche »). */
  classe?: string;
};

export type Theme = { fond: string; texte: string; accent: string; barre: string; sombre?: boolean };

export const T = {
  kraft: { fond: "var(--kraft)", texte: "var(--encre)", accent: "#b3211b", barre: "var(--encre)" },
  veille: { fond: "var(--veille)", texte: "var(--phosphore)", accent: "var(--phosphore)", barre: "var(--phosphore)", sombre: true },
  signal: { fond: "var(--signal)", texte: "var(--papier)", accent: "var(--papier)", barre: "var(--encre)", sombre: true },
  papier: { fond: "var(--papier)", texte: "var(--encre)", accent: "var(--bille)", barre: "var(--encre)" },
  tampon: { fond: "var(--tampon)", texte: "var(--papier)", accent: "var(--kraft)", barre: "var(--encre)", sombre: true },
  bille: { fond: "var(--bille)", texte: "var(--papier)", accent: "var(--kraft)", barre: "var(--encre)", sombre: true },
  vdg: { fond: "var(--vert-de-gris)", texte: "var(--papier)", accent: "var(--kraft)", barre: "var(--encre)", sombre: true },
  tapis: { fond: "var(--tapis)", texte: "var(--papier)", accent: "var(--kraft)", barre: "var(--encre)", sombre: true },
  fluo: { fond: "var(--fluo)", texte: "var(--encre)", accent: "var(--encre)", barre: "var(--encre)" },
  dossier: { fond: "var(--kraft-fonce)", texte: "var(--encre)", accent: "#b3211b", barre: "var(--encre)" },
} satisfies Record<string, Theme>;

/** Taille d'un grand nombre en pochoir pour tenir dans `largeur` (cqw), sans dépasser `max`. */
export const ajuste = (texte: string, largeur: number, max: number) =>
  ({ fontSize: `${Math.min(max, largeur / (0.5 * Math.max(texte.length, 1))).toFixed(1)}cqw` }) as CSSProperties;

const pluriel = (n: number, mot: string, motPluriel = `${mot}s`) => `${nb(n)} ${n > 1 ? motPluriel : mot}`;

/** « Tu fais partie des 10 % … », seulement pour la bonne moitié. */
function Haut({ top, quoi, apres = 2 }: { top: number | null | undefined; quoi: string; apres?: number }) {
  if (!top || top > 50) return null;
  return (
    <Fondu apres={apres} className="recap-petit">
      <span className="rounded-full px-[2.4cqw] py-[0.8cqw]" style={{ background: "color-mix(in srgb, var(--texte) 14%, transparent)" }}>
        {top <= 1 ? "Personne n'a fait mieux" : `Dans les ${top} % ${quoi}`}
      </span>
    </Fondu>
  );
}

/** Sceau dentelé, pour chaque titre obtenu. */
const SCEAU = Array.from({ length: 32 }, (_, k) => {
  const a = (k * Math.PI) / 16 - Math.PI / 2;
  const r = k % 2 ? 15.6 : 19;
  return `${(20 + Math.cos(a) * r).toFixed(2)},${(20 + Math.sin(a) * r).toFixed(2)}`;
}).join(" ");
function Sceau() {
  return (
    <svg viewBox="0 0 40 40" className="h-[8.5cqw] w-[8.5cqw] shrink-0" aria-hidden="true">
      <polygon points={SCEAU} fill="var(--accent)" />
      <circle cx="20" cy="20" r="10.5" fill="none" stroke="var(--fond)" strokeWidth="1.6" />
      <path d="M20 13.5l1.9 4.1 4.4.5-3.3 3 .9 4.4-3.9-2.2-3.9 2.2.9-4.4-3.3-3 4.4-.5z" fill="var(--fond)" />
    </svg>
  );
}

export function construire(r: Recap): Planche[] {
  const L: Planche[] = [];
  const nick = r.agent.nickname;
  const ref = `${BRAND.name.replace(/\./g, "")}/${r.annee}/${
    nick
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, "")
      .slice(0, 10) || "AGENT"
  }`;
  const arrete = r.complete ? `Exercice ${r.annee} complet` : `Arrêté au ${date(r.jusqu_au)}`;

  // 1. Couverture : la chemise kraft, son onglet, la photo agrafée.
  L.push({
    cle: "couverture",
    titre: "Couverture",
    theme: T.kraft,
    classe: "couverture",
    duree: 0,
    tampon: 1.3,
    lecture: `Dossier ${r.annee} de l'agent ${nick}. ${arrete}.`,
    contenu: (
      <>
        <div className="relative space-y-[3cqw]">
          <p className="recap-sur">Réf. {ref}</p>
          <p className="recap-titre">Dossier</p>
          <p className="recap-geant" style={{ fontSize: "40cqw", color: "#b3211b" }}>
            {r.annee}
          </p>
          <div className="flex items-center gap-[4cqw]">
            <Photo r={r} />
            <div className="min-w-0">
              <p className="recap-moyen break-words">Agent {nick}</p>
              {r.agent.titre && <p className="recap-petit">{r.agent.titre}</p>}
              <p className="recap-petit">
                Au S.I.D. depuis le{" "}
                <span className="whitespace-nowrap">{new Date(`${r.agent.depuis}T12:00:00`).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })}</span>
              </p>
            </div>
          </div>
          <div className="pointer-events-none absolute -bottom-[17cqw] right-0">
            <Tampon apres={1.3} rot={-12} taille="8.6cqw" couleur="#b3211b">
              Déclassifié
            </Tampon>
          </div>
        </div>
        <Fondu apres={1.9} className="recap-petit absolute bottom-[12cqw] left-[8cqw] right-[8cqw]">
          {arrete}. Touche pour ouvrir.
        </Fondu>
      </>
    ),
  });

  // 2. Présence.
  const p = r.presence;
  if (p.jours > 0) {
    const pic = p.heures_jour.indexOf(Math.max(...p.heures_jour));
    const trait = r.profil.trait;
    L.push({
      cle: "presence",
      titre: "Présence",
      theme: T.veille,
      trame: "grille",
      duree: 8,
      lecture: `Tu as passé ${nb(p.heures)} heures sur le Dossier Central, ${p.jours} jours de présence. Ton heure : ${pic} h.`,
      contenu: (
        <>
          <p className="recap-sur">Cette année, tu as passé</p>
          <p className="recap-geant" style={ajuste(`${nb(p.heures)}h`, 80, 30)}>
            <Caviar>
              <Compteur valeur={p.heures} format={(v) => nb(v)} />
              <small>h</small>
            </Caviar>
          </p>
          <p className="recap-phrase">sur le Dossier Central.</p>
          <div className="mx-auto w-[62cqw]">
            <Radar minutes={p.heures_jour} />
          </div>
          <Fondu apres={2.4} className="space-y-[1.4cqw]">
            <p className="recap-phrase">
              Ton heure&nbsp;: <b>{pic}&nbsp;h</b>
              {trait && (
                <>
                  {" "}
                  · <b>{TRAITS[trait].nom}</b>
                </>
              )}
            </p>
            <p className="recap-petit">
              {pluriel(p.jours, "jour")} de présence
              {p.record ? `, record le ${date(p.record.jour)}\u00a0: ${duree(p.record.minutes)}` : ""}.
            </p>
            {trait && <p className="recap-petit">{TRAITS[trait].phrase(trait === "nuit" ? p.nuit : p.matin)}</p>}
          </Fondu>
          <Haut top={r.tops.heures} quoi="des agents les plus présents" apres={2.8} />
        </>
      ),
    });
  }

  // 3. Missions.
  const m = r.missions;
  if (m.accomplies > 0) {
    const rang = m.rang_max ? `Rang ${m.rang_max}` : "";
    const tRang = rang.length > 7 ? 7 : 9;
    const lRang = rang ? (rang.length * 0.56 + 1.4) * tRang + 3 : 0;
    L.push({
      cle: "missions",
      titre: "Missions",
      theme: T.signal,
      duree: 7.5,
      tampon: rang ? 1.3 : undefined,
      lecture: `${m.accomplies} missions accomplies.${m.meilleure ? ` La plus dure : ${m.meilleure.titre}, rang ${m.meilleure.rang}.` : ""}`,
      contenu: (
        <>
          <p className="recap-sur">Missions accomplies</p>
          <div className="flex items-end justify-between gap-[3cqw]">
            <p className="recap-geant" style={ajuste(nb(m.accomplies), 84 - lRang, 42)}>
              <Caviar>
                <Compteur valeur={m.accomplies} />
              </Caviar>
            </p>
            {rang && (
              <span className="mb-[4cqw] shrink-0">
                <Tampon apres={1.3} rot={9} taille={`${tRang}cqw`}>
                  {rang}
                </Tampon>
              </span>
            )}
          </div>
          {m.meilleure && (
            <Fondu apres={1.8} className="recap-phrase">
              La plus dure&nbsp;: <b>«&nbsp;{m.meilleure.titre}&nbsp;»</b>, rang&nbsp;{m.meilleure.rang}
              {m.meilleure.prime ? `, ${z(m.meilleure.prime)} à la clé` : ""}.
            </Fondu>
          )}
          <Fondu apres={2.3} className="recap-petit">
            {pluriel(m.rapports, "rapport écrit", "rapports écrits")}
            {m.echouees > 0 ? ` · ${pluriel(m.echouees, "mission ratée", "missions ratées")}, on n'en parle plus.` : "."}
          </Fondu>
          <Haut top={r.tops.missions} quoi="des agents les plus engagés" apres={2.7} />
        </>
      ),
    });
  }

  // 4. Argent.
  const a = r.argent;
  if (a.gagne > 0 || a.depense > 0) {
    L.push({
      cle: "argent",
      titre: "Zénis",
      theme: T.papier,
      trame: "lignes",
      duree: 8.5,
      lecture: `Tu as gagné ${z(a.gagne)} et dépensé ${z(a.depense)}.`,
      contenu: (
        <>
          <div className="grid grid-cols-2 gap-[4cqw]">
            <div className="min-w-0">
              <p className="recap-sur">Gagnés</p>
              <p className="recap-moyen whitespace-nowrap" style={ajuste(z(a.gagne), 38, 11)}>
                <Caviar>
                  <Compteur valeur={a.gagne} format={z} />
                </Caviar>
              </p>
            </div>
            <div className="min-w-0">
              <p className="recap-sur">Dépensés</p>
              <p className="recap-moyen whitespace-nowrap" style={ajuste(z(a.depense), 38, 11)}>
                <Caviar apres={0.75}>
                  <Compteur valeur={a.depense} apres={0.8} format={z} />
                </Caviar>
              </p>
            </div>
          </div>
          <div>
            <p className="recap-sur mb-[1.5cqw]">Solde de chaque mois</p>
            <Barres valeurs={a.mois} couleur="var(--bille)" negatif="#b3211b" />
          </div>
          {a.achat_max && (
            <Fondu apres={1.9} className="recap-recu-ombre">
              <div className="recap-recu">
                <p className="text-[3cqw] uppercase tracking-[0.12em] opacity-70">Ta plus grosse folie</p>
                <p className="flex items-baseline justify-between gap-[3cqw] pt-[1.5cqw] text-[4.4cqw] font-semibold">
                  <span className="min-w-0 break-words">{a.achat_max.nom}</span>
                  <span className="shrink-0">{z(a.achat_max.prix)}</span>
                </p>
                <p className="pt-[1.5cqw] text-[3cqw] opacity-75">
                  {pluriel(a.achats, "achat")} · {pluriel(a.encheres, "enchère gagnée", "enchères gagnées")} · {pluriel(a.bourse, "ordre", "ordres")} en bourse
                </p>
              </div>
            </Fondu>
          )}
          <Haut top={r.tops.gains} quoi="des plus gros gains" apres={2.5} />
        </>
      ),
    });
  }

  // 5. Renommée et titres.
  const rn = r.renommee;
  if (rn.gain > 0 || rn.titres.length > 0) {
    L.push({
      cle: "renommee",
      titre: "Renommée",
      theme: T.tampon,
      duree: 7.5,
      lecture: `Renommée gagnée : ${rn.gain}. Titres obtenus : ${rn.titres.map((t) => t.nom).join(", ") || "aucun"}.`,
      contenu: (
        <>
          <p className="recap-sur">Renommée gagnée</p>
          <p className="recap-geant" style={ajuste(`+${nb(rn.gain)}`, 84, 30)}>
            <Caviar>
              +<Compteur valeur={rn.gain} />
            </Caviar>
          </p>
          {rn.total !== null && (
            <Fondu apres={1.4} className="recap-phrase">
              Tu finis l&apos;année à <b>{nb(rn.total)}</b>.
            </Fondu>
          )}
          {rn.titres.length > 0 && (
            <div className="space-y-[2cqw]">
              <Fondu apres={1.7} className="recap-sur">
                {rn.titres.length > 1 ? `${rn.titres.length} titres obtenus` : "Un titre obtenu"}
              </Fondu>
              <ul className="space-y-[2cqw]">
                {rn.titres.slice(0, 5).map((t, i) => (
                  <li
                    key={t.nom}
                    className="recap-fondu flex items-center gap-[3cqw] rounded-[2cqw] px-[3cqw] py-[2cqw]"
                    style={{ "--retard": `${1.9 + i * 0.18}s`, background: "color-mix(in srgb, var(--papier) 12%, transparent)", boxShadow: "inset 0 0 0 .5cqw var(--accent)" } as CSSProperties}
                  >
                    <Sceau />
                    <span className="min-w-0 flex-1">
                      <b className="block truncate text-[4.6cqw]">{t.nom}</b>
                      <span className="text-[3.2cqw] opacity-85">le {date(t.le)}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      ),
    });
  }

  // 6. Transmissions.
  const msg = r.messages;
  if (msg.envoyes > 0) {
    const g = msg.genres;
    L.push({
      cle: "messages",
      titre: "Transmissions",
      theme: T.bille,
      trame: "points",
      duree: 8,
      lecture: `${msg.envoyes} messages envoyés.${msg.canal ? ` Ton repaire : ${msg.canal}.` : ""}`,
      contenu: (
        <>
          <p className="recap-sur">Messages envoyés</p>
          <p className="recap-geant" style={ajuste(nb(msg.envoyes), 84, 34)}>
            <Caviar>
              <Compteur valeur={msg.envoyes} />
            </Caviar>
          </p>
          <Bande
            parts={[
              { nom: "Dialogues", n: g.say, couleur: "var(--papier)" },
              { nom: "Actions", n: g.action, couleur: "var(--kraft)" },
              { nom: "Hors-RP", n: g.hrp, couleur: "var(--fluo)" },
              { nom: "Narration", n: g.narration, couleur: "var(--phosphore)" },
              { nom: "Jets de dés", n: g.roll, couleur: "#ff9a5c" },
            ]}
          />
          <Fondu apres={1.9} className="recap-phrase space-y-[1cqw]">
            {msg.canal ? (
              <p>
                Ton repaire&nbsp;: <b>{msg.canal}</b>
              </p>
            ) : msg.prive ? (
              <p>Surtout en messages privés</p>
            ) : null}
            {msg.jour_semaine ? (
              <p>
                Ton jour&nbsp;: <b>le {JOURS[msg.jour_semaine - 1]}</b>
              </p>
            ) : null}
          </Fondu>
          <Haut top={r.tops.messages} quoi="des agents les plus bavards" apres={2.4} />
        </>
      ),
    });
  }

  // 7. Terrain.
  const t = r.terrain;
  if (t.lieux + t.decouvertes + t.wiki + t.propositions + t.routes > 0) {
    L.push({
      cle: "terrain",
      titre: "Terrain",
      theme: T.kraft,
      duree: 7.5,
      lecture: `${t.lieux} lieux visités pour la première fois, ${t.decouvertes} découverts par toi.`,
      contenu: (
        <>
          <div className="flex items-end gap-[4cqw]">
            <p className="recap-geant shrink-0" style={ajuste(nb(t.lieux), 44, 36)}>
              <Caviar>
                <Compteur valeur={t.lieux} />
              </Caviar>
            </p>
            <p className="recap-phrase mb-[2cqw] min-w-0">{t.lieux > 1 ? "lieux visités pour la première fois" : "lieu visité pour la première fois"}</p>
          </div>
          {t.lieux > 0 && <Epingles n={t.lieux} graine={`${nick}-${r.annee}`} />}
          <Fondu apres={2} className="recap-petit">
            {[
              t.decouvertes > 0 && `${pluriel(t.decouvertes, "lieu découvert", "lieux découverts")} par toi`,
              t.routes > 0 && pluriel(t.routes, "route parcourue", "routes parcourues"),
              t.wiki > 0 && pluriel(t.wiki, "fiche du wiki trouvée", "fiches du wiki trouvées"),
              t.propositions > 0 && pluriel(t.propositions, "proposition acceptée", "propositions acceptées"),
            ]
              .filter(Boolean)
              .join(" · ")}
          </Fondu>
          <Haut top={r.tops.terrain} quoi="des grands explorateurs" apres={2.4} />
        </>
      ),
    });
  }

  // 8. Recrutement.
  const rc = r.recrutement;
  if (rc.tirages > 0) {
    L.push({
      cle: "recrutement",
      titre: "Recrutement",
      theme: T.vdg,
      trame: "points",
      duree: 7.5,
      lecture: `${rc.tirages} tirages au recrutement.${rc.meilleur ? ` Meilleure recrue : ${rc.meilleur.nom}, rang ${rc.meilleur.rang}.` : ""}`,
      contenu: (
        <>
          <p className="recap-sur">Tirages au recrutement</p>
          <p className="recap-geant" style={ajuste(nb(rc.tirages), 84, 30)}>
            <Caviar>
              <Compteur valeur={rc.tirages} />
            </Caviar>
          </p>
          {rc.meilleur && (
            <div className="flex items-center gap-[5cqw]">
              <div className="recap-recrue shrink-0">
                <p className="font-[family-name:var(--stencil)] text-[17cqw] font-black leading-none">{rc.meilleur.rang === "Divin" ? "✦" : rc.meilleur.rang}</p>
                <p className="absolute bottom-[3.5cqw] left-[4cqw] right-[4cqw] text-[3.4cqw] font-bold leading-tight">{rc.meilleur.nom}</p>
              </div>
              <Fondu apres={1.6} className="recap-phrase min-w-0">
                Ta plus belle recrue{rc.meilleur.rang === "Divin" ? ", divine" : `, rang ${rc.meilleur.rang}`}.
              </Fondu>
            </div>
          )}
          <Fondu apres={2} className="recap-petit">
            {pluriel(rc.dex, "nouvelle recrue", "nouvelles recrues")} au dex{rc.divins > 0 ? `, dont ${pluriel(rc.divins, "Divin", "Divins")}` : ""}.
          </Fondu>
          <Haut top={r.tops.recrutement} quoi="des recruteurs" apres={2.4} />
        </>
      ),
    });
  }

  // 9. Salle de jeux.
  const j = r.jeux;
  const cases: { nom: string; gros: string; detail: string }[] = [];
  if (j.roue.tours > 0)
    cases.push({ nom: "Roue du jour", gros: nb(j.roue.tours), detail: `tours, série record de ${pluriel(j.roue.serie_max, "jour")}${j.roue.lot_max ? ` · gros lot\u00a0: ${j.roue.lot_max}` : ""}` });
  if (j.avent)
    cases.push({ nom: "Calendrier de l'avent", gros: `${j.avent.rang}${j.avent.rang === 1 ? "er" : "e"}`, detail: `sur ${pluriel(j.avent.joueurs, "joueur")} · ${nb(j.avent.points)} points` });
  const nd = j.defis.victoires + j.defis.defaites + j.defis.nuls;
  if (nd > 0)
    cases.push({ nom: "Défis", gros: `${j.defis.victoires}–${j.defis.defaites}`, detail: `victoires–défaites${j.defis.nuls ? ` · ${pluriel(j.defis.nuls, "nul")}` : ""}` });
  if (j.simulations.parties > 0) {
    const fav = j.simulations.favorite ? (SIMULATION_SITES[j.simulations.favorite as SimulationKind]?.label ?? j.simulations.favorite) : null;
    cases.push({ nom: "Simulations", gros: nb(j.simulations.parties), detail: `parties, ${nb(j.simulations.reussies)} réussies${fav ? ` · surtout ${fav}` : ""}` });
  }
  if (j.raids > 0) cases.push({ nom: "Raids", gros: nb(j.raids), detail: j.raids > 1 ? "raids rejoints" : "raid rejoint" });
  if (cases.length > 0) {
    L.push({
      cle: "jeux",
      titre: "Salle de jeux",
      theme: T.tapis,
      trame: "points",
      duree: 8.5,
      lecture: cases.map((c) => `${c.nom} : ${c.gros} ${c.detail}`).join(". "),
      contenu: (
        <>
          <p className="recap-titre" style={{ fontSize: "12cqw" }}>
            <Caviar>Salle de jeux</Caviar>
          </p>
          <ul className="grid gap-[2.6cqw]">
            {cases.slice(0, 4).map((c, i) => (
              <li
                key={c.nom}
                className="recap-fondu rounded-[3cqw] px-[4cqw] py-[2.4cqw]"
                style={{ "--retard": `${0.9 + i * 0.22}s`, boxShadow: "inset 0 0 0 .6cqw var(--accent)", background: "color-mix(in srgb, var(--encre) 22%, transparent)" } as CSSProperties}
              >
                <p className="recap-sur" style={{ color: "var(--accent)" }}>
                  {c.nom}
                </p>
                <p className="flex items-baseline gap-[3cqw]">
                  <span className="shrink-0 font-[family-name:var(--stencil)] text-[11.5cqw] font-black leading-none">{c.gros}</span>
                  <span className="recap-petit min-w-0">{c.detail}</span>
                </p>
              </li>
            ))}
          </ul>
          <Haut top={r.tops.jeux} quoi="des joueurs du S.I.D." apres={2.2} />
        </>
      ),
    });
  }

  // 10. Farces et vie privée.
  const f = r.farces;
  const s = r.social;
  if (f.faites + f.subies + s.sondages > 0 || s.mariage) {
    const favorite = f.favorite ? (POWERS[f.favorite as TrollPower]?.name ?? null) : null;
    L.push({
      cle: "farces",
      titre: "Vie privée",
      theme: T.fluo,
      duree: 7.5,
      tampon: f.faites >= 5 ? 1.5 : undefined,
      lecture: `${f.faites} farces faites, ${f.subies} subies.${favorite ? ` Ta préférée : ${favorite}.` : ""}${s.mariage ? ` Mariage avec ${s.mariage.avec} le ${date(s.mariage.le)}.` : ""}`,
      contenu: (
        <>
          {f.faites + f.subies > 0 && (
            <div className="grid grid-cols-2 items-end gap-[4cqw]">
              <div className="min-w-0">
                <p className="recap-sur">Farces faites</p>
                <p className="recap-geant" style={ajuste(nb(f.faites), 38, 30)}>
                  <Caviar>
                    <Compteur valeur={f.faites} />
                  </Caviar>
                </p>
              </div>
              <div className="min-w-0">
                <p className="recap-sur">Farces subies</p>
                <p className="recap-geant" style={ajuste(nb(f.subies), 38, 30)}>
                  <Caviar apres={0.8}>
                    <Compteur valeur={f.subies} apres={0.85} />
                  </Caviar>
                </p>
              </div>
            </div>
          )}
          {f.faites >= 5 && (
            <span className="self-start">
              <Tampon apres={1.5} rot={-6} taille="8cqw">
                Récidiviste
              </Tampon>
            </span>
          )}
          {favorite && (
            <Fondu apres={1.8} className="recap-phrase">
              Ta préférée&nbsp;: <b>{favorite}</b>.
            </Fondu>
          )}
          {s.mariage && (
            <Fondu apres={2.1} className="recap-phrase">
              Le {date(s.mariage.le)}, tu as dit oui à <b>{s.mariage.avec}</b>.
            </Fondu>
          )}
          {s.sondages > 0 && (
            <Fondu apres={2.4} className="recap-petit">
              Tu as voté à {pluriel(s.sondages, "sondage")}.
            </Fondu>
          )}
        </>
      ),
    });
  }

  // 11. Profil d'agent.
  const pr = PROFILS[r.profil.cle];
  L.push({
    cle: "profil",
    titre: "Profil",
    theme: T.papier,
    trame: "points",
    duree: 8,
    tampon: 2.2,
    lecture: `Ton profil d'agent : ${pr.nom}. ${pr.phrase}${r.profil.trait ? ` Et ${TRAITS[r.profil.trait].nom.toLowerCase()}.` : ""}`,
    contenu: (
      <>
        <p className="recap-sur">Ton profil d&apos;agent</p>
        <div className="relative mx-auto h-[44cqw] w-[44cqw]" style={{ color: "var(--signal)" }}>
          <Fondu apres={0.4} className="h-full w-full">
            <Embleme cle={r.profil.cle} />
          </Fondu>
          <div className="pointer-events-none absolute -right-[16cqw] bottom-[1cqw]">
            <Tampon apres={2.2} rot={-10} taille="6.4cqw" couleur="var(--bille)">
              Certifié S.I.D.
            </Tampon>
          </div>
        </div>
        <p className="recap-titre" style={{ fontSize: pr.nom.length > 14 ? "12.5cqw" : "14cqw" }}>
          <Caviar apres={0.9}>{pr.nom}</Caviar>
        </p>
        <Fondu apres={1.6} className="recap-phrase">
          {pr.phrase}
        </Fondu>
        {r.profil.trait && (
          <Fondu apres={1.9} className="recap-petit">
            Et {TRAITS[r.profil.trait].nom.toLowerCase()}&nbsp;: {TRAITS[r.profil.trait].phrase(r.profil.trait === "nuit" ? r.presence.nuit : r.presence.matin).toLowerCase()}
          </Fondu>
        )}
      </>
    ),
  });

  return L;
}

/** Dernière planche : la fiche à garder (son contenu vient du lecteur). */
export function plancheFiche(r: Recap, contenu: ReactNode): Planche {
  return {
    cle: "fiche",
    titre: "Fiche d'agent",
    theme: T.dossier,
    duree: 0,
    tampon: 1.75,
    classe: "fiche",
    lecture: `Ta fiche d'agent ${r.annee}, à enregistrer en image ou à partager.`,
    contenu,
  };
}

/** Photo d'identité agrafée (avatar ou initiale). */
export function Photo({ r, largeur = 19 }: { r: Recap; largeur?: number }) {
  const dim = { width: `${largeur}cqw`, height: `${(largeur * 1.16).toFixed(2)}cqw` };
  return (
    <span className="relative block shrink-0 rotate-[-4deg] bg-[var(--papier)] p-[1.6cqw] pb-[4cqw] shadow-[0_1.5cqw_3cqw_rgb(0_0_0/0.3)]">
      <span aria-hidden="true" className="absolute -top-[2.4cqw] left-[40%] h-[6cqw] w-[2.2cqw] rounded-full border-[0.7cqw] border-[#8b8f96]" />
      {r.agent.avatar_url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={r.agent.avatar_url} alt="" style={dim} className="block object-cover grayscale-[35%] contrast-125" />
      ) : (
        <span
          style={{ ...dim, fontSize: `${(largeur * 0.63).toFixed(2)}cqw` }}
          className="grid place-items-center bg-[var(--encre)] font-[family-name:var(--stencil)] font-black text-[var(--papier)]"
        >
          {r.agent.nickname.slice(0, 1).toUpperCase()}
        </span>
      )}
    </span>
  );
}
