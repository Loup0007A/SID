"use client";

import NextLink from "next/link";
import { useRouter } from "next/navigation";
import type { ComponentProps, FocusEvent, MouseEvent, TouchEvent } from "react";

/**
 * Lien interne sans préchargement automatique (Lot 104). next/link charge le
 * code et les données de chaque page dont le lien apparaît à l'écran : sur
 * le tableau de bord, une vingtaine de pages d'un coup. Ici, la page n'est
 * préchargée qu'au survol, au focus ou au premier contact du doigt, juste
 * avant le clic. `prefetch={false}` coupe aussi ce préchargement-là.
 */
type Props = ComponentProps<typeof NextLink>;

export default function Lien({ prefetch, onMouseEnter, onTouchStart, onFocus, ...props }: Props) {
  const router = useRouter();
  const precharger = () => {
    if (prefetch === false) return;
    const h = props.href;
    const url = typeof h === "string" ? h : h.pathname ? `${h.pathname}${h.search ?? ""}` : null;
    if (url && url.startsWith("/")) router.prefetch(url);
  };
  return (
    <NextLink
      {...props}
      prefetch={false}
      onMouseEnter={(e: MouseEvent<HTMLAnchorElement>) => {
        precharger();
        onMouseEnter?.(e);
      }}
      onTouchStart={(e: TouchEvent<HTMLAnchorElement>) => {
        precharger();
        onTouchStart?.(e);
      }}
      onFocus={(e: FocusEvent<HTMLAnchorElement>) => {
        precharger();
        onFocus?.(e);
      }}
    />
  );
}
