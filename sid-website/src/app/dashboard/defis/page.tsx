"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import clsx from "clsx";
import { createClient } from "@/lib/supabase/client";
import { MiniJeu } from "@/components/avent/MiniJeu";
import { GENRES, JEUX, type Genre } from "@/components/avent/jeux";
import { buttonOutline, buttonPrimary, inputClass, labelClass } from "@/lib/ui";
import { dans, nombre, plat, zenis, type Defi, type DefiAgent, type DefiJeu, type DefisEtat, type Essai, type EssaiResultat, type MancheResultat, type Resultat, type Decisive, type DecisiveResultat } from "@/types/defis";

/**
 * Défis entre agents (Lot 110 / 111, migrations 0145 et 0146).
 * Le lanceur s'essaie au jeu (3 essais par jour et par jeu, puis des
 * crédits achetés), puis défie avec le score d'un essai ; un ou plusieurs
 * agents relèvent le défi sur la même partie, chacun avec sa mise.
 */

type Preset = { contre: string; mise: number; revanche: boolean };
type Session =
  | { mode: "essai"; jeu: DefiJeu }
  | { mode: "manche"; jeu: DefiJeu; defi: Defi }
  | { mode: "decisive"; jeu: DefiJeu; decisive: Decisive };
type Rpc = ReturnType<typeof createClient>["rpc"];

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
  const [publier, setPublier] = useState<Essai | null>(null);
  const [vise, setVise] = useState<string | null>(null);
  const [choisi, setChoisi] = useState<string>("");
  const [preset, setPreset] = useState<Preset>({ contre: "", mise: 0, revanche: false });
  const [maintenant, setMaintenant] = useState(() => Date.now());
  const panneau = useRef<HTMLDivElement>(null);

  const charger = useCallback(async () => {
    const { data, error } = await supabase.rpc("defis_etat");
    // Sans la 0146, l'ancienne réponse n'a pas les essais : page en attente.
    if (error || !data || !("essais" in (data as object))) {
      setAbsent(true);
      return;
    }
    setEtat(data as DefisEtat);
  }, [supabase]);

  useEffect(() => {
    charger();
    const q = new URLSearchParams(window.location.search);
    setVise(q.get("defi"));
    if (q.get("jeu")) setChoisi(q.get("jeu")!);
    if (q.get("contre")) setPreset({ contre: q.get("contre")!, mise: 0, revanche: false });
    const t = setInterval(() => setMaintenant(Date.now()), 60_000);
    return () => clearInterval(t);
  }, [charger]);

  // Arrivée depuis une notification : le défi visé à l'écran.
  useEffect(() => {
    if (!etat || !vise) return;
    const el = document.getElementById(`defi-${vise}`);
    if (el) setTimeout(() => el.scrollIntoView({ behavior: "smooth", block: "center" }), 200);
  }, [etat, vise]);

  const choisir = useCallback((jeu: string, defiler: boolean) => {
    setChoisi(jeu);
    if (defiler) setTimeout(() => panneau.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
  }, []);

  async function action(fn: "defi_retirer" | "defi_refuser" | "defi_manche_abandonner" | "defi_decisive_abandonner", arg: Record<string, string>, ok: string) {
    setMessage(null);
    const { error } = await supabase.rpc(fn, arg);
    setMessage(error ? { ok: false, texte: error.message } : { ok: true, texte: ok });
    charger();
  }

  if (absent) return <p className="glass-card max-w-xl p-6 font-body text-sm text-paper/80">Les défis se mettent à jour : reviens dans quelques minutes.</p>;
  if (!etat) return <p className="font-body text-paper/70">Ouverture de la salle des défis…</p>;

  const jeux = new Map(etat.jeux.map((j) => [j.jeu, j]));
  const p = etat.moi.palmares;
  const jeuChoisi = jeux.get(choisi) ?? null;

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl space-y-1">
          <h1 className="font-display text-3xl uppercase tracking-wide text-red">Salle des défis</h1>
          <p className="font-body text-sm text-paper/85">
            Choisis un mini-jeu et fais tes essais ({etat.config.essais_jour} par jour et par jeu). Défie ensuite un agent, ou plusieurs, avec ton meilleur
            score : chacun mise autant et joue la même partie. Le meilleur score emporte la mise
            {etat.config.commission > 0 ? `, moins ${Math.round(etat.config.commission * 100)} % pour la caisse commune` : ""}.
            {(etat.config.decisives_max ?? 0) > 0
              ? ` À égalité, vous rejouez tous les deux une manche décisive sur une nouvelle partie, sans nouvelle mise${(etat.config.decisives_max ?? 0) > 1 ? ` (jusqu'à ${etat.config.decisives_max})` : ""} ; après la dernière égalité, chacun reprend sa mise.`
              : " À égalité, chacun reprend sa mise."}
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
              <dd className={clsx("whitespace-nowrap font-display text-xl", k === "Bilan" && (p.gains > 0 ? "text-green-300" : p.gains < 0 ? "text-red-light" : ""))}>{v}</dd>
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

      {(etat.decisives ?? []).length > 0 && (
        <section className="space-y-3" aria-labelledby="titre-decisives">
          <h2 id="titre-decisives" className="font-display text-xl uppercase tracking-wide">
            Manches décisives
          </h2>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {(etat.decisives ?? []).map((x) => (
              <CarteDecisive
                key={x.id}
                x={x}
                max={etat.config.decisives_max ?? 3}
                vise={x.defi.id === vise}
                maintenant={maintenant}
                onJouer={() => jeux.get(x.defi.jeu) && setSession({ mode: "decisive", jeu: jeux.get(x.defi.jeu)!, decisive: x })}
                onAbandonner={() => action("defi_decisive_abandonner", { p_decisive: x.id }, "Manche décisive abandonnée : elle compte 0.")}
              />
            ))}
          </div>
        </section>
      )}

      {etat.manches_en_cours.length > 0 && (
        <section className="glass-card space-y-2 border-red/40 p-4" aria-labelledby="titre-manches">
          <h2 id="titre-manches" className="font-display text-lg uppercase">
            Manche pas terminée
          </h2>
          {etat.manches_en_cours.map((m) => (
            <div key={m.manche} className="flex flex-wrap items-center justify-between gap-2 font-body text-sm">
              <span>
                {m.defi.nom} contre {m.defi.lanceur.nickname} : elle comptera 0 {dans(new Date(new Date(m.debut).getTime() + 30 * 60_000).toISOString(), maintenant)}.
              </span>
              <button type="button" onClick={() => action("defi_manche_abandonner", { p_manche: m.manche }, "Manche abandonnée.")} className={buttonOutline}>
                Abandonner
              </button>
            </div>
          ))}
        </section>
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
                onRelever={() => jeux.get(d.jeu) && setSession({ mode: "manche", jeu: jeux.get(d.jeu)!, defi: d })}
                onRefuser={() => action("defi_refuser", { p_defi: d.id }, "Défi refusé.")}
              />
            ))}
          </div>
        </section>
      )}

      <section className="space-y-4" aria-labelledby="titre-lancer">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="titre-lancer" className="font-display text-xl uppercase tracking-wide">
            Lancer un défi
          </h2>
          <p className="font-body text-sm text-paper/85">
            Choisis un jeu, fais un essai, puis défie avec le score qui te plaît.
            {etat.moi.credits > 0 && ` Essais achetés : ${etat.moi.credits}.`}
          </p>
        </div>
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)]">
          <Catalogue jeux={etat.jeux} choisi={choisi} onChoisir={choisir} />
          <div ref={panneau} className={clsx("order-first scroll-mt-20 lg:sticky lg:top-20 lg:order-none lg:self-start", !jeuChoisi && "hidden lg:block")}>
            {jeuChoisi ? (
              <PanneauJeu
                j={jeuChoisi}
                etat={etat}
                rpc={supabase.rpc.bind(supabase)}
                onEssai={() => setSession({ mode: "essai", jeu: jeuChoisi })}
                onPublier={(e) => setPublier(e)}
                onMaj={charger}
              />
            ) : (
              <p className="glass-card p-5 font-body text-sm text-paper/85">Choisis un jeu dans la liste pour voir tes essais du jour.</p>
            )}
          </div>
        </div>
      </section>

      <section className="glass-card min-w-0 space-y-3 p-4 sm:p-5" aria-labelledby="titre-mes-defis">
        <h2 id="titre-mes-defis" className="font-display text-lg uppercase">
          Mes défis ouverts
        </h2>
        {etat.mes_defis.length === 0 ? (
          <p className="font-body text-sm text-paper/80">Aucun défi ouvert. Fais un essai : ton score sera celui à battre.</p>
        ) : (
          <ul className="divide-y divide-white/10">
            {etat.mes_defis.map((d) => (
              <MonDefi
                key={d.id}
                d={d}
                vise={d.id === vise}
                maintenant={maintenant}
                onRetirer={() =>
                  action(
                    "defi_retirer",
                    { p_defi: d.id },
                    d.prises === 0 ? "Défi supprimé, mise rendue." : "Défi clos : les places non prises te sont rendues.",
                  )
                }
              />
            ))}
          </ul>
        )}
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="glass-card min-w-0 space-y-3 p-4 sm:p-5" aria-labelledby="titre-resultats">
          <h2 id="titre-resultats" className="font-display text-lg uppercase">
            Mes résultats
          </h2>
          {etat.resultats.length === 0 ? (
            <p className="font-body text-sm text-paper/80">Pas encore de duel joué.</p>
          ) : (
            <ul className="divide-y divide-white/10">
              {etat.resultats.map((r) => {
                const agent = r.autre ? etat.agents.find((a) => a.id === r.autre!.id) : undefined;
                return (
                  <LigneResultat
                    key={r.manche}
                    r={r}
                    moi={etat.moi.id}
                    vise={r.defi === vise}
                    onRevanche={
                      agent && jeux.has(r.jeu) && etat.config.actif
                        ? () => {
                            setPreset({ contre: agent.id, mise: r.mise, revanche: true });
                            choisir(r.jeu, true);
                          }
                        : undefined
                    }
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
                  <th className="px-1 text-right font-normal" title="Victoires">
                    V
                  </th>
                  <th className="px-1 text-right font-normal" title="Défaites">
                    D
                  </th>
                  <th className="px-1 text-right font-normal" title="Nuls">
                    N
                  </th>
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
                {etat.derniers.map((d) => {
                  const g = d.gagnant === "lanceur" ? d.lanceur : d.agent;
                  const pd = d.gagnant === "lanceur" ? d.agent : d.lanceur;
                  return (
                    <li key={d.manche} className="flex flex-wrap items-baseline justify-between gap-x-3 py-1.5 font-body text-sm">
                      <span className="min-w-0">
                        {d.gagnant ? (
                          <>
                            <b>{g}</b> bat {pd}
                          </>
                        ) : (
                          <>
                            {d.lanceur} et {d.agent} à égalité
                          </>
                        )}
                        <span className="text-paper/80"> · {d.nom}</span>
                      </span>
                      <span className="font-mono text-xs text-paper/85">
                        {d.decisive
                          ? `${nombre(d.score_lanceur)} partout, puis ${nombre(d.gagnant === "agent" ? d.decisive.score_agent : d.decisive.score_lanceur)} – ${nombre(d.gagnant === "agent" ? d.decisive.score_lanceur : d.decisive.score_agent)}`
                          : `${nombre(d.gagnant === "agent" ? d.score_agent : d.score_lanceur)} – ${nombre(d.gagnant === "agent" ? d.score_lanceur : d.score_agent)}`}
                        {d.mise > 0 ? ` · ${zenis(d.mise * 2)}` : ""}
                      </span>
                    </li>
                  );
                })}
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
          etat={etat}
          onFermer={() => {
            setSession(null);
            charger();
          }}
          onPublier={(e) => {
            setSession(null);
            setPublier(e);
            charger();
          }}
        />
      )}
      {publier && jeux.get(publier.jeu) && (
        <Publier
          essai={publier}
          jeu={jeux.get(publier.jeu)!}
          etat={etat}
          preset={preset}
          onFermer={(texte) => {
            setPublier(null);
            if (texte) {
              setMessage({ ok: true, texte });
              setPreset({ contre: "", mise: 0, revanche: false });
            }
            charger();
          }}
        />
      )}
    </div>
  );
}

/** Les 24 jeux : recherche, familles, courte description. */
function Catalogue({ jeux, choisi, onChoisir }: { jeux: DefiJeu[]; choisi: string; onChoisir: (jeu: string, defiler: boolean) => void }) {
  const [q, setQ] = useState("");
  const [genre, setGenre] = useState<Genre | null>(null);
  const liste = jeux.filter((j) => {
    const info = JEUX[j.jeu];
    if (genre && info?.genre !== genre) return false;
    if (!q.trim()) return true;
    return plat(`${j.nom} ${info?.resume ?? ""} ${info?.genre ?? ""}`).includes(plat(q.trim()));
  });

  return (
    <div className="min-w-0 space-y-3">
      <label className="block space-y-1">
        <span className={labelClass}>Chercher un jeu</span>
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="luge, 2048, rythme…" className={inputClass} />
      </label>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Familles de jeux">
        {[null, ...GENRES].map((g) => (
          <button
            key={g ?? "tous"}
            type="button"
            aria-pressed={genre === g}
            onClick={() => setGenre(g)}
            className={clsx(
              "rounded-full border px-3 py-1.5 font-mono text-xs uppercase",
              genre === g ? "border-paper bg-paper text-encre" : "border-white/20 text-paper/90 hover:border-paper",
            )}
          >
            {g ?? "Tous"}
          </button>
        ))}
      </div>
      {liste.length === 0 ? (
        <p className="font-body text-sm text-paper/85">Aucun jeu ne correspond.</p>
      ) : (
        <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
          {liste.map((j) => {
            const info = JEUX[j.jeu];
            const actif = j.jeu === choisi;
            return (
              <li key={j.jeu}>
                <button
                  type="button"
                  aria-pressed={actif}
                  onClick={() => onChoisir(j.jeu, window.innerWidth < 1024)}
                  className={clsx(
                    "glass-card flex h-full w-full flex-col gap-0.5 px-3 py-2.5 text-left transition-colors",
                    actif ? "border-red ring-2 ring-red/60" : "hover:border-red/60",
                  )}
                >
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="font-display uppercase leading-tight">{j.nom}</span>
                    <span className="shrink-0 font-mono text-[10px] uppercase text-paper/80">{info?.genre}</span>
                  </span>
                  <span className="font-body text-xs leading-snug text-paper/90">{info?.resume}</span>
                  {j.record && (
                    <span className="mt-auto pt-0.5 font-mono text-[11px] text-paper/80">
                      Record {nombre(j.record.score)} · {j.record.nickname}
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/** Le jeu choisi : essais du jour, scores, défier. */
function PanneauJeu({
  j,
  etat,
  rpc,
  onEssai,
  onPublier,
  onMaj,
}: {
  j: DefiJeu;
  etat: DefisEtat;
  rpc: Rpc;
  onEssai: () => void;
  onPublier: (e: Essai) => void;
  onMaj: () => void;
}) {
  const essais = etat.essais.filter((e) => e.jeu === j.jeu);
  const utilisables = essais.filter((e) => e.utilisable).sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
  const meilleur = utilisables[0]?.id;
  const peutJouer = etat.config.actif && (j.restants > 0 || etat.moi.credits > 0);
  const info = JEUX[j.jeu];

  return (
    <section className="glass-card space-y-4 p-4 sm:p-5" aria-labelledby="titre-jeu-choisi">
      <div>
        <p className="font-mono text-[10px] uppercase text-paper/80">{info?.genre}</p>
        <h3 id="titre-jeu-choisi" className="font-display text-xl uppercase leading-tight">
          {j.nom}
        </h3>
        <p className="pt-1 font-body text-sm text-paper/90">{j.consigne}</p>
        <p className="pt-1 font-body text-xs text-paper/85">
          Record : {j.record ? `${nombre(j.record.score)} par ${j.record.nickname}` : "aucun"}
          {j.mon_record ? ` · le tien : ${nombre(j.mon_record)}` : ""}
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/15 px-3 py-2">
        <p className="font-body text-sm">
          Essais aujourd&apos;hui : <b>{j.restants}</b> sur {etat.config.essais_jour}
          {etat.moi.credits > 0 && <span className="text-paper/85"> · {etat.moi.credits} acheté{etat.moi.credits > 1 ? "s" : ""}</span>}
        </p>
        <button type="button" disabled={!peutJouer} onClick={onEssai} className={buttonPrimary}>
          Faire un essai
        </button>
      </div>
      {!peutJouer && etat.config.actif && <RacheterEssais etat={etat} rpc={rpc} onFait={onMaj} />}

      {essais.length > 0 && (
        <div className="space-y-1">
          <h4 className="font-display text-sm uppercase">Tes essais</h4>
          <ul className="divide-y divide-white/10">
            {essais.map((e) => (
              <li key={e.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span className={clsx("font-body text-sm", !e.utilisable && "text-paper/80")}>
                  <b className="font-display text-base">{nombre(e.score)}</b>
                  {e.id === meilleur && <span className="ml-2 font-mono text-[10px] uppercase text-gold">meilleur</span>}
                  <span className="block font-mono text-[11px] text-paper/80">
                    {e.fin ? new Date(e.fin).toLocaleString("fr-FR", { weekday: "short", hour: "2-digit", minute: "2-digit" }) : ""}
                    {e.statut === "rejetee" ? ` · non compté : ${e.motif ?? "refusé"}` : !e.utilisable ? " · déjà en jeu" : ""}
                  </span>
                </span>
                {e.utilisable && (
                  <button type="button" disabled={!etat.config.actif} onClick={() => onPublier(e)} className={buttonOutline}>
                    Défier avec ce score
                  </button>
                )}
              </li>
            ))}
          </ul>
          <p className="font-body text-xs text-paper/80">Un essai sert à un seul défi, le jour même ou le lendemain.</p>
        </div>
      )}
    </section>
  );
}

/** Plus d'essais : utiliser un objet en poche, sinon en acheter un. */
function RacheterEssais({ etat, rpc, onFait }: { etat: DefisEtat; rpc: Rpc; onFait: () => void }) {
  const [busy, setBusy] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const poche = etat.en_poche[0];
  const objet = etat.boutique;
  const trop = objet ? objet.price > (etat.moi.solde ?? 0) : false;

  async function go(fn: () => PromiseLike<{ error: { message: string } | null }>) {
    setBusy(true);
    setErreur(null);
    const { error } = await fn();
    setBusy(false);
    if (error) setErreur(error.message);
    else onFait();
  }

  return (
    <div className="space-y-2 rounded-lg border border-gold/50 bg-gold/10 p-3">
      <p className="font-body text-sm">Plus d&apos;essais aujourd&apos;hui pour ce jeu.</p>
      {poche ? (
        <button type="button" disabled={busy} onClick={() => go(() => rpc("use_item_effect", { p_effect: "defi_essais", p_power: poche.power }))} className={`${buttonPrimary} w-full`}>
          Utiliser un objet « Essais de défi » (+{poche.power})
        </button>
      ) : objet ? (
        <>
          <button type="button" disabled={busy || trop} onClick={() => go(() => rpc("defi_essais_acheter", { p_item: objet.id }))} className={`${buttonPrimary} w-full`}>
            Acheter « {objet.name} » : +{objet.essais} essais, {zenis(objet.price)}
          </button>
          {trop && <p className="font-body text-xs text-red-light">Ton solde ne suffit pas.</p>}
        </>
      ) : (
        <p className="font-body text-xs text-paper/85">Reviens demain : aucun objet « Essais de défi » n&apos;est en vente.</p>
      )}
      {erreur && (
        <p role="alert" className="font-body text-xs text-red-light">
          {erreur}
        </p>
      )}
    </div>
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
    <article id={`defi-${d.id}`} className={clsx("glass-card flex flex-col gap-3 p-4", pourMoi && "border-gold/60", vise && "ring-2 ring-accent-2")}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-display uppercase leading-tight">{d.nom}</p>
          <p className="flex items-center gap-1.5 pt-1 font-body text-sm text-paper/85">
            <Avatar a={d.lanceur} taille="h-6 w-6" />
            <span className="min-w-0 truncate">
              {d.lanceur.nickname}
              {pourMoi ? " te défie" : d.places > 1 ? ` défie ${d.places} agents` : " défie tout le S.I.D."}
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
        {d.mise > 0 ? `Mise ${zenis(d.mise)} · gain possible ${zenis(d.mise * 2)}` : "Sans mise"}
        {d.places > 1 ? ` · ${d.places - d.prises} place${d.places - d.prises > 1 ? "s libres" : " libre"} sur ${d.places}` : ""} · expire {dans(d.expire_at, maintenant)}
      </p>
      {d.manches.some((m) => m.statut !== "en_cours") && (
        <p className="font-body text-xs text-paper/85">
          Déjà joué :{" "}
          {d.manches
            .filter((m) => m.statut !== "en_cours")
            .map((m) => `${m.agent.nickname} ${nombre(m.score)}`)
            .join(", ")}
        </p>
      )}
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

function MonDefi({ d, vise, maintenant, onRetirer }: { d: Defi; vise: boolean; maintenant: number; onRetirer: () => void }) {
  const libres = d.places - d.prises;
  return (
    <li id={`defi-${d.id}`} className={clsx("space-y-1.5 py-3", vise && "rounded-lg ring-2 ring-accent-2")}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-body text-sm">
            <b className="font-display uppercase">{d.nom}</b>
            <span className="font-mono text-xs text-paper/85">
              {" "}
              · ton score {nombre(d.score_lanceur)}
              {d.mise > 0 ? ` · ${zenis(d.mise)} par place` : ""}
            </span>
          </p>
          <p className="font-body text-xs text-paper/85">
            {d.adversaire ? `Lancé à ${d.adversaire.nickname}` : d.places > 1 ? `${d.prises} place${d.prises > 1 ? "s" : ""} prise${d.prises > 1 ? "s" : ""} sur ${d.places}` : "Ouvert à tous"} · expire{" "}
            {dans(d.expire_at, maintenant)}
          </p>
        </div>
        <button
          type="button"
          onClick={onRetirer}
          className="rounded-lg border border-white/20 px-3 py-1.5 font-mono text-xs uppercase text-paper/90 hover:border-red hover:text-red"
          title={d.prises === 0 ? "Le défi est supprimé et ta mise rendue" : "Plus personne ne pourra le relever ; les places non prises te sont rendues"}
        >
          {d.prises === 0 ? "Supprimer" : `Clore${libres > 0 && d.mise > 0 ? ` (+${zenis(d.mise * libres)})` : ""}`}
        </button>
      </div>
      {d.manches.length > 0 && (
        <ul className="space-y-0.5 pl-1">
          {d.manches.map((m) => (
            <li key={m.id} className="flex items-baseline justify-between gap-2 font-body text-xs">
              <span className="min-w-0 truncate">{m.agent.nickname}</span>
              <span className="shrink-0 font-mono">
                {m.statut === "en_cours" ? (
                  "joue sa manche"
                ) : m.statut === "decisive" ? (
                  <>
                    {nombre(m.score)} · égalité, manche décisive{(m.decisives?.length ?? 0) > 1 ? ` n° ${m.decisives!.length}` : ""}
                  </>
                ) : (
                  <>
                    {nombre(m.score)} ·{" "}
                    <span className={m.gagnant === d.lanceur.id ? "text-green-300" : m.gagnant ? "text-red-light" : ""}>
                      {m.gagnant === d.lanceur.id ? "gagné" : m.gagnant ? "perdu" : "égalité"}
                    </span>
                  </>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

function LigneResultat({ r, moi, vise, onRevanche }: { r: Resultat; moi: string; vise: boolean; onRevanche?: () => void }) {
  const gagne = r.gagnant === moi;
  const nul = r.gagnant === null;
  return (
    <li id={vise ? `defi-${r.defi}` : undefined} className={clsx("flex items-center justify-between gap-3 py-2", vise && "rounded-lg ring-2 ring-accent-2")}>
      <div className="min-w-0">
        <p className="font-body text-sm">
          <span className={clsx("font-display uppercase", gagne ? "text-green-300" : nul ? "text-paper" : "text-red-light")}>
            {gagne ? "Gagné" : nul ? "Égalité" : "Perdu"}
          </span>{" "}
          contre {r.autre?.nickname ?? "un agent"} · {r.nom}
        </p>
        <p className="font-mono text-xs text-paper/85">
          {nombre(r.mon_score)} – {nombre(r.son_score)}
          {r.decisive ? `, puis ${nombre(r.decisive.mon_score)} – ${nombre(r.decisive.son_score)} en manche décisive${r.decisive.numero > 1 ? ` n° ${r.decisive.numero}` : ""}` : ""}
          {r.lanceur ? " · ton défi" : ""}
          {r.motif ? ` · ta manche : ${r.motif}` : ""}
        </p>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1">
        {r.mise > 0 && (
          <span className={clsx("font-mono text-sm", gagne ? "text-green-300" : nul ? "text-paper/85" : "text-red-light")}>
            {gagne ? `+${zenis((r.gain ?? 0) - r.mise)}` : nul ? "±0 z" : `−${zenis(r.mise)}`}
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

/** Réglages du défi, une fois le score choisi. */
function Publier({ essai, jeu, etat, preset, onFermer }: { essai: Essai; jeu: DefiJeu; etat: DefisEtat; preset: Preset; onFermer: (texte?: string) => void }) {
  const supabase = useMemo(() => createClient(), []);
  const [adv, setAdv] = useState(etat.agents.some((a) => a.id === preset.contre) ? preset.contre : "");
  const [places, setPlaces] = useState("1");
  const [mise, setMise] = useState(String(preset.mise || 0));
  const [mot, setMot] = useState(preset.revanche ? "Revanche !" : "");
  const [busy, setBusy] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const n = adv ? 1 : Math.min(etat.config.places_max, Math.max(1, Math.floor(Number(places) || 1)));
  const m = Math.max(0, Math.floor(Number(mise.replace(",", ".")) || 0));
  const total = m * n;
  const ouverts = etat.mes_defis.length;
  const probleme =
    ouverts >= etat.config.ouverts_max
      ? `Tu as déjà ${ouverts} défis ouverts : attends qu'on les relève, ou retires-en un.`
      : m > etat.config.mise_max
        ? `Mise maximale : ${zenis(etat.config.mise_max)}.`
        : total > (etat.moi.solde ?? 0)
          ? `Ton solde ne couvre pas ${zenis(total)}.`
          : null;

  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && !busy && onFermer();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [busy, onFermer]);

  async function lancer() {
    setBusy(true);
    setErreur(null);
    const { error } = await supabase.rpc("defi_lancer", {
      p_essai: essai.id,
      p_adversaire: adv || null,
      p_mise: m,
      p_places: n,
      p_message: mot || null,
    });
    setBusy(false);
    if (error) {
      setErreur(error.message);
      return;
    }
    const qui = adv ? etat.agents.find((a) => a.id === adv)?.nickname : null;
    onFermer(
      qui
        ? `Défi lancé à ${qui} : ${etat.config.delai_heures} h pour le relever.`
        : `Défi lancé${n > 1 ? ` pour ${n} agents` : ""} : ${etat.config.delai_heures} h pour le relever.`,
    );
  }

  return (
    <Fenetre titre={jeu.nom} sousTitre="Lancer le défi" onFermer={() => !busy && onFermer()}>
      <div className="space-y-4">
        <div className="rounded-xl border border-gold/50 bg-gold/10 p-3 text-center">
          <p className="font-display text-4xl text-gold">{nombre(essai.score)}</p>
          <p className="font-mono text-[11px] uppercase text-paper/85">le score à battre</p>
        </div>
        <label className="block space-y-1">
          <span className={labelClass}>Adversaire</span>
          <select value={adv} onChange={(e) => setAdv(e.target.value)} className={inputClass}>
            <option value="">Tout le S.I.D.</option>
            {etat.agents.map((a) => (
              <option key={a.id} value={a.id}>
                {a.nickname}
              </option>
            ))}
          </select>
        </label>
        {!adv && (
          <label className="block space-y-1">
            <span className={labelClass}>Combien d&apos;agents peuvent le relever ?</span>
            <input type="number" inputMode="numeric" min={1} max={etat.config.places_max} step={1} value={places} onChange={(e) => setPlaces(e.target.value)} className={inputClass} />
            <span className="block font-body text-xs text-paper/85">
              Chacun mise autant et joue contre ton score ; tu engages une mise par place (1 à {etat.config.places_max}). Les places non prises te sont rendues.
            </span>
          </label>
        )}
        <label className="block space-y-1">
          <span className={labelClass}>Mise par adversaire</span>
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
            {m > 0 ? `Tu engages ${zenis(total)}${n > 1 ? ` (${n} × ${zenis(m)})` : ""}.` : "0 : pour l'honneur."} Maximum {zenis(etat.config.mise_max)} par adversaire.
          </span>
        </label>
        <label className="block space-y-1">
          <span className={labelClass}>Message (facultatif)</span>
          <input type="text" maxLength={140} value={mot} onChange={(e) => setMot(e.target.value)} className={inputClass} placeholder="Prêt à perdre ?" />
        </label>
        {(probleme || erreur) && (
          <p role="alert" className="font-body text-sm text-red-light">
            {erreur ?? probleme}
          </p>
        )}
        <button type="button" disabled={busy || !!probleme || !etat.config.actif} onClick={lancer} className={`${buttonPrimary} w-full py-3`}>
          Lancer le défi
        </button>
      </div>
    </Fenetre>
  );
}

function Fenetre({ titre, sousTitre, onFermer, enJeu = false, bouton, children }: {
  titre: string;
  sousTitre: string;
  onFermer: () => void;
  enJeu?: boolean;
  bouton?: React.ReactNode;
  children: React.ReactNode;
}) {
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
            <p className="font-mono text-xs text-paper/80">{sousTitre}</p>
            <h2 id="defi-titre" className="font-display text-xl uppercase text-paper">
              {titre}
            </h2>
          </div>
          {bouton ?? (
            <button type="button" onClick={onFermer} className="rounded-lg px-2 py-1 font-mono text-xs uppercase text-paper/85 hover:text-paper">
              Fermer
            </button>
          )}
        </div>
        {children}
      </div>
    </div>
  );
}

/** Fenêtre de jeu : essai du lanceur ou manche d'un adversaire. */
function Partie({ session, etat, onFermer, onPublier }: { session: Session; etat: DefisEtat; onFermer: () => void; onPublier: (e: Essai) => void }) {
  const supabase = useMemo(() => createClient(), []);
  const [phase, setPhase] = useState<"intro" | "jeu" | "envoi" | "fin">("intro");
  const [partie, setPartie] = useState<{ id: string; graine: number } | null>(null);
  const [essai, setEssai] = useState<EssaiResultat | null>(null);
  const [manche, setManche] = useState<MancheResultat | null>(null);
  const [decisive, setDecisive] = useState<DecisiveResultat | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [restants, setRestants] = useState({ jour: session.jeu.restants, credits: etat.moi.credits });
  // Le meilleur essai encore utilisable sur ce jeu (avant la fenêtre et pendant).
  const [meilleur, setMeilleur] = useState<{ id: string; score: number } | null>(() =>
    etat.essais
      .filter((e) => e.jeu === session.jeu.jeu && e.utilisable)
      .reduce<{ id: string; score: number } | null>((m, e) => (!m || (e.score ?? 0) > m.score ? { id: e.id, score: e.score ?? 0 } : m), null),
  );
  const envoye = useRef(false);
  const j = session.jeu;
  const enJeu = phase === "jeu" || phase === "envoi";

  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && !enJeu && onFermer();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [enJeu, onFermer]);

  async function jouer() {
    setErreur(null);
    envoye.current = false;
    if (session.mode === "essai") {
      const { data, error } = await supabase.rpc("defi_essai_commencer", { p_jeu: j.jeu });
      if (error) return setErreur(error.message);
      const r = data as { essai: string; graine: number; restants: number; credits: number };
      setRestants({ jour: r.restants, credits: r.credits });
      setPartie({ id: r.essai, graine: r.graine });
    } else if (session.mode === "manche") {
      const { data, error } = await supabase.rpc("defi_relever", { p_defi: session.defi.id });
      if (error) return setErreur(error.message);
      const r = data as { manche: string; graine: number };
      setPartie({ id: r.manche, graine: r.graine });
    } else {
      const { data, error } = await supabase.rpc("defi_decisive_jouer", { p_decisive: session.decisive.id });
      if (error) return setErreur(error.message);
      const r = data as { decisive: string; graine: number };
      setPartie({ id: r.decisive, graine: r.graine });
    }
    setPhase("jeu");
  }

  async function terminer(score: number) {
    if (!partie || envoye.current) return;
    envoye.current = true;
    setPhase("envoi");
    const { data, error } =
      session.mode === "essai"
        ? await supabase.rpc("defi_essai_terminer", { p_essai: partie.id, p_score: score })
        : session.mode === "manche"
          ? await supabase.rpc("defi_terminer", { p_manche: partie.id, p_score: score })
          : await supabase.rpc("defi_decisive_terminer", { p_decisive: partie.id, p_score: score });
    if (error) {
      setErreur(error.message);
      setPhase("intro");
      return;
    }
    if (session.mode === "essai") {
      const r = data as EssaiResultat;
      setEssai(r);
      if (r.ok) setMeilleur((m) => (!m || r.score > m.score ? { id: r.essai, score: r.score } : m));
      setRestants({ jour: r.restants, credits: r.credits });
    } else if (session.mode === "manche") setManche(data as MancheResultat);
    else setDecisive(data as DecisiveResultat);
    setPhase("fin");
  }

  async function abandonner() {
    if (!partie) return;
    const texte = session.mode === "essai" ? "Abandonner cet essai ? Il compte dans tes essais du jour." : "Abandonner ? Ta manche compte 0.";
    if (!window.confirm(texte)) return;
    envoye.current = true;
    setPhase("envoi");
    if (session.mode === "essai") {
      await supabase.rpc("defi_essai_abandonner", { p_essai: partie.id });
      onFermer();
      return;
    }
    const { data, error } =
      session.mode === "manche"
        ? await supabase.rpc("defi_manche_abandonner", { p_manche: partie.id })
        : await supabase.rpc("defi_decisive_abandonner", { p_decisive: partie.id });
    if (error) {
      setErreur(error.message);
      setPhase("intro");
      return;
    }
    if (session.mode === "manche") setManche(data as MancheResultat);
    else setDecisive(data as DecisiveResultat);
    setPhase("fin");
  }

  const encore = restants.jour > 0 || restants.credits > 0;
  const sousTitre =
    session.mode === "essai"
      ? restants.jour > 0
        ? `Essai · ${restants.jour} sur ${etat.config.essais_jour} aujourd'hui`
        : restants.credits > 0
          ? `Essai · ${restants.credits} acheté${restants.credits > 1 ? "s" : ""}`
          : "Plus d'essais aujourd'hui"
      : session.mode === "manche"
        ? `Défi de ${session.defi.lanceur.nickname}${session.defi.mise > 0 ? ` · ${zenis(session.defi.mise)}` : ""}`
        : `Manche décisive${session.decisive.numero > 1 ? ` n° ${session.decisive.numero}` : ""} contre ${session.decisive.autre?.nickname ?? "ton adversaire"}`;

  return (
    <Fenetre
      titre={j.nom}
      sousTitre={sousTitre}
      onFermer={onFermer}
      enJeu={enJeu}
      bouton={
        <button
          type="button"
          onClick={phase === "jeu" ? abandonner : onFermer}
          disabled={phase === "envoi"}
          className="rounded-lg px-2 py-1 font-mono text-xs uppercase text-paper/85 hover:text-paper disabled:opacity-40"
        >
          {phase === "jeu" ? "Abandonner" : "Fermer"}
        </button>
      }
    >
      {phase === "jeu" && partie && <MiniJeu jeu={j.jeu} graine={partie.graine} onFin={terminer} />}
      {phase === "envoi" && <p className="py-10 text-center font-body text-sm text-paper/85">Enregistrement…</p>}

      {phase === "intro" && (
        <div className="space-y-4">
          {session.mode === "decisive" && (
            <div className="rounded-xl border border-gold/50 bg-gold/10 p-3 text-center">
              <p className="font-display text-2xl uppercase text-gold">Manche décisive</p>
              <p className="pt-1 font-body text-sm text-paper/90">
                {nombre(session.decisive.score_egal)} partout. Nouvelle partie, la même pour vous deux : le meilleur score l&apos;emporte
                {session.decisive.defi.mise > 0 ? `, et avec lui les deux mises (${zenis(session.decisive.defi.mise * 2)})` : ""}.
              </p>
            </div>
          )}
          {session.mode === "manche" && (
            <div className="rounded-xl border border-gold/50 bg-gold/10 p-3 text-center">
              <p className="font-display text-4xl text-gold">{nombre(session.defi.score_lanceur)}</p>
              <p className="font-mono text-[11px] uppercase text-paper/85">score à battre</p>
            </div>
          )}
          <p className="font-body text-sm text-paper/90">{j.consigne}</p>
          {JEUX[j.jeu]?.commandes && <p className="font-body text-xs text-paper/85">{JEUX[j.jeu].commandes}</p>}
          <p className="font-body text-xs text-paper/85">
            {session.mode === "essai"
              ? "L'essai commence dès que tu touches « Jouer ». Ton score servira, si tu veux, à défier d'autres agents sur cette même partie."
              : session.mode === "manche"
                ? "Une seule manche, qui commence dès que tu touches « Jouer ». Si tu abandonnes ou fermes la page, elle compte 0."
                : "Sans nouvelle mise. Elle commence dès que tu touches « Jouer » ; si tu abandonnes ou fermes la page, elle compte 0."}
          </p>
          {erreur && (
            <p role="alert" className="font-body text-sm text-red-light">
              {erreur}
            </p>
          )}
          {session.mode === "essai" && !encore ? (
            <RacheterEssais
              etat={etat}
              rpc={supabase.rpc.bind(supabase)}
              onFait={async () => {
                const { data } = await supabase.rpc("defis_etat");
                const d = data as DefisEtat | null;
                if (d) setRestants({ jour: d.jeux.find((x) => x.jeu === j.jeu)?.restants ?? 0, credits: d.moi.credits });
              }}
            />
          ) : (
            <button type="button" onClick={jouer} className={`${buttonPrimary} w-full py-3 text-lg`}>
              {session.mode === "manche" && session.defi.mise > 0 ? `Miser ${zenis(session.defi.mise)} et jouer` : "Jouer"}
            </button>
          )}
        </div>
      )}

      {phase === "fin" && session.mode === "essai" && essai && (
        <div className="space-y-4">
          <div role="status" className={clsx("rounded-xl border p-4 text-center", essai.ok ? "border-gold/50 bg-gold/10" : "border-red/50 bg-red/10")}>
            <p className="font-display text-4xl text-paper">{nombre(essai.score)}</p>
            <p className="pt-1 font-body text-sm text-paper/90">{essai.ok ? "Ton score pour cet essai." : `Essai non compté : ${essai.motif}.`}</p>
          </div>
          {essai.ok && (
            <button type="button" onClick={() => onPublier(versEssai(essai.essai, j.jeu, essai.score))} className={`${buttonPrimary} w-full py-3`}>
              Défier avec ce score
            </button>
          )}
          {meilleur && meilleur.id !== essai.essai && meilleur.score > essai.score && (
            <button type="button" onClick={() => onPublier(versEssai(meilleur.id, j.jeu, meilleur.score))} className={`${essai.ok ? buttonOutline : buttonPrimary} w-full`}>
              Défier avec ton meilleur score ({nombre(meilleur.score)})
            </button>
          )}
          {encore ? (
            <button
              type="button"
              onClick={() => {
                setEssai(null);
                setPartie(null);
                setPhase("intro");
              }}
              className={`${buttonOutline} w-full`}
            >
              Refaire un essai ({restants.jour > 0 ? `${restants.jour} restant${restants.jour > 1 ? "s" : ""}` : `${restants.credits} acheté${restants.credits > 1 ? "s" : ""}`})
            </button>
          ) : (
            <RacheterEssais
              etat={etat}
              rpc={supabase.rpc.bind(supabase)}
              onFait={async () => {
                const { data } = await supabase.rpc("defis_etat");
                const d = data as DefisEtat | null;
                if (d) setRestants({ jour: d.jeux.find((x) => x.jeu === j.jeu)?.restants ?? 0, credits: d.moi.credits });
              }}
            />
          )}
        </div>
      )}

      {phase === "fin" && session.mode === "manche" && manche && (
        <BilanManche r={manche} defi={session.defi} moi={etat.moi.id} onFermer={onFermer} />
      )}
      {phase === "fin" && session.mode === "decisive" && decisive && (
        <BilanDecisive r={decisive} x={session.decisive} moi={etat.moi.id} onFermer={onFermer} />
      )}
    </Fenetre>
  );
}

/** Un essai joué, pour la fenêtre « Lancer le défi ». */
const versEssai = (id: string, jeu: string, score: number): Essai => ({
  id,
  jeu,
  score,
  statut: "terminee",
  motif: null,
  fin: new Date().toISOString(),
  jour: "",
  credit: false,
  utilisable: true,
});

function BilanManche({ r, defi, moi, onFermer }: { r: MancheResultat; defi: Defi; moi: string; onFermer: () => void }) {
  const titre = r.egalite ? "Égalité" : r.gagnant === moi ? "Gagné" : "Perdu";
  const texte = r.egalite
    ? r.decisive
      ? `${nombre(r.score)} partout. Vous rejouez tous les deux une manche décisive, sur une nouvelle partie${defi.mise > 0 ? ", sans nouvelle mise" : ""}. Tu la retrouves en haut de la page des défis.`
      : `${nombre(r.score)} partout.${defi.mise > 0 ? " Chacun reprend sa mise." : ""}`
    : r.gagnant === moi
      ? `${nombre(r.score)} contre ${nombre(r.a_battre)}.${r.gain ? ` Tu remportes ${zenis(r.gain)}.` : ""}`
      : `${nombre(r.score)} contre ${nombre(r.a_battre)}.${r.motif ? ` Manche non comptée : ${r.motif}.` : ""}`;
  return (
    <div className="space-y-4">
      <div
        role="status"
        className={clsx(
          "rounded-xl border p-4 text-center",
          r.gagnant === moi ? "border-green-300/50 bg-green-300/10" : r.egalite ? "border-white/15 bg-white/[0.06]" : "border-red/50 bg-red/10",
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

/** Une manche décisive à jouer, ou jouée et en attente de l'autre. */
function CarteDecisive({
  x,
  max,
  vise,
  maintenant,
  onJouer,
  onAbandonner,
}: {
  x: Decisive;
  max: number;
  vise: boolean;
  maintenant: number;
  onJouer: () => void;
  onAbandonner: () => void;
}) {
  const enCours = !!x.debut && !x.j_ai_joue;
  return (
    <article id={`defi-${x.defi.id}`} className={clsx("glass-card flex flex-col gap-3 border-gold/60 p-4", vise && "ring-2 ring-accent-2")}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-display uppercase leading-tight">{x.defi.nom}</p>
          <p className="flex items-center gap-1.5 pt-1 font-body text-sm text-paper/85">
            <Avatar a={x.autre} taille="h-6 w-6" />
            <span className="min-w-0 truncate">Égalité avec {x.autre?.nickname ?? "un agent"}</span>
          </p>
        </div>
        <div className="shrink-0 text-right">
          <p className="font-display text-3xl leading-none text-gold">{nombre(x.score_egal)}</p>
          <p className="font-mono text-[10px] uppercase text-paper/80">partout</p>
        </div>
      </div>
      <p className="font-body text-sm text-paper/90">
        Manche décisive{max > 1 ? ` ${x.numero} sur ${max}` : ""} : une nouvelle partie, la même pour vous deux.
        {x.defi.mise > 0 ? ` Le meilleur score emporte ${zenis(x.defi.mise * 2)}${x.numero < max ? "" : " ; encore égalité, chacun reprend sa mise"}.` : ""}
      </p>
      <p className="font-mono text-xs text-paper/85">
        {x.j_ai_joue
          ? `Tu as fait ${nombre(x.mon_score)} · ${x.autre?.nickname ?? "l'autre"} a jusqu'à la fin du délai (${dans(x.expire_at, maintenant)})`
          : `${x.il_a_joue ? `${x.autre?.nickname ?? "L'autre"} a joué · ` : ""}à jouer ${dans(x.expire_at, maintenant)}, sinon elle compte 0`}
      </p>
      {!x.j_ai_joue && (
        <div className="mt-auto flex flex-wrap gap-2">
          {enCours ? (
            <button type="button" onClick={onAbandonner} className={`${buttonOutline} flex-1`}>
              Partie commencée : abandonner
            </button>
          ) : (
            <button type="button" onClick={onJouer} className={`${buttonPrimary} flex-1`}>
              Jouer la manche décisive
            </button>
          )}
        </div>
      )}
    </article>
  );
}

function BilanDecisive({ r, x, moi, onFermer }: { r: DecisiveResultat; x: Decisive; moi: string; onFermer: () => void }) {
  const autre = x.autre?.nickname ?? "ton adversaire";
  const sienne = x.lanceur ? r.score_agent : r.score_lanceur;
  let titre: string;
  let texte: string;
  if (r.attente) {
    titre = "Manche jouée";
    texte = `${nombre(r.score)}${r.motif ? ` (non comptée : ${r.motif})` : ""}. Il reste à ${autre} de jouer la sienne ; tu seras prévenu du résultat.`;
  } else if (!r.termine) {
    titre = "Encore égalité";
    texte = `${nombre(r.score)} partout. Une nouvelle manche décisive vous attend tous les deux${r.numero ? ` (n° ${r.numero})` : ""}.`;
  } else if (r.gagnant === moi) {
    titre = "Gagné";
    texte = `${nombre(r.score)} contre ${nombre(sienne)}.${r.gain ? ` Tu remportes ${zenis(r.gain)}.` : ""}`;
  } else if (r.gagnant) {
    titre = "Perdu";
    texte = `${nombre(r.score)} contre ${nombre(sienne)}.${r.motif ? ` Manche non comptée : ${r.motif}.` : ""}`;
  } else {
    titre = "Égalité";
    texte = `${nombre(r.score)} partout après la dernière manche décisive.${x.defi.mise > 0 ? " Chacun reprend sa mise." : ""}`;
  }
  return (
    <div className="space-y-4">
      <div
        role="status"
        className={clsx(
          "rounded-xl border p-4 text-center",
          r.gagnant === moi ? "border-green-300/50 bg-green-300/10" : r.termine && r.gagnant ? "border-red/50 bg-red/10" : "border-white/15 bg-white/[0.06]",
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
