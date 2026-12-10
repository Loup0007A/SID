"use client";

import { useEffect, useState } from "react";
import Link from "@/components/Lien";
import { BRAND, isTabHidden } from "@/lib/brand";

/** Accueil, de décembre à fin janvier : le dossier de l'année est prêt. */
export function RecapBandeau() {
  const [annee, setAnnee] = useState<number | null>(null);
  useEffect(() => {
    const d = new Date();
    if (d.getMonth() === 11) setAnnee(d.getFullYear());
    else if (d.getMonth() === 0) setAnnee(d.getFullYear() - 1);
  }, []);
  if (!annee || isTabHidden("recap")) return null;

  return (
    <Link
      href={`/dashboard/recap?annee=${annee}&ouvrir=1`}
      scroll={false}
      className="recap-bandeau group relative mt-6 block rounded-[4px_16px_16px_16px] bg-[#e2b55a] text-[#1a140b] shadow-[0_18px_40px_rgb(0_0_0/0.35)] transition hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e2b55a] focus-visible:ring-offset-4 focus-visible:ring-offset-ink"
    >
      <span aria-hidden="true" className="absolute -top-[22px] left-0 h-6 rounded-t-xl bg-[#e2b55a] px-4 pt-[5px] font-mono text-[11px] tracking-wide">
        {BRAND.name.replace(/\./g, "")}/{annee}
      </span>
      <span className="flex items-center gap-4 px-4 py-3 sm:px-5">
        <span aria-hidden="true" className="shrink-0 text-[52px] font-black leading-[0.8] text-[#b3211b] sm:text-[64px]" style={{ fontFamily: '"SID Stencil", Impact, sans-serif' }}>
          {annee}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-body text-base font-extrabold leading-tight sm:text-lg">Ton dossier {annee} est déclassifié</span>
          <span className="block font-body text-sm leading-snug text-[#1a140b]/80">Ton année au S.I.D. en planches, jusqu&apos;à ton profil d&apos;agent.</span>
        </span>
        <span className="hidden shrink-0 rounded-full bg-[#1a140b] px-4 py-2 font-body text-sm font-extrabold text-[#e2b55a] transition group-hover:bg-[#b3211b] group-hover:text-[#f6f0e0] sm:inline-block">
          Ouvrir
        </span>
      </span>
    </Link>
  );
}
