"use client";

/**
 * Les morceaux du membre : fichiers audio choisis sur son appareil, gardés
 * dans le navigateur (IndexedDB) et lus sur place. Rien n'est envoyé au site.
 */

export type Perso = { id: string; nom: string; taille: number; duree: number; ajoute: number };

export const MAX_PERSO = 30;
export const TAILLE_MAX = 40 * 1024 * 1024;

const BASE = "sid-musique";
const MAGASIN = "fichiers";

type Fiche = Perso & { fichier: Blob };

function ouvrir(): Promise<IDBDatabase> {
  return new Promise((ok, ko) => {
    if (typeof indexedDB === "undefined") return ko(new Error("Stockage indisponible sur ce navigateur."));
    const r = indexedDB.open(BASE, 1);
    r.onupgradeneeded = () => {
      if (!r.result.objectStoreNames.contains(MAGASIN)) r.result.createObjectStore(MAGASIN, { keyPath: "id" });
    };
    r.onsuccess = () => ok(r.result);
    r.onerror = () => ko(r.error ?? new Error("Stockage indisponible."));
  });
}

async function requete<T>(mode: IDBTransactionMode, fn: (m: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await ouvrir();
  try {
    return await new Promise<T>((ok, ko) => {
      const t = db.transaction(MAGASIN, mode);
      const r = fn(t.objectStore(MAGASIN));
      t.oncomplete = () => ok(r.result);
      t.onerror = () => ko(t.error ?? new Error("Stockage refusé."));
      t.onabort = () => ko(t.error ?? new Error("Stockage plein."));
    });
  } finally {
    db.close();
  }
}

export async function listerPerso(): Promise<Perso[]> {
  const tout = await requete<Fiche[]>("readonly", (m) => m.getAll() as IDBRequest<Fiche[]>);
  return tout.map(({ id, nom, taille, duree, ajoute }) => ({ id, nom, taille, duree, ajoute })).sort((a, b) => a.ajoute - b.ajoute);
}

export async function lirePerso(id: string): Promise<Blob | null> {
  const f = await requete<Fiche | undefined>("readonly", (m) => m.get(id) as IDBRequest<Fiche | undefined>);
  return f?.fichier ?? null;
}

export async function supprimerPerso(id: string): Promise<void> {
  await requete("readwrite", (m) => m.delete(id));
}

function dureeDe(f: Blob): Promise<number> {
  return new Promise((ok, ko) => {
    const url = URL.createObjectURL(f);
    const a = new Audio();
    a.preload = "metadata";
    const fin = () => URL.revokeObjectURL(url);
    a.onloadedmetadata = () => {
      fin();
      Number.isFinite(a.duration) && a.duration > 1 ? ok(a.duration) : ko(new Error("Morceau trop court ou illisible."));
    };
    a.onerror = () => {
      fin();
      ko(new Error("Ce navigateur ne sait pas lire ce fichier."));
    };
    a.src = url;
  });
}

/** Ajoute un fichier audio ; refuse ce qui n'est pas du son, trop gros, ou au-delà de la limite. */
export async function ajouterPerso(f: File, deja: number): Promise<Perso> {
  if (deja >= MAX_PERSO) throw new Error(`${MAX_PERSO} morceaux au plus.`);
  if (!f.type.startsWith("audio/") && !/\.(mp3|ogg|oga|opus|m4a|aac|wav|flac|webm)$/i.test(f.name)) throw new Error("Ce n'est pas un fichier audio.");
  if (f.size > TAILLE_MAX) throw new Error("Fichier trop lourd (40 Mo au plus).");
  const duree = await dureeDe(f);
  const id = typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const nom = f.name.replace(/\.[a-z0-9]+$/i, "").replace(/[_]+/g, " ").trim().slice(0, 80) || "Sans titre";
  const fiche: Fiche = { id, nom, taille: f.size, duree, ajoute: Date.now(), fichier: f };
  await requete("readwrite", (m) => m.put(fiche));
  return { id, nom, taille: f.size, duree, ajoute: fiche.ajoute };
}
