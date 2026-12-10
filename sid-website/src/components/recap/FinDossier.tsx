"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { PROFILS, type Recap } from "@/types/recap";
import { brandify } from "@/lib/brand";
import { Fondu, Tampon } from "./briques";
import { Photo, ajuste } from "./planches";
import { dessinerFiche, statsFiche } from "./fiche";

/** Dernière planche : la fiche d'agent, à enregistrer en image ou à partager. */
export function FinDossier({ r, onRevoir }: { r: Recap; onRevoir: () => void }) {
  const stats = statsFiche(r);
  const pr = PROFILS[r.profil.cle];
  const [image, setImage] = useState<{ blob: Blob; url: string } | null>(null);
  const [partage, setPartage] = useState(false);
  const [rate, setRate] = useState(false);
  const slug =
    r.agent.nickname
      .toLowerCase()
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "agent";
  const nom = `dossier-${r.annee}-${slug}.png`;

  // L'image est prête avant le clic : le partage doit partir dans le geste lui-même (Safari).
  useEffect(() => {
    let vivant = true;
    let url = "";
    const t = window.setTimeout(async () => {
      try {
        const blob = await dessinerFiche(r);
        if (!vivant) return;
        url = URL.createObjectURL(blob);
        setImage({ blob, url });
        const f = new File([blob], nom, { type: "image/png" });
        setPartage(typeof navigator.share === "function" && !!navigator.canShare?.({ files: [f] }));
      } catch {
        if (vivant) setRate(true);
      }
    }, 600);
    return () => {
      vivant = false;
      clearTimeout(t);
      if (url) URL.revokeObjectURL(url);
    };
  }, [r, nom]);

  async function partager() {
    if (!image) return;
    try {
      await navigator.share({ files: [new File([image.blob], nom, { type: "image/png" })], title: brandify(`Mon année ${r.annee} au S.I.D.`) });
    } catch {
      /* partage annulé */
    }
  }

  return (
    <>
      <div className="recap-fiche">
        <span className="recap-trombone" aria-hidden="true" />
        <div className="flex items-start justify-between gap-[3cqw]">
          <div className="min-w-0 space-y-[2.6cqw] pt-[1cqw]">
            <p className="entete">Fiche d&apos;agent</p>
            <p className="annee">{r.annee}</p>
          </div>
          <Photo r={r} largeur={15} />
        </div>
        <p className="nom mt-[4.5cqw]">Agent {r.agent.nickname}</p>
        <p className="profil mt-[1.4cqw]">{pr.nom}</p>
        {stats.length === 0 && <p className="recap-petit mt-[4cqw]">Dossier encore presque vierge. L&apos;an prochain, il se remplira.</p>}
        {stats.length > 0 && (
          <dl>
            {stats.map((s, i) => (
              <div key={s.nom} className="recap-fondu flex flex-col-reverse justify-end" style={{ "--retard": `${0.75 + i * 0.1}s` } as CSSProperties}>
                <dt>{s.nom}</dt>
                <dd style={ajuste(s.valeur, 30, 8.6)}>{s.valeur}</dd>
              </div>
            ))}
          </dl>
        )}
        <div className="pointer-events-none absolute -bottom-[2.5cqw] right-[2cqw]">
          <Tampon apres={1.75} rot={-11} taille="7.4cqw" couleur="#b3211b">
            Déclassifié
          </Tampon>
        </div>
      </div>

      <Fondu apres={1.1} className="recap-actions">
        {image ? (
          <a className="recap-btn" href={image.url} download={nom}>
            <Fleche /> Enregistrer l&apos;image
          </a>
        ) : (
          <span className="recap-btn opacity-60" aria-live="polite">
            {rate ? "Image indisponible" : "Préparation de l'image…"}
          </span>
        )}
        {partage && (
          <button type="button" className="recap-btn creux" onClick={partager}>
            Partager
          </button>
        )}
      </Fondu>
      <Fondu apres={1.4} className="flex justify-center">
        <button type="button" className="recap-lien" onClick={onRevoir}>
          Revoir le dossier depuis le début
        </button>
      </Fondu>
    </>
  );
}

function Fleche() {
  return (
    <svg viewBox="0 0 24 24" width="1.1em" height="1.1em" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 4v11M7 10.5l5 5 5-5M5 20h14" />
    </svg>
  );
}
