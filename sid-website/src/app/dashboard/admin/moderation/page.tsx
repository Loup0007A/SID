"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { Profile } from "@/types/database";
import type { Announcement, AnnouncementSeverity, MaintenanceFlag, SanctionType, SanctionView } from "@/types/admin";
import { inputClass, labelClass } from "@/lib/ui";
import clsx from "clsx";
import { DECOR_CHANGED_EVENT, type DecorKey, type DecorMode, type SiteDecor } from "@/components/seasonal/siteDecor";
import { EVENTS, EVENT_ORDER } from "@/lib/events";
import { ElectionAdmin } from "@/components/admin/ElectionAdmin";
import { SidIcon } from "@/components/icons/SidIcon";
import Link from "@/components/Lien";
import { storeReveals } from "@/lib/reveals";
import type { Reveals } from "@/lib/navigation";
import { SiteTabs } from "@/components/admin/SiteTabs";
import { AdminPanel, AdminTabBar, useAdminTab, type AdminTab } from "@/components/admin/AdminTabs";
import { DatabaseSearch } from "@/components/admin/DatabaseSearch";
import { PROFILE_PUBLIC_COLUMNS } from "@/lib/profileColumns";

const DECOR_MODES: { v: DecorMode; label: string; hint: string }[] = [
  { v: "auto", label: "Automatique", hint: "Pendant la période de l'événement (heure de Paris)." },
  { v: "on", label: "Toujours", hint: "Affiché tout de suite, jusqu'à ce que tu changes d'avis." },
  { v: "off", label: "Désactivé", hint: "Aucune décoration, même pendant la période." },
];

const DECOR_EVENTS = EVENT_ORDER.map((k) => EVENTS[k]);

const SECTION_LABELS: Record<string, string> = {
  shop: "Boutique",
  chat: "Messagerie",
  bank: "Banque & Bourse",
  quests: "Quêtes",
  registrations: "Nouvelles candidatures",
  simulations: "Simulations",
};

const SANCTION_LABELS: Record<SanctionType, string> = {
  warning: "Avertissement",
  mute: "Mute",
  freeze: "Geler le compte",
  ban: "Bannir",
  fine: "Amende",
};

const SEVERITY_LABELS: Record<AnnouncementSeverity, string> = {
  info: "Information",
  warning: "Avertissement",
  critical: "Critique",
};

export default function ModerationPage() {
  const supabase = createClient();
  const [message, setMessage] = useState<string | null>(null);
  const [founder, setFounder] = useState(false);

  // Annonces
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [annForm, setAnnForm] = useState({ title: "", body: "", severity: "info" as AnnouncementSeverity });

  // Maintenance
  const [flags, setFlags] = useState<MaintenanceFlag[]>([]);
  const [flagMessages, setFlagMessages] = useState<Record<string, string>>({});

  // Décor saisonnier
  const [decor, setDecor] = useState<SiteDecor | null>(null);
  const [decorSaving, setDecorSaving] = useState(false);

  // Pages en aperçu (Lot 66)
  const [reveals, setReveals] = useState<Reveals | null>(null);

  // Sanctions
  const [members, setMembers] = useState<Profile[]>([]);
  const [sanctions, setSanctions] = useState<SanctionView[]>([]);
  const [sanctionForm, setSanctionForm] = useState({
    userId: "",
    type: "warning" as SanctionType,
    reason: "",
    amount: "",
    durationMinutes: "",
  });

  async function refreshAnnouncements() {
    const { data } = await supabase.rpc("list_all_announcements");
    setAnnouncements((data ?? []) as Announcement[]);
  }
  async function refreshFlags() {
    const { data } = await supabase.rpc("list_maintenance_flags");
    setFlags((data ?? []) as MaintenanceFlag[]);
  }
  async function refreshDecor() {
    const { data } = await supabase.rpc("site_decor");
    if (data) setDecor(data as SiteDecor);
  }
  async function changeDecor(key: DecorKey, mode: DecorMode) {
    setDecorSaving(true);
    const { data, error } = await supabase.rpc("set_site_decor", { p_decor: key, p_mode: mode });
    setDecorSaving(false);
    if (error) {
      setMessage(`Échec : ${error.message}`);
      return;
    }
    setDecor(data as SiteDecor);
    window.dispatchEvent(new CustomEvent(DECOR_CHANGED_EVENT, { detail: data }));
  }
  async function refreshReveals() {
    const { data, error } = await supabase.rpc("site_reveals");
    setReveals(error ? null : ((data ?? {}) as Reveals));
  }
  async function toggleWedding(on: boolean) {
    if (on && !confirm("Dévoiler la page Mariages à tous les membres ?")) return;
    const { data, error } = await supabase.rpc("set_wedding_public", { p_on: on });
    if (error) {
      setMessage(`Échec : ${error.message}`);
      return;
    }
    setReveals(data as Reveals);
    storeReveals(data as Reveals);
    setMessage(on ? "La page Mariages est visible par tous." : "La page Mariages est de nouveau réservée aux admins.");
  }
  async function refreshSanctions() {
    const { data } = await supabase.rpc("list_all_sanctions");
    setSanctions((data ?? []) as SanctionView[]);
  }

  useEffect(() => {
    (async () => {
      const { data: m } = await supabase.from("profiles").select(PROFILE_PUBLIC_COLUMNS).eq("status", "active").order("nickname");
      setMembers(m ?? []);
      const { data: auth } = await supabase.auth.getUser();
      if (auth.user) {
        const { data: me } = await supabase.from("profiles").select("is_founder").eq("id", auth.user.id).maybeSingle();
        setFounder(!!me?.is_founder);
      }
      await Promise.all([refreshAnnouncements(), refreshFlags(), refreshSanctions(), refreshDecor(), refreshReveals()]);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function createAnnouncement(e: React.FormEvent) {
    e.preventDefault();
    if (!annForm.title.trim()) return;
    const { error } = await supabase.rpc("create_announcement", {
      p_title: annForm.title,
      p_body: annForm.body,
      p_severity: annForm.severity,
    });
    if (error) {
      setMessage(`Échec : ${error.message}`);
      return;
    }
    setAnnForm({ title: "", body: "", severity: "info" });
    await refreshAnnouncements();
  }

  async function deactivateAnnouncement(id: string) {
    const { error } = await supabase.rpc("deactivate_announcement", { p_id: id });
    if (error) {
      setMessage(`Échec : ${error.message}`);
      return;
    }
    await refreshAnnouncements();
  }

  async function toggleFlag(flag: MaintenanceFlag) {
    const { error } = await supabase.rpc("set_maintenance", {
      p_key: flag.key,
      p_enabled: !flag.is_enabled,
      p_message: flagMessages[flag.key] ?? null,
    });
    if (error) {
      setMessage(`Échec : ${error.message}`);
      return;
    }
    await refreshFlags();
  }

  async function issueSanction(e: React.FormEvent) {
    e.preventDefault();
    if (!sanctionForm.userId) {
      setMessage("Choisis un membre.");
      return;
    }
    const { error } = await supabase.rpc("issue_sanction", {
      p_user_id: sanctionForm.userId,
      p_type: sanctionForm.type,
      p_reason: sanctionForm.reason || null,
      p_amount: sanctionForm.type === "fine" ? Number(sanctionForm.amount) || 0 : null,
      p_duration_minutes: sanctionForm.durationMinutes ? Number(sanctionForm.durationMinutes) : null,
    });
    if (error) {
      setMessage(`Échec : ${error.message}`);
      return;
    }
    setMessage("Sanction appliquée.");
    setSanctionForm({ userId: "", type: "warning", reason: "", amount: "", durationMinutes: "" });
    await refreshSanctions();
  }

  async function liftSanction(id: string) {
    if (!confirm("Lever cette sanction maintenant ?")) return;
    const { error } = await supabase.rpc("lift_sanction", { p_id: id });
    if (error) {
      setMessage(`Échec : ${error.message}`);
      return;
    }
    await refreshSanctions();
  }

  const tabs: AdminTab[] = [
    { key: "annonces", label: "Annonces", icon: "megaphone", badge: announcements.filter((a) => a.is_active).length || undefined },
    { key: "sites", label: "Sites et sections", icon: "gear" },
    { key: "evenements", label: "Événements", icon: "calendar" },
    { key: "sanctions", label: "Sanctions", icon: "gavel", badge: sanctions.filter((s) => s.is_active && s.type !== "warning" && s.type !== "fine").length || undefined },
    ...(founder ? [{ key: "base", label: "Base de données", icon: "magnifier" } as AdminTab] : []),
  ];
  const [tab, go] = useAdminTab(tabs, "annonces");

  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl uppercase tracking-wide text-red">Modération</h1>
      {message && <p className="font-mono text-sm text-red">{message}</p>}

      <AdminTabBar tabs={tabs} tab={tab} onChange={go} label="Sections de la modération" />

      <AdminPanel id="annonces" tab={tab}>
      {/* Annonces */}
      <section className="space-y-4">
        <h2 className="font-display text-lg uppercase text-paper">Annonces à la connexion</h2>
        <p className="font-body text-sm text-paper/60">
          Affichées à chaque membre tant qu&apos;il n&apos;a pas cliqué sur « J&apos;ai compris ».
        </p>
        <form onSubmit={createAnnouncement} className="glass-card space-y-3 p-4">
          <label className="space-y-1 block">
            <span className={labelClass}>Titre</span>
            <input required className={inputClass} value={annForm.title} onChange={(e) => setAnnForm((f) => ({ ...f, title: e.target.value }))} />
          </label>
          <label className="space-y-1 block">
            <span className={labelClass}>Message</span>
            <textarea rows={3} className={inputClass} value={annForm.body} onChange={(e) => setAnnForm((f) => ({ ...f, body: e.target.value }))} />
          </label>
          <label className="space-y-1 block">
            <span className={labelClass}>Niveau</span>
            <select
              className={inputClass}
              value={annForm.severity}
              onChange={(e) => setAnnForm((f) => ({ ...f, severity: e.target.value as AnnouncementSeverity }))}
            >
              {(Object.keys(SEVERITY_LABELS) as AnnouncementSeverity[]).map((s) => (
                <option key={s} value={s}>{SEVERITY_LABELS[s]}</option>
              ))}
            </select>
          </label>
          <button className="rounded-lg bg-red px-4 py-2 font-display text-sm uppercase text-ink hover:bg-red-light">
            Publier l&apos;annonce
          </button>
        </form>

        <div className="space-y-2">
          {announcements.map((a) => (
            <div key={a.id} className="glass-card flex flex-wrap items-center justify-between gap-3 p-3">
              <div>
                <p className="font-display uppercase">
                  {a.title} {!a.is_active && <span className="text-paper/65">(désactivée)</span>}
                </p>
                <p className="font-mono text-xs text-paper/65">{SEVERITY_LABELS[a.severity]} · {new Date(a.created_at).toLocaleString("fr-FR")}</p>
              </div>
              {a.is_active && (
                <button onClick={() => deactivateAnnouncement(a.id)} className="rounded-lg border border-red px-3 py-1 font-mono text-xs uppercase text-red hover:bg-red hover:text-ink">
                  Désactiver
                </button>
              )}
            </div>
          ))}
          {announcements.length === 0 && <p className="font-body text-sm text-paper/60">Aucune annonce.</p>}
        </div>
      </section>

      </AdminPanel>

      <AdminPanel id="sites" tab={tab}>
      {/* Maintenance */}
      <section className="space-y-4">
        <h2 className="font-display text-lg uppercase text-paper">Sites et rubriques</h2>
        <p className="font-body text-sm text-paper/60">
          Ouvre ou ferme la Cartographie et le Wiki, et choisis les rubriques présentes sur le Dossier Central. Une rubrique décochée disparaît
          des menus, de l&apos;accueil et de la recherche ; sa page affiche « Rubrique fermée » aux membres.
        </p>
        <SiteTabs />
      </section>

      <section className="space-y-4">
        <h2 className="font-display text-lg uppercase text-paper">Suspendre une section du site</h2>
        <p className="font-body text-sm text-paper/60">
          Désactiver une section bloque les actions correspondantes côté serveur (pas seulement l&apos;affichage).
        </p>
        <div className="space-y-2">
          {flags.map((f) => (
            <div key={f.key} className="glass-card flex flex-wrap items-center gap-3 p-4">
              <div className="min-w-[10rem] flex-1">
                <p className="font-display uppercase">{SECTION_LABELS[f.key] ?? f.key}</p>
                <span className={clsx("font-mono text-xs uppercase", f.is_enabled ? "text-blue-light" : "text-red")}>
                  {f.is_enabled ? "Active" : "Suspendue"}
                </span>
              </div>
              <input
                placeholder="Message affiché aux membres"
                className={`${inputClass} basis-full sm:basis-0 sm:flex-[2]`}
                defaultValue={f.message ?? ""}
                onChange={(e) => setFlagMessages((m) => ({ ...m, [f.key]: e.target.value }))}
              />
              <button
                onClick={() => toggleFlag(f)}
                className={clsx(
                  "rounded-lg px-4 py-2 font-mono text-xs uppercase",
                  f.is_enabled ? "border border-red text-red hover:bg-red hover:text-ink" : "bg-blue text-ink hover:bg-blue-light"
                )}
              >
                {f.is_enabled ? "Suspendre" : "Réactiver"}
              </button>
            </div>
          ))}
        </div>
      </section>

      </AdminPanel>

      <AdminPanel id="evenements" tab={tab}>
      {/* Affichage événementiel */}
      <section className="space-y-4">
        <h2 className="font-display text-lg uppercase text-paper">Affichage événementiel</h2>
        <p className="font-body text-sm text-paper/60">
          Décorations d&apos;événement sur les trois sites (Dossier Central, Cartographie, Wiki), visibles par tous :
          purement visuelles, elles ne changent rien au fonctionnement.
        </p>
        {DECOR_EVENTS.map((ev) => {
          const shown = decor ? !!decor[ev.key] : false;
          const mode = decor ? (decor[`${ev.key}_mode` as const] ?? null) : null;
          const missing = !!decor && mode === null;
          return (
            <div key={ev.key} className="glass-card flex flex-wrap items-center gap-4 p-4">
              <div className="min-w-[12rem] flex-1 space-y-1">
                <p className="font-display uppercase">
                  <SidIcon name={ev.icon} /> {ev.name}
                </p>
                <p className="font-body text-xs text-paper/60">{ev.description}</p>
                {decor && !missing && (
                  <span className={clsx("font-mono text-xs uppercase", !shown && "text-paper/65")} style={shown ? { color: ev.color } : undefined}>
                    {shown ? "Affiché en ce moment" : "Pas affiché en ce moment"}
                  </span>
                )}
                {missing && <span className="font-mono text-xs text-red">Migration 0067 à lancer dans Supabase.</span>}
              </div>
              <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={`Décor : ${ev.name}`}>
                {DECOR_MODES.map((m) => (
                  <button
                    key={m.v}
                    role="radio"
                    aria-checked={mode === m.v}
                    title={m.hint}
                    disabled={decorSaving || !decor || missing}
                    onClick={() => changeDecor(ev.key, m.v)}
                    className={clsx(
                      "rounded-lg px-4 py-2 font-mono text-xs uppercase disabled:opacity-50",
                      mode === m.v ? "bg-blue text-ink" : "border border-white/20 text-paper/70 hover:bg-white/10"
                    )}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
              {mode && (
                <p className="basis-full font-mono text-[11px] text-paper/65">
                  {mode === "auto" ? `Automatique : ${ev.period} (heure de Paris).` : DECOR_MODES.find((m) => m.v === mode)?.hint}
                </p>
              )}
              {ev.key === "election" && !missing && (
                <ElectionAdmin
                  onSaved={() =>
                    supabase.rpc("site_decor").then(({ data }) => {
                      if (!data) return;
                      setDecor(data as SiteDecor);
                      window.dispatchEvent(new CustomEvent(DECOR_CHANGED_EVENT, { detail: data }));
                    })
                  }
                />
              )}
            </div>
          );
        })}
      </section>

      {/* Pages en aperçu */}
      {reveals && (
        <section className="space-y-4">
          <h2 className="font-display text-lg uppercase text-paper">Pages en aperçu</h2>
          <div className="glass-card flex flex-wrap items-center gap-4 p-4">
            <SidIcon name="rings" size={34} />
            <div className="min-w-[14rem] flex-1">
              <p className="font-display uppercase">
                <Link href="/dashboard/mariage" className="hover:underline">
                  Mariages
                </Link>
              </p>
              <p className="font-body text-sm text-paper/65">
                {reveals.wedding
                  ? "Visible par tous : chaque membre peut faire sa demande."
                  : "Réservée aux admins : eux seuls voient la page et peuvent s'y demander en mariage."}
              </p>
            </div>
            <button
              onClick={() => toggleWedding(!reveals.wedding)}
              aria-pressed={!!reveals.wedding}
              className={clsx(
                "rounded-lg border px-4 py-2 font-mono text-xs uppercase",
                reveals.wedding ? "border-white/20 text-paper/80 hover:bg-white/10" : "border-blue bg-blue text-ink hover:bg-blue-light"
              )}
            >
              {reveals.wedding ? "Remettre en aperçu" : "Dévoiler à tous"}
            </button>
          </div>
        </section>
      )}

      </AdminPanel>

      <AdminPanel id="sanctions" tab={tab}>
      {/* Sanctions */}
      <section className="space-y-4">
        <h2 className="font-display text-lg uppercase text-paper">Sanctions</h2>
        <p className="font-body text-sm text-paper/60">
          Au-delà du bannir/mute rapides (page Administration) : gel de compte (bloque achats, bourse, emprunt,
          quêtes), amende, et durée limitée optionnelle (la sanction est levée automatiquement à l&apos;échéance).
        </p>

        <form onSubmit={issueSanction} className="glass-card grid grid-cols-1 gap-3 p-4 sm:grid-cols-2">
          <label className="space-y-1 block">
            <span className={labelClass}>Membre</span>
            <select className={inputClass} value={sanctionForm.userId} onChange={(e) => setSanctionForm((f) => ({ ...f, userId: e.target.value }))}>
              <option value="">Choisir…</option>
              {members.map((m) => (
                <option key={m.id} value={m.id}>{m.nickname}</option>
              ))}
            </select>
          </label>
          <label className="space-y-1 block">
            <span className={labelClass}>Type</span>
            <select className={inputClass} value={sanctionForm.type} onChange={(e) => setSanctionForm((f) => ({ ...f, type: e.target.value as SanctionType }))}>
              {(Object.keys(SANCTION_LABELS) as SanctionType[]).map((t) => (
                <option key={t} value={t}>{SANCTION_LABELS[t]}</option>
              ))}
            </select>
          </label>
          <label className="space-y-1 sm:col-span-2 block">
            <span className={labelClass}>Raison</span>
            <input className={inputClass} value={sanctionForm.reason} onChange={(e) => setSanctionForm((f) => ({ ...f, reason: e.target.value }))} />
          </label>
          {sanctionForm.type === "fine" && (
            <label className="space-y-1 block">
              <span className={labelClass}>Montant de l&apos;amende</span>
              <input type="number" min={0} className={inputClass} value={sanctionForm.amount} onChange={(e) => setSanctionForm((f) => ({ ...f, amount: e.target.value }))} />
            </label>
          )}
          <label className="space-y-1 block">
            <span className={labelClass}>Durée en minutes (vide = définitif)</span>
            <input
              type="number"
              min={1}
              className={inputClass}
              value={sanctionForm.durationMinutes}
              onChange={(e) => setSanctionForm((f) => ({ ...f, durationMinutes: e.target.value }))}
              placeholder="Ex : 1440 pour 24h"
            />
          </label>
          <button className="rounded-lg sm:col-span-2 bg-red py-2 font-display uppercase text-ink hover:bg-red-light">
            Appliquer la sanction
          </button>
        </form>

        <div className="space-y-2">
          {sanctions.map((s) => (
            <div key={s.id} className="glass-card flex flex-wrap items-center justify-between gap-3 p-3">
              <div>
                <p className="font-display uppercase">
                  {SANCTION_LABELS[s.type]} — {s.nickname} {!s.is_active && <span className="text-paper/65">(terminée)</span>}
                </p>
                <p className="font-mono text-xs text-paper/65">
                  {s.reason || "Aucune raison précisée"}
                  {s.amount != null && ` · ${s.amount.toLocaleString("fr-FR")} z`}
                  {s.expires_at && ` · jusqu'au ${new Date(s.expires_at).toLocaleString("fr-FR")}`}
                  {s.issued_by_nickname && ` · par ${s.issued_by_nickname}`}
                </p>
              </div>
              {s.is_active && s.type !== "warning" && s.type !== "fine" && (
                <button onClick={() => liftSanction(s.id)} className="rounded-lg border border-blue px-3 py-1 font-mono text-xs uppercase text-blue hover:bg-blue hover:text-ink">
                  Lever maintenant
                </button>
              )}
            </div>
          ))}
          {sanctions.length === 0 && <p className="font-body text-sm text-paper/60">Aucune sanction émise.</p>}
        </div>
      </section>
      </AdminPanel>

      {founder && (
        <AdminPanel id="base" tab={tab}>
          {tab === "base" && <DatabaseSearch />}
        </AdminPanel>
      )}
    </div>
  );
}
