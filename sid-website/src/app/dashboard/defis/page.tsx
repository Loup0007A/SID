"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import clsx from "clsx";
import { createClient } from "@/lib/supabase/client";
import { MiniJeu } from "@/components/avent/MiniJeu";
import { JEUX } from "@/components/avent/jeux";
import { buttonOutline, buttonPrimary, inputClass, labelClass } from "@/lib/ui";
import { dans, nombre, zenis, type Defi, type DefiAgent, type DefiJeu, type DefiResultat, type DefisEtat } from "@/types/defis";

/**
 * Défis entre agents (Lot 110, migration 0145) : un mini-jeu du calendrier,
 * la même partie pour les deux joueurs, une mise facultative.
 */

type Session =
  | { role: "lanceur"; jeu: DefiJeu; adversaire: DefiAgent | null; mise: number; message: string }
  | { role: "adversaire"; jeu: DefiJeu; defi: Defi };

function Avatar({ a, taille = "h-8 w-8" }: { a: DefiAgent | null; taille?: string }) {
  if (a?.avatar_url) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={a.avatar_url} alt="" loading="lazy" decoding="async" className={clsx(taille, "shrink-0 rounded-full object-cover")} />;
  }
  return (
    <span aria-hidden className={clsx(taille, "flex shrink-0 items-center justify-center rounded-full bg-white/10 font-display text-sm uppercase text-paper/80")}>
      {a ? a.nickname.slice(0, 1) : "?"}
    </span>
  );
}

export default function DefisPage() {
  const supabase = useMemo(() => createClient(), []);
  const [etat, setEtat] = useState<DefisEtat | null>(null);
  const [absent, setAbsent] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; texte: string } | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [vise, setVise] = useState<string | null>(null);
  // Depuis un dossier (« Le défier ») : adversaire choisi d'avance.
  const [pre, setPre] = useState<{ contre: string; jeu: string }>({ contre: "", jeu: "" });
  const [maintenant, setMaintenant] = useState(() => Date.now());

  const charger = useCallback(async () => {
    const { data, error } = await supabase.rpc("defis_etat");
    if (error) {
      setAbsent(true);
      return;
    }
    setEtat(data as DefisEtat);
  }, [supabase]);

  useEffect(() => {
    charger();
    const q = new URLSearchParams(window.location.search);
    setVise(q.get("defi"));
    setPre({ contre: q.get("contre") ?? "", jeu: q.get("jeu") ?? "" });
    const t = setInterval(() => setMaintenant(Date.now()), 60_000);
    return () => clearInterval(t);
  }, [charger]);

  // Arrivée depuis une notification : le défi visé à l'écran.
  useEffect(() => {
    if (!etat || !vise) return;
    const el = document.getElementById(`defi-${vise}`);
    if (el) setTimeout(() => el.scrollIntoView({ behavior: "smooth", block: "center" }), 200);
  }, [etat, vise]);

  async function action(fn: "defi_annuler" | "defi_refuser" | "defi_abandonner", d: Defi, ok: string) {
    setMessage(null);
    const { error } = await supabase.rpc(fn, { p_defi: d.id });
    setMessage(error ? { ok: false, texte: error.message } : { ok: true, texte: ok });
    charger();
  }

  if (absent) {
    return (
      <p className="glass-card max-w-xl p-6 font-body text-sm text-paper/80">Les défis arrivent bientôt.</p>
    );
  }
  if (!etat) return <p className="font-body text-paper/70">Ouverture de la salle des défis…</p>;

  const jeux = new Map(etat.jeux.map((j) => [j.jeu, j]));
  const p = etat.moi.palmares;

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl space-y-1">
          <h1 className="font-display text-3xl uppercase tracking-wide text-red">Salle des défis</h1>
          <p className="font-body text-sm text-paper/85">
            Choisis un mini-jeu du calendrier et un adversaire. Tu joues ta manche, ton score est affiché ; l&apos;autre a {etat.config.delai_heures} h pour
            relever le défi sur la même partie, aux mêmes obstacles. Le meilleur score emporte les mises
            {etat.config.commission > 0 ? `, moins ${Math.round(etat.config.commission * 100)} % pour la caisse commune` : ""}.
          </p>
        </div>
        <dl className="glass-card grid w-full grid-cols-3 gap-3 px-4 py-3 text-center sm:w-auto sm:grid-cols-4" aria-label="Ton palmarès">
          {[
            ["Victoires", nombre(p.victoires)],
            ["Défaites", nombre(p.defaites)],
            ["Nuls", nombre(p.nuls)],
            ["Bilan", `${p.gains > 0 ? "+" : ""}${zenis(p.gains)}`],
          ].map(([k, v]) => (
            <div key={k} className={clsx("flex min-w-0 flex-col-reverse", k === "Bilan" && "col-span-3 border-t border-white/10 pt-2 sm:col-span-1 sm:border-0 sm:pt-0")}>
              <dt className="font-mono text-[10px] uppercase text-paper/80">{k}</dt>
              <dd
                className={clsx(
                  "whitespace-nowrap font-display text-xl",
                  k === "Bilan" && (p.gains > 0 ? "text-green-300" : p.gains < 0 ? "text-red-light" : ""),
                )}
              >
                {v}
              </dd>
            </div>
          ))}
        </dl>
      </header>

      {!etat.config.actif && (
        <p role="status" className="glass-card border-red/50 p-4 font-body text-sm text-paper">
          Les défis sont fermés pour le moment : on ne peut plus en lancer ni en relever.
        </p>
      )}
      {etat.moi.bac_a_sable && (
        <p className="glass-card p-4 font-body text-sm text-paper/85">Compte en bac à sable : défis sans mise, contre d&apos;autres comptes de test.</p>
      )}
      {message && (
        <p role={message.ok ? "status" : "alert"} className={clsx("glass-card p-3 font-body text-sm", message.ok ? "text-paper" : "border-red/50 text-red-light")}>
          {message.texte}
        </p>
      )}

      {etat.a_relever.length > 0 && (
        <section className="space-y-3" aria-labelledby="titre-a-relever">
          <h2 id="titre-a-relever" className="font-display text-xl uppercase tracking-wide">
            À relever
          </h2>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {etat.a_relever.map((d) => (
              <CarteDefi
                key={d.id}
                d={d}
                pourMoi={d.adversaire?.id === etat.moi.id}
                vise={d.id === vise}
                maintenant={maintenant}
                actif={etat.config.actif}
                solde={etat.moi.solde ?? 0}
                onRelever={() => jeux.get(d.jeu) && setSession({ role: "adversaire", jeu: jeux.get(d.jeu)!, defi: d })}
                onRefuser={() => action("defi_refuser", d, "Défi refusé.")}
              />
            ))}
          </div>
        </section>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]">
        <Lancer key={`${pre.contre}|${pre.jeu}`} etat={etat} pre={pre} onLancer={(s) => setSession(s)} />

        <section className="glass-card min-w-0 space-y-3 self-start p-4 sm:p-5" aria-labelledby="titre-en-cours">
          <h2 id="titre-en-cours" className="font-display text-lg uppercase">
            Mes défis en attente
          </h2>
          {etat.en_cours.length === 0 ? (
            <p className="font-body text-sm text-paper/80">Aucun défi en attente. Lance-en un : ton score sera celui à battre.</p>
          ) : (
            <ul className="divide-y divide-white/10">
              {etat.en_cours.map((d) => (
                <EnAttente key={d.id} d={d} moi={etat.moi.id} vise={d.id === vise} maintenant={maintenant} onAction={action} />
              ))}
            </ul>
          )}
        </section>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="glass-card min-w-0 space-y-3 p-4 sm:p-5" aria-labelledby="titre-resultats">
          <h2 id="titre-resultats" className="font-display text-lg uppercase">
            Mes résultats
          </h2>
          {etat.mes_resultats.length === 0 ? (
            <p className="font-body text-sm text-paper/80">Pas encore de duel joué.</p>
          ) : (
            <ul className="divide-y divide-white/10">
              {etat.mes_resultats.map((d) => {
                const autre = d.lanceur.id === etat.moi.id ? d.adversaire : d.lanceur;
                const agent = autre ? etat.agents.find((a) => a.id === autre.id) : undefined;
                const jeu = jeux.get(d.jeu);
                const possible = d.statut === "termine" && etat.config.actif && !!agent && !!jeu && d.mise <= (etat.moi.solde ?? 0) && d.mise <= etat.config.mise_max;
                return (
                  <Resultat
                    key={d.id}
                    d={d}
                    moi={etat.moi.id}
                    vise={d.id === vise}
                    onRevanche={possible ? () => setSession({ role: "lanceur", jeu: jeu!, adversaire: agent!, mise: d.mise, message: "Revanche !" }) : undefined}
                  />
                );
              })}
            </ul>
          )}
        </section>

        <section className="glass-card min-w-0 space-y-3 p-4 sm:p-5" aria-labelledby="titre-duellistes">
          <h2 id="titre-duellistes" className="font-display text-lg uppercase">
            Les duellistes
          </h2>
          {etat.classement.length === 0 ? (
            <p className="font-body text-sm text-paper/80">Le premier duel gagné ouvrira le classement.</p>
          ) : (
            <table className="w-full font-body text-sm">
              <thead>
                <tr className="text-left font-mono text-[10px] uppercase text-paper/80">
                  <th className="py-1 pr-2 font-normal">Agent</th>
                  <th className="px-1 text-right font-normal" title="Victoires">V</th>
                  <th className="px-1 text-right font-normal" title="Défaites">D</th>
                  <th className="px-1 text-right font-normal" title="Nuls">N</th>
                  <th className="pl-2 text-right font-normal">Bilan</th>
                </tr>
              </thead>
              <tbody>
                {etat.classement.map((c, i) => (
                  <tr key={c.id} className={clsx("border-t border-white/10", c.id === etat.moi.id && "bg-accent/15")}>
                    <td className="py-1.5 pr-2">
                      <span className="flex min-w-0 items-center gap-2">
                        <span className="w-4 shrink-0 font-mono text-xs text-paper/80">{i + 1}</span>
                        <Avatar a={c} taille="h-6 w-6" />
                        <span className="truncate">{c.nickname}</span>
                      </span>
                    </td>
                    <td className="px-1 text-right font-mono">{c.victoires}</td>
                    <td className="px-1 text-right font-mono">{c.defaites}</td>
                    <td className="px-1 text-right font-mono">{c.nuls}</td>
                    <td className="whitespace-nowrap pl-2 text-right font-mono text-xs">
                      {c.gains > 0 ? "+" : ""}
                      {zenis(c.gains)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {etat.derniers.length > 0 && (
            <>
              <h3 className="pt-2 font-display text-sm uppercase">Derniers duels du S.I.D.</h3>
              <ul className="divide-y divide-white/10">
                {etat.derniers.slice(0, 8).map((d) => (
                  <Resultat key={d.id} d={d} moi={etat.moi.id} public />
                ))}
              </ul>
            </>
          )}
        </section>
      </div>

      <details className="glass-card p-4 sm:p-5">
        <summary className="cursor-pointer font-display text-lg uppercase">Records des {etat.jeux.length} jeux</summary>
        <ul className="mt-3 grid gap-x-6 gap-y-1.5 sm:grid-cols-2 lg:grid-cols-3">
          {etat.jeux.map((j) => (
            <li key={j.jeu} className="flex justify-between gap-3 border-b border-white/10 pb-1 font-body text-sm">
              <span className="min-w-0 truncate">{j.nom}</span>
              <span className="shrink-0 text-right font-mono text-xs">
                {j.record ? (
                  <>
                    {nombre(j.record.score)} <span className="text-paper/80">· {j.record.nickname}</span>
                  </>
                ) : (
                  <span className="text-paper/80">aucun</span>
                )}
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-3 font-body text-xs text-paper/80">Meilleurs scores comptés, au calendrier de l&apos;avent comme en défi.</p>
      </details>

      {session && (
        <Partie
          session={session}
          onFermer={() => {
            setSession(null);
            charger();
          }}
        />
      )}
    </div>
  );
}

/** Formulaire : jeu, adversaire, mise. */
function Lancer({ etat, pre, onLancer }: { etat: DefisEtat; pre: { contre: string; jeu: string }; onLancer: (s: Session) => void }) {
  const [jeu, setJeu] = useState(etat.jeux.some((x) => x.jeu === pre.jeu) ? pre.jeu : (etat.jeux[0]?.jeu ?? ""));
  const [adv, setAdv] = useState(etat.agents.some((a) => a.id === pre.contre) ? pre.contre : "");
  const [mise, setMise] = useState("0");
  const [mot, setMot] = useState("");
  const j = etat.jeux.find((x) => x.jeu === jeu);
  const m = Number(mise.replace(",", ".")) || 0;
  const trop = m > etat.config.mise_max;
  const pasAssez = m > (etat.moi.solde ?? 0);
  const enAttente = etat.en_cours.filter((d) => d.lanceur.id === etat.moi.id && (d.statut === "ouvert" || d.statut === "manche1")).length;
  const plein = enAttente >= etat.config.ouverts_max;
  const bloque = !etat.config.actif || !j || m < 0 || trop || pasAssez || plein;

  return (
    <section className="glass-card space-y-4 p-4 sm:p-5" aria-labelledby="titre-lancer">
      <h2 id="titre-lancer" className="font-display text-lg uppercase">
        Lancer un défi
      </h2>
      <label className="block space-y-1">
        <span className={labelClass}>Jeu</span>
        <select value={jeu} onChange={(e) => setJeu(e.target.value)} className={inputClass}>
          {etat.jeux.map((x) => (
            <option key={x.jeu} value={x.jeu}>
              {x.nom}
            </option>
          ))}
        </select>
      </label>
      {j && (
        <p className="font-body text-xs text-paper/85">
          Record : {j.record ? `${nombre(j.record.score)} par ${j.record.nickname}` : "aucun"}
          {j.mon_record ? ` · le tien : ${nombre(j.mon_record)}` : ""}
        </p>
      )}
      <label className="block space-y-1">
        <span className={labelClass}>Adversaire</span>
        <select value={adv} onChange={(e) => setAdv(e.target.value)} className={inputClass}>
          <option value="">Tout le S.I.D. (le premier qui relève)</option>
          {etat.agents.map((a) => (
            <option key={a.id} value={a.id}>
              {a.nickname}
            </option>
          ))}
        </select>
      </label>
      <label className="block space-y-1">
        <span className={labelClass}>Mise</span>
        <input
          type="number"
          inputMode="numeric"
          min={0}
          max={etat.config.mise_max}
          step={1}
          value={mise}
          disabled={etat.moi.bac_a_sable}
          onChange={(e) => setMise(e.target.value)}
          className={inputClass}
        />
        <span className="block font-body text-xs text-paper/85">
          {m > 0 ? `L'adversaire mise autant : ${zenis(m * 2)} en jeu.` : "0 : pour l'honneur."} Maximum {zenis(etat.config.mise_max)}.
        </span>
      </label>
      <label className="block space-y-1">
        <span className={labelClass}>Message (facultatif)</span>
        <input type="text" maxLength={140} value={mot} onChange={(e) => setMot(e.target.value)} className={inputClass} placeholder="Prêt à perdre ?" />
      </label>
      {(trop || pasAssez || plein) && (
        <p role="alert" className="font-body text-sm text-red-light">
          {plein
            ? `Tu as déjà ${enAttente} défis en attente : attends qu'on les relève, ou annule-en un.`
            : trop
              ? `Mise maximale : ${zenis(etat.config.mise_max)}.`
              : "Ton solde ne couvre pas cette mise."}
        </p>
      )}
      <button
        type="button"
        disabled={bloque}
        onClick={() => j && onLancer({ role: "lanceur", jeu: j, adversaire: etat.agents.find((a) => a.id === adv) ?? null, mise: Math.floor(m), message: mot })}
        className={`${buttonPrimary} w-full py-3`}
      >
        Jouer ma manche
      </button>
    </section>
  );
}

function CarteDefi({
  d,
  pourMoi,
  vise,
  maintenant,
  actif,
  solde,
  onRelever,
  onRefuser,
}: {
  d: Defi;
  pourMoi: boolean;
  vise: boolean;
  maintenant: number;
  actif: boolean;
  solde: number;
  onRelever: () => void;
  onRefuser: () => void;
}) {
  const manque = d.mise > solde;
  return (
    <article
      id={`defi-${d.id}`}
      className={clsx("glass-card flex flex-col gap-3 p-4", pourMoi && "border-gold/60", vise && "ring-2 ring-accent-2")}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-display uppercase leading-tight">{d.nom}</p>
          <p className="flex items-center gap-1.5 pt-1 font-body text-sm text-paper/85">
            <Avatar a={d.lanceur} taille="h-6 w-6" />
            <span className="min-w-0 truncate">
              {d.lanceur.nickname}
              {pourMoi ? " te défie" : " défie tout le S.I.D."}
            </span>
          </p>
        </div>
        <div className="shrink-0 text-right">
          <p className="font-display text-3xl leading-none text-gold">{nombre(d.score_lanceur)}</p>
          <p className="font-mono text-[10px] uppercase text-paper/80">à battre</p>
        </div>
      </div>
      {d.message && <p className="font-body text-sm italic text-paper/90">« {d.message} »</p>}
      <p className="font-mono text-xs text-paper/85">
        {d.mise > 0 ? `Mise ${zenis(d.mise)} · gain possible ${zenis(d.mise * 2)}` : "Sans mise"} · expire {dans(d.expire_at, maintenant)}
      </p>
      <div className="mt-auto flex flex-wrap gap-2">
        <button type="button" disabled={!actif || manque} onClick={onRelever} className={`${buttonPrimary} flex-1`}>
          {d.mise > 0 ? `Relever · ${zenis(d.mise)}` : "Relever"}
        </button>
        {pourMoi && (
          <button type="button" onClick={onRefuser} className={buttonOutline}>
            Refuser
          </button>
        )}
      </div>
      {manque && <p className="font-body text-xs text-red-light">Ton solde ne couvre pas la mise.</p>}
    </article>
  );
}

function EnAttente({
  d,
  moi,
  vise,
  maintenant,
  onAction,
}: {
  d: Defi;
  moi: string;
  vise: boolean;
  maintenant: number;
  onAction: (fn: "defi_annuler" | "defi_refuser" | "defi_abandonner", d: Defi, ok: string) => void;
}) {
  const lanceur = d.lanceur.id === moi;
  const autre = lanceur ? d.adversaire : d.lanceur;
  const monScore = lanceur ? d.score_lanceur : d.score_adversaire;
  let etat: string;
  let bouton: { texte: string; fn: "defi_annuler" | "defi_abandonner"; ok: string } | null = null;
  if (d.statut === "manche1") {
    etat = "Ta manche n'est pas terminée : le défi sera annulé et ta mise rendue.";
    bouton = { texte: "Annuler maintenant", fn: "defi_abandonner", ok: "Défi annulé, mise rendue." };
  } else if (d.statut === "ouvert") {
    etat = `${autre ? `En attente de ${autre.nickname}` : "Ouvert à tous"} · expire ${dans(d.expire_at, maintenant)}`;
    bouton = { texte: "Annuler", fn: "defi_annuler", ok: "Défi annulé, mise rendue." };
  } else if (lanceur) {
    etat = `${autre?.nickname ?? "Ton adversaire"} joue sa manche.`;
  } else {
    etat = "Ta manche n'est pas terminée : elle comptera 0.";
    bouton = { texte: "Abandonner", fn: "defi_abandonner", ok: "Manche abandonnée." };
  }
  return (
    <li id={`defi-${d.id}`} className={clsx("flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5", vise && "rounded-lg ring-2 ring-accent-2")}>
      <div className="min-w-0 flex-1">
        <p className="font-body text-sm">
          <b className="font-display uppercase">{d.nom}</b>
          {monScore !== null && <span className="font-mono text-xs text-paper/85"> · ton score {nombre(monScore)}</span>}
          {!lanceur && <span className="font-mono text-xs text-paper/85"> · {nombre(d.score_lanceur)} à battre</span>}
          {d.mise > 0 && <span className="font-mono text-xs text-paper/85"> · {zenis(d.mise)}</span>}
        </p>
        <p className="font-body text-xs text-paper/85">{etat}</p>
      </div>
      {bouton && (
        <button type="button" onClick={() => onAction(bouton.fn, d, bouton.ok)} className="rounded-lg border border-white/20 px-3 py-1.5 font-mono text-xs uppercase text-paper/90 hover:border-red hover:text-red">
          {bouton.texte}
        </button>
      )}
    </li>
  );
}

const MOTS: Record<string, string> = { annule: "annulé", expire: "expiré", refuse: "refusé" };

function Resultat({
  d,
  moi,
  vise = false,
  public: pub = false,
  onRevanche,
}: {
  d: Defi;
  moi: string;
  vise?: boolean;
  public?: boolean;
  onRevanche?: () => void;
}) {
  const lanceur = d.lanceur.id === moi;
  const autre = lanceur ? d.adversaire : d.lanceur;
  if (d.statut !== "termine") {
    return (
      <li id={`defi-${d.id}`} className={clsx("flex items-center justify-between gap-3 py-2 font-body text-sm text-paper/85", vise && "rounded-lg ring-2 ring-accent-2")}>
        <span className="min-w-0 truncate">
          {d.nom}
          {autre ? ` · ${autre.nickname}` : ""}
        </span>
        <span className="shrink-0 font-mono text-xs">
          {MOTS[d.statut] ?? d.statut}
          {d.motif ? ` (${d.motif})` : ""}
        </span>
      </li>
    );
  }
  const gagne = d.gagnant === moi;
  const nul = d.gagnant === null;
  const g = d.gagnant === d.lanceur.id ? d.lanceur : d.adversaire;
  const p = d.gagnant === d.lanceur.id ? d.adversaire : d.lanceur;
  const sg = d.gagnant === d.lanceur.id ? d.score_lanceur : d.score_adversaire;
  const sp = d.gagnant === d.lanceur.id ? d.score_adversaire : d.score_lanceur;
  if (pub) {
    return (
      <li className="flex flex-wrap items-baseline justify-between gap-x-3 py-1.5 font-body text-sm">
        <span className="min-w-0">
          {nul ? (
            <>
              {d.lanceur.nickname} et {d.adversaire?.nickname} à égalité
            </>
          ) : (
            <>
              <b>{g?.nickname}</b> bat {p?.nickname}
            </>
          )}
          <span className="text-paper/80"> · {d.nom}</span>
        </span>
        <span className="font-mono text-xs text-paper/85">
          {nombre(nul ? d.score_lanceur : sg)} – {nombre(nul ? d.score_adversaire : sp)}
          {d.mise > 0 ? ` · ${zenis(d.mise * 2)}` : ""}
        </span>
      </li>
    );
  }
  const mien = lanceur ? d.score_lanceur : d.score_adversaire;
  const sien = lanceur ? d.score_adversaire : d.score_lanceur;
  return (
    <li id={`defi-${d.id}`} className={clsx("flex items-center justify-between gap-3 py-2", vise && "rounded-lg ring-2 ring-accent-2")}>
      <div className="min-w-0">
        <p className="font-body text-sm">
          <span className={clsx("font-display uppercase", gagne ? "text-green-300" : nul ? "text-paper" : "text-red-light")}>
            {gagne ? "Gagné" : nul ? "Égalité" : "Perdu"}
          </span>{" "}
          contre {autre?.nickname ?? "un agent"} · {d.nom}
        </p>
        <p className="font-mono text-xs text-paper/85">
          {nombre(mien)} – {nombre(sien)}
          {d.motif ? ` · ta manche : ${d.motif}` : ""}
        </p>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1">
        {d.mise > 0 && (
          <span className={clsx("font-mono text-sm", gagne ? "text-green-300" : nul ? "text-paper/85" : "text-red-light")}>
            {gagne ? `+${zenis((d.gain ?? 0) - d.mise)}` : nul ? "±0 z" : `−${zenis(d.mise)}`}
          </span>
        )}
        {onRevanche && (
          <button type="button" onClick={onRevanche} className="rounded-lg border border-white/20 px-2.5 py-1 font-mono text-[11px] uppercase text-paper/90 hover:border-red hover:text-red">
            Revanche
          </button>
        )}
      </div>
    </li>
  );
}

/** Fenêtre de jeu : règles, partie, résultat. */
function Partie({ session, onFermer }: { session: Session; onFermer: () => void }) {
  const supabase = useMemo(() => createClient(), []);
  const [phase, setPhase] = useState<"intro" | "jeu" | "envoi" | "fin">("intro");
  const [partie, setPartie] = useState<{ defi: string; jeu: string; graine: number } | null>(null);
  const [res, setRes] = useState<DefiResultat | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const envoye = useRef(false);
  const j = session.jeu;
  const aBattre = session.role === "adversaire" ? session.defi.score_lanceur : null;
  const mise = session.role === "adversaire" ? session.defi.mise : session.mise;

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === "Escape" && phase !== "jeu" && phase !== "envoi") onFermer();
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [phase, onFermer]);

  async function jouer() {
    setErreur(null);
    const r =
      session.role === "lanceur"
        ? await supabase.rpc("defi_lancer", {
            p_jeu: j.jeu,
            p_adversaire: session.adversaire?.id ?? null,
            p_mise: session.mise,
            p_message: session.message || null,
          })
        : await supabase.rpc("defi_relever", { p_defi: session.defi.id });
    if (r.error) {
      setErreur(r.error.message);
      return;
    }
    envoye.current = false;
    setPartie(r.data as { defi: string; jeu: string; graine: number });
    setPhase("jeu");
  }

  async function terminer(score: number) {
    if (!partie || envoye.current) return;
    envoye.current = true;
    setPhase("envoi");
    const { data, error } = await supabase.rpc("defi_score", { p_defi: partie.defi, p_score: score });
    if (error) {
      setErreur(error.message);
      setPhase("intro");
      setPartie(null);
      return;
    }
    setRes({ ...(data as DefiResultat), score: (data as DefiResultat).score ?? score });
    setPhase("fin");
  }

  async function abandonner() {
    if (!partie) return;
    const texte =
      session.role === "lanceur" ? "Abandonner ? Le défi est annulé et ta mise rendue." : "Abandonner ? Ta manche compte 0.";
    if (!window.confirm(texte)) return;
    envoye.current = true;
    setPhase("envoi");
    const { data, error } = await supabase.rpc("defi_abandonner", { p_defi: partie.defi });
    if (error) {
      setErreur(error.message);
      setPhase("intro");
      setPartie(null);
      return;
    }
    setRes(data as DefiResultat);
    setPhase("fin");
  }

  const enJeu = phase === "jeu" || phase === "envoi";

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center sm:p-4" onClick={enJeu ? undefined : onFermer}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="defi-titre"
        onClick={(e) => e.stopPropagation()}
        className="glass-panel max-h-[100dvh] w-full max-w-lg overflow-y-auto rounded-t-2xl border border-white/10 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-2xl sm:rounded-2xl sm:p-5"
      >
        <div className="mb-3 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="font-mono text-xs text-paper/80">
              {session.role === "lanceur"
                ? `Défi ${session.adversaire ? `à ${session.adversaire.nickname}` : "à tout le S.I.D."}`
                : `Défi de ${session.defi.lanceur.nickname}`}
              {mise > 0 ? ` · ${zenis(mise)}` : ""}
            </p>
            <h2 id="defi-titre" className="font-display text-xl uppercase text-paper">
              {j.nom}
            </h2>
          </div>
          <button
            type="button"
            onClick={phase === "jeu" ? abandonner : onFermer}
            disabled={phase === "envoi"}
            className="rounded-lg px-2 py-1 font-mono text-xs uppercase text-paper/85 hover:text-paper disabled:opacity-40"
          >
            {phase === "jeu" ? "Abandonner" : "Fermer"}
          </button>
        </div>

        {phase === "jeu" && partie && <MiniJeu jeu={partie.jeu} graine={partie.graine} onFin={terminer} />}
        {phase === "envoi" && <p className="py-10 text-center font-body text-sm text-paper/85">Enregistrement de la manche…</p>}

        {phase === "intro" && (
          <div className="space-y-4">
            {aBattre !== null && (
              <div className="rounded-xl border border-gold/50 bg-gold/10 p-3 text-center">
                <p className="font-display text-4xl text-gold">{nombre(aBattre)}</p>
                <p className="font-mono text-[11px] uppercase text-paper/85">score à battre</p>
              </div>
            )}
            <p className="font-body text-sm text-paper/90">{j.consigne}</p>
            {JEUX[j.jeu]?.commandes && <p className="font-body text-xs text-paper/85">{JEUX[j.jeu].commandes}</p>}
            <p className="font-body text-xs text-paper/85">
              Une seule manche, qui commence dès que tu touches « Jouer ».{" "}
              {session.role === "lanceur"
                ? "Si tu abandonnes, le défi est annulé et ta mise rendue."
                : "Si tu abandonnes ou fermes la page, ta manche compte 0."}
            </p>
            {erreur && (
              <p role="alert" className="font-body text-sm text-red-light">
                {erreur}
              </p>
            )}
            <button type="button" onClick={jouer} className={`${buttonPrimary} w-full py-3 text-lg`}>
              {session.role === "adversaire" && mise > 0 ? `Miser ${zenis(mise)} et jouer` : "Jouer"}
            </button>
          </div>
        )}

        {phase === "fin" && res && <Bilan res={res} session={session} onFermer={onFermer} />}
      </div>
    </div>
  );
}

function Bilan({ res, session, onFermer }: { res: DefiResultat; session: Session; onFermer: () => void }) {
  let titre: string;
  let texte: string;
  let ton: "bon" | "neutre" | "mauvais" = "neutre";
  if (session.role === "lanceur") {
    if (res.statut === "annule") {
      titre = "Défi annulé";
      texte = res.motif ? `Manche non comptée : ${res.motif}. Ta mise est rendue.` : "Ta mise est rendue.";
      ton = "mauvais";
    } else {
      titre = nombre(res.score);
      texte = `${session.adversaire ? `${session.adversaire.nickname} est prévenu` : "Ton défi est ouvert à tous"} : ${dans(res.expire_at ?? null)} pour le relever. Tu sauras le résultat par notification.`;
      ton = "bon";
    }
  } else {
    const moi = res.score_adversaire ?? res.score ?? 0;
    const lui = res.score_lanceur ?? session.defi.score_lanceur ?? 0;
    if (res.egalite) {
      titre = "Égalité";
      texte = `${nombre(moi)} partout. ${session.defi.mise > 0 ? "Chacun reprend sa mise." : ""}`;
    } else if (res.gagnant && res.gagnant !== session.defi.lanceur.id) {
      titre = "Gagné";
      texte = `${nombre(moi)} contre ${nombre(lui)}.${res.gain ? ` Tu remportes ${zenis(res.gain)}.` : ""}`;
      ton = "bon";
    } else {
      titre = "Perdu";
      texte = `${nombre(moi)} contre ${nombre(lui)}.${res.motif ? ` Manche non comptée : ${res.motif}.` : ""}`;
      ton = "mauvais";
    }
  }
  return (
    <div className="space-y-4">
      <div
        role="status"
        className={clsx(
          "rounded-xl border p-4 text-center",
          ton === "bon" ? "border-green-300/50 bg-green-300/10" : ton === "mauvais" ? "border-red/50 bg-red/10" : "border-white/15 bg-white/[0.06]",
        )}
      >
        <p className="font-display text-3xl uppercase text-paper">{titre}</p>
        <p className="pt-1 font-body text-sm text-paper/90">{texte}</p>
      </div>
      <button type="button" onClick={onFermer} className={`${buttonPrimary} w-full`}>
        Retour aux défis
      </button>
    </div>
  );
}
