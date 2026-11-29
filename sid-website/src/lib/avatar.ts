import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Photos de profil légères (Lot 104). Une photo de téléphone pèse souvent
 * 2 à 5 Mo alors qu'elle s'affiche en 32 à 160 px : chaque membre en ligne
 * la faisait télécharger à tous les autres. Elle est désormais recadrée au
 * carré, réduite à 320 px et enregistrée en WebP (15 à 30 Ko).
 */
const COTE = 320;
const CLE_REPRISE = "sid-avatar-allege";

async function bitmap(source: Blob): Promise<ImageBitmap | HTMLImageElement> {
  if (typeof createImageBitmap === "function") {
    try {
      return await createImageBitmap(source);
    } catch {
      /* format non pris en charge par createImageBitmap : on passe par <img> */
    }
  }
  const url = URL.createObjectURL(source);
  try {
    return await new Promise<HTMLImageElement>((ok, ko) => {
      const img = new Image();
      img.onload = () => ok(img);
      img.onerror = ko;
      img.src = url;
    });
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Un GIF animé léger garde son animation ; au-delà, il devient une image fixe. */
const GIF_MAX = 300 * 1024;
export const garderTel = (b: Blob) => (b.type === "image/gif" && b.size <= GIF_MAX) || b.type === "image/svg+xml";

async function redessiner(source: Blob, cadrer: boolean, max: number): Promise<Blob> {
  const img = await bitmap(source);
  const w = "naturalWidth" in img ? img.naturalWidth : img.width;
  const h = "naturalHeight" in img ? img.naturalHeight : img.height;
  const c = Math.min(w, h);
  const sw = cadrer ? c : w;
  const sh = cadrer ? c : h;
  const k = Math.min(1, max / Math.max(sw, sh));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(sw * k));
  canvas.height = Math.max(1, Math.round(sh * k));
  const g = canvas.getContext("2d");
  if (!g) return source;
  g.imageSmoothingQuality = "high";
  g.drawImage(img, cadrer ? (w - c) / 2 : 0, cadrer ? (h - c) / 2 : 0, sw, sh, 0, 0, canvas.width, canvas.height);
  if ("close" in img) img.close();
  const encoder = (type: string) => new Promise<Blob | null>((ok) => canvas.toBlob(ok, type, 0.82));
  const webp = await encoder("image/webp");
  const sortie = webp && webp.type === "image/webp" ? webp : await encoder(cadrer ? "image/jpeg" : "image/png");
  // On ne rend jamais un fichier plus lourd que l'original.
  return sortie && sortie.size < source.size ? sortie : source;
}

/** Recadre au centre, réduit à 320 px et encode en WebP (JPEG à défaut). */
export function compresserAvatar(source: Blob): Promise<Blob> {
  return garderTel(source) ? Promise.resolve(source) : redessiner(source, true, COTE);
}

/** Image d'objet ou de boîte du comptoir : 640 px au plus, proportions et transparence gardées. */
export function reduireImage(source: Blob, max = 640): Promise<Blob> {
  return garderTel(source) ? Promise.resolve(source) : redessiner(source, false, max);
}

/** Extension de fichier d'après le type de l'image. */
export function extension(b: Blob, nom = "") {
  const t: Record<string, string> = { "image/webp": "webp", "image/jpeg": "jpg", "image/png": "png", "image/gif": "gif", "image/svg+xml": "svg" };
  return t[b.type] ?? (nom.split(".").pop() || "img");
}

/**
 * Compresse puis envoie la photo dans avatars/<id>/avatar.webp et renvoie son
 * adresse publique (avec un numéro de version pour passer les caches).
 */
export async function envoyerAvatar(supabase: SupabaseClient, userId: string, source: Blob) {
  const blob = await compresserAvatar(source);
  const ext = extension(blob, source instanceof File ? source.name : "");
  const path = `${userId}/avatar.${ext}`;
  const { error } = await supabase.storage.from("avatars").upload(path, blob, { upsert: true, contentType: blob.type, cacheControl: "31536000" });
  if (error) return { error, url: null };
  const { data } = supabase.storage.from("avatars").getPublicUrl(path);
  return { error: null, url: `${data.publicUrl}?v=${Date.now()}` };
}

/**
 * Allège une ancienne photo (envoyée avant le Lot 104) : appelée pour le
 * membre connecté, au plus une fois par jour et par appareil tant que ça
 * n'a pas abouti.
 */
export async function alleger(supabase: SupabaseClient, userId: string, avatarUrl: string | null | undefined) {
  // Les photos envoyées depuis le Lot 104 portent « ?v= » : déjà allégées.
  if (!avatarUrl || avatarUrl.includes("?v=") || !avatarUrl.includes("/storage/v1/object/public/avatars/")) return;
  try {
    const jour = new Date().toISOString().slice(0, 10);
    if (localStorage.getItem(CLE_REPRISE) === jour) return;
    localStorage.setItem(CLE_REPRISE, jour);
  } catch {
    return;
  }
  try {
    const r = await fetch(avatarUrl, { mode: "cors" });
    if (!r.ok) return;
    const { url } = await envoyerAvatar(supabase, userId, await r.blob());
    if (!url) return;
    const { error } = await supabase.from("profiles").update({ avatar_url: url }).eq("id", userId);
    // L'ancien fichier (avatar.png, avatar.jpeg…) ne sert plus.
    const ancien = decodeURIComponent(avatarUrl.split("?")[0]).split("/storage/v1/object/public/avatars/")[1];
    const nouveau = decodeURIComponent(url.split("?")[0]).split("/storage/v1/object/public/avatars/")[1];
    if (!error && ancien && ancien !== nouveau && ancien.startsWith(`${userId}/`)) await supabase.storage.from("avatars").remove([ancien]);
  } catch {
    /* on réessaiera un autre jour */
  }
}
