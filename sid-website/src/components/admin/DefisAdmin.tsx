"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { buttonPrimary, inputClass, labelClass } from "@/lib/ui";
import { zenis } from "@/types/defis";

/** Administration → Économie → Défis (Lot 110, migration 0145). */

type Admin = {
  actif: boolean;
  mise_max: number;
  commission: number;
  delai_heures: number;
  ouverts_max: number;
  essais_jour: number;
  places_max: number;
  decisives_max?: number;
  objet: { id: string; name: string; price: number; actif: boolean } | null;
  stats: { decisives?: number; en_attente: number; joues_7j: number; joues: number; mises_7j: number; commission_totale: number; rejets_7j: number; essais_7j: number };
};

export function DefisAdmin() {
  const supabase = useMemo(() => createClient(), []);
  const [d, setD] = useState<Admin | null>(null);
  const [absent, setAbsent] = useState(false);
  const [f, setF] = useState({ actif: true, mise_max: "", commission: "", delai_heures: "", ouverts_max: "", essais_jour: "", places_max: "", decisives_max: "" });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc("defis_admin");
    if (error) return setAbsent(true);
    const a = data as Admin;
    setD(a);
    setF({
      actif: a.actif,
      mise_max: String(Math.round(Number(a.mise_max))),
      commission: String(Math.round(Number(a.commission) * 1000) / 10),
      delai_heures: String(a.delai_heures),
      ouverts_max: String(a.ouverts_max),
      essais_jour: String(a.essais_jour ?? 3),
      places_max: String(a.places_max ?? 10),
      decisives_max: String(a.decisives_max ?? 3),
    });
  }, [supabase]);
  useEffect(() => {
    load();
  }, [load]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    const { error } = await supabase.rpc("defis_config_set", {
      p: {
        actif: f.actif,
        mise_max: Number(f.mise_max),
        commission: Number(f.commission.replace(",", ".")) / 100,
        delai_heures: Number(f.delai_heures),
        ouverts_max: Number(f.ouverts_max),
        essais_jour: Number(f.essais_jour),
        places_max: Number(f.places_max),
        ...(d?.decisives_max !== undefined ? { decisives_max: Number(f.decisives_max) } : {}),
      },
    });
    setBusy(false);
    if (error) {
      setMsg({ ok: false, text: error.message.includes("check") ? "Valeur hors limites (commission 0 à 25 %, délai 1 à 336 h, 1 à 50 défis, 1 à 20 essais, 1 à 50 places)." : error.message });
      return;
    }
    setMsg({ ok: true, text: "Réglages enregistrés." });
    load();
  }

  if (absent) return <p className="font-body text-sm text-paper/65">Lance la migration <code className="font-mono text-xs">0145_defis.sql</code>.</p>;
  if (!d) return <p className="font-body text-sm text-paper/60">Chargement…</p>;
  const s = d.stats;

  return (
    <section className="space-y-6">
      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          ["Défis ouverts", String(s.en_attente)],
          ["Manches jouées (7 j)", `${s.joues_7j} / ${s.joues} en tout`],
          ["Mises en jeu (7 j)", zenis(s.mises_7j)],
          ["Commission versée", zenis(s.commission_totale)],
        ].map(([k, v]) => (
          <div key={k} className="glass-card flex flex-col-reverse px-4 py-3">
            <dt className="font-mono text-[10px] uppercase text-paper/70">{k}</dt>
            <dd className="font-display text-xl">{v}</dd>
          </div>
        ))}
      </dl>
      {s.rejets_7j > 0 && (
        <p className="font-body text-sm text-paper/80">
          {s.rejets_7j} essai{s.rejets_7j > 1 ? "s" : ""} ou manche{s.rejets_7j > 1 ? "s" : ""} refusé{s.rejets_7j > 1 ? "s" : ""} par le contrôle des scores cette semaine.
        </p>
      )}

      <form onSubmit={save} className="glass-card grid gap-4 p-5 sm:grid-cols-2">
        <label className="flex items-center gap-3 sm:col-span-2">
          <input type="checkbox" checked={f.actif} onChange={(e) => setF({ ...f, actif: e.target.checked })} className="h-5 w-5 accent-red" />
          <span className="font-body text-sm">Défis ouverts (sinon, on ne peut plus en lancer ni en relever ; ceux en cours se terminent)</span>
        </label>
        <label className="block space-y-1">
          <span className={labelClass}>Mise maximale (z)</span>
          <input type="number" min={0} step={1} value={f.mise_max} onChange={(e) => setF({ ...f, mise_max: e.target.value })} className={inputClass} />
        </label>
        <label className="block space-y-1">
          <span className={labelClass}>Commission (% du pot, 0 à 25)</span>
          <input type="number" min={0} max={25} step={0.5} value={f.commission} onChange={(e) => setF({ ...f, commission: e.target.value })} className={inputClass} />
        </label>
        <label className="block space-y-1">
          <span className={labelClass}>Délai pour relever (heures)</span>
          <input type="number" min={1} max={336} step={1} value={f.delai_heures} onChange={(e) => setF({ ...f, delai_heures: e.target.value })} className={inputClass} />
        </label>
        <label className="block space-y-1">
          <span className={labelClass}>Défis ouverts par agent</span>
          <input type="number" min={1} max={50} step={1} value={f.ouverts_max} onChange={(e) => setF({ ...f, ouverts_max: e.target.value })} className={inputClass} />
        </label>
        <label className="block space-y-1">
          <span className={labelClass}>Essais par jour et par jeu</span>
          <input type="number" min={1} max={20} step={1} value={f.essais_jour} onChange={(e) => setF({ ...f, essais_jour: e.target.value })} className={inputClass} />
        </label>
        <label className="block space-y-1">
          <span className={labelClass}>Adversaires par défi (au plus)</span>
          <input type="number" min={1} max={50} step={1} value={f.places_max} onChange={(e) => setF({ ...f, places_max: e.target.value })} className={inputClass} />
        </label>
        {d.decisives_max !== undefined && (
          <label className="block space-y-1">
            <span className={labelClass}>Manches décisives à égalité (0 : mises rendues)</span>
            <input type="number" min={0} max={5} step={1} value={f.decisives_max} onChange={(e) => setF({ ...f, decisives_max: e.target.value })} className={inputClass} />
          </label>
        )}
        <p className="font-body text-xs text-paper/70 sm:col-span-2">
          La commission est prise sur le pot de chaque manche gagnée et versée à la caisse commune ; rien n&apos;est pris en cas d&apos;égalité.
          {d.decisives_max ? ` À égalité, les deux rejouent une manche décisive sur une nouvelle partie, sans nouvelle mise, jusqu'à ${d.decisives_max} fois ; puis les mises sont rendues.${d.stats.decisives ? ` En cours : ${d.stats.decisives}.` : ""}` : ""}
          {d.objet
            ? ` Essais en plus : objet « ${d.objet.name} » à ${zenis(d.objet.price)}${d.objet.actif ? "" : " (retiré de la vente)"}, réglable dans la boutique.`
            : " Aucun objet « Essais de défi » dans la boutique : crée-en un (effet Essais de défi) pour en proposer."}
        </p>
        {msg && (
          <p role={msg.ok ? "status" : "alert"} className={msg.ok ? "font-body text-sm text-paper sm:col-span-2" : "font-body text-sm text-red-light sm:col-span-2"}>
            {msg.text}
          </p>
        )}
        <button type="submit" disabled={busy} className={`${buttonPrimary} sm:col-span-2 sm:justify-self-start`}>
          Enregistrer
        </button>
      </form>
    </section>
  );
}
