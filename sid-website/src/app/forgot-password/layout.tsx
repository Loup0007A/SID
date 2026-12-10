import type { Metadata } from "next";

// Titre de l'onglet (le modèle du site ajoute « · S.I.D. »).
export const metadata: Metadata = { title: "Mot de passe oublié" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
