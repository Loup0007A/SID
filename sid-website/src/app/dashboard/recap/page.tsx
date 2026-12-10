"use client";

import "./recap.css";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Lecteur } from "@/components/recap/Lecteur";
import { FiltreEncre, Tampon } from "@/components/recap/briques";
import { Photo } from "@/components/recap/planches";
import { date, type Recap } from "@/types/recap";
import { BRAND } from "@/lib/brand";

/** Récap de l'année (Lot 112, migration 0147) : le dossier, puis le lecteur plein écran. */

const message = (e: { message: string; code?: string }) =>
  /recap_|PGRST202/.test(`${e.message} ${e.code ?? ""}`) ? "Le récap arrive avec la migration 0147." : e.message;

export default function RecapPage() {
  const supabase = createClient();
  const [annees, setAnnees] = useState<number[] | null>(null);
  const [annee, setAnnee] = useState<number | null>(null);
  const [recap, setRecap] = useState<Recap | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [ouvert, setOuvert] = useState(false);

  // Années qui ont un dossier ; en janvier, celle qui vient de finir.
  useEffect(() => {
    let vivant = true;
    (async () => {
      const { data, error } = await supabase.rpc("recap_dispo");
      if (!vivant) return;
      if (error) return setErreur(message(error));
      const liste = ((data ?? []) as number[]).map(Number);
      const q = new URLSearchParams(window.location.search);
      const demandee = Number(q.get("annee"));
      const now = new Date();
      setAnnees(liste);
      setAnnee(
        liste.includes(demandee) ? demandee : now.getMonth() === 0 && liste.includes(now.getFullYear() - 1) ? now.getFullYear() - 1 : (liste[0] ?? null),
      );
      if (q.get("ouvrir") === "1") setOuvert(true);
    })();
    return () => {
      vivant = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (annee === null) return;
    let vivant = true;
    setRecap(null);
    (async () => {
      const { data, error } = await supabase.rpc("recap_annee", { p_annee: annee });
      if (!vivant) return;
      if (error) return setErreur(message(error));
      setErreur(null);
      setRecap(data as Recap);
    })();
    return () => {
      vivant = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [annee]);

  function fermer() {
    setOuvert(false);
    if (window.location.search) window.history.replaceState(null, "", window.location.pathname);
  }

  const sigle = BRAND.name.replace(/\./g, "");

  return (
    <div className="space-y-6">
      {!ouvert && <FiltreEncre />}
      <header className="space-y-1">
        <h1 className="font-display text-3xl uppercase tracking-wide text-red">Récap de l&apos;année</h1>
        <p className="max-w-2xl font-body text-sm text-paper/85">
          Ton année au S.I.D., planche par planche : présence, missions, zénis, messages, terrain, jeux, et le profil d&apos;agent qui en ressort. À la fin, une fiche
          à enregistrer en image.
        </p>
      </header>

      {annees && annees.length > 1 && (
        <div role="group" aria-label="Année du dossier" className="flex flex-wrap gap-2">
          {annees.map((a) => (
            <button
              key={a}
              type="button"
              aria-pressed={a === annee}
              onClick={() => setAnnee(a)}
              className={`rounded-full border px-4 py-1.5 font-mono text-sm ${a === annee ? "border-gold bg-gold text-ink" : "border-paper/30 text-paper hover:border-paper/60"}`}
            >
              {a}
            </button>
          ))}
        </div>
      )}

      {erreur ? (
        <p className="glass-card max-w-xl p-4 font-body text-sm">{erreur}</p>
      ) : (
        <div className="recap flex flex-col items-center gap-5 pb-6 pt-8">
          <button
            type="button"
            className={`recap-dossier ${recap ? "pret" : ""}`}
            onClick={() => setOuvert(true)}
            disabled={!recap}
            aria-label={recap ? `Ouvrir le dossier ${recap.annee}` : "Ouverture du dossier…"}
          >
            <span className="onglet" aria-hidden="true">
              {sigle}/{annee ?? "…"}
            </span>
            <span className="feuille" aria-hidden="true" />
            <span className="couv" aria-hidden="true">
              <span className="etiquette">
                <span className="block font-mono text-[11px] opacity-75">Dossier annuel</span>
                <span className="line-clamp-2 block break-words font-body text-[17px] font-extrabold leading-tight">{recap ? `Agent ${recap.agent.nickname}` : "…"}</span>
              </span>
              <span className="annee">{annee ?? ""}</span>
              {recap && (
                <span className="photo">
                  <Photo r={recap} largeur={22} />
                </span>
              )}
              {recap && (
                <span className="tampon">
                  <Tampon apres={0.35} rot={-14} taille="10cqw" couleur="#b3211b">
                    Déclassifié
                  </Tampon>
                </span>
              )}
              <span className="ouvrir">{recap ? "Ouvrir" : "Ouverture…"}</span>
            </span>
          </button>

          <div className="space-y-1 text-center font-mono text-xs text-paper/75">
            {recap && <p>{recap.complete ? `Année ${recap.annee} complète.` : `Chiffres arrêtés au ${date(recap.jusqu_au)}, complétés chaque jour jusqu'au 31 décembre.`}</p>}
            <p>Touche à droite pour avancer, à gauche pour revenir, appuie longuement pour faire une pause.</p>
          </div>
        </div>
      )}

      {ouvert && recap && <Lecteur recap={recap} onFermer={fermer} />}
    </div>
  );
}
