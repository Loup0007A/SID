"use client";

import { LoginIntro } from "@/components/LoginIntro";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "@/components/Lien";
import { createClient } from "@/lib/supabase/client";
import { inputClass, buttonSecondary } from "@/lib/ui";
import { ResendConfirmation } from "@/components/ResendConfirmation";

export default function LoginPage() {
  const router = useRouter();
  const supabase = createClient();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [needsConfirmation, setNeedsConfirmation] = useState(false);
  const [loading, setLoading] = useState(false);
  const [intro, setIntro] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setNeedsConfirmation(false);

    const { error } = await supabase.auth.signInWithPassword({ email, password });

    setLoading(false);
    if (error) {
      const msg = error.message.toLowerCase();
      if (msg.includes("email not confirmed")) {
        setError("Ton email n'est pas encore confirmé. Renvoie l'email ou saisis le code reçu ci-dessous.");
        setNeedsConfirmation(true);
      } else if (msg.includes("invalid login credentials")) {
        setError("Email ou mot de passe incorrect.");
      } else {
        // on affiche le message brut de Supabase pour pouvoir diagnostiquer
        // facilement les cas moins courants, plutôt qu'un message générique
        setError(error.message);
      }
      return;
    }
    // Petite animation, puis le tableau de bord (préchargé pendant ce temps).
    router.prefetch("/dashboard");
    setIntro(true);
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      {intro && (
        <LoginIntro
          onDone={() => {
            router.push("/dashboard");
            router.refresh();
          }}
        />
      )}
      <form onSubmit={handleSubmit} className="glass-card w-full max-w-sm space-y-4 p-8">
        <div className="flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.webp" width={48} height={48} decoding="async" alt="Logo S.I.D." className="h-12 w-12 rounded-full" />
          <h1 className="font-display text-2xl uppercase tracking-wide">Accès au dossier</h1>
        </div>

        <div className="space-y-1">
          <label htmlFor="connexion-email" className="font-mono text-xs uppercase tracking-wide">Identifiant (email)</label>
          <input
            id="connexion-email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={inputClass}
          />
        </div>

        <div className="space-y-1">
          <div className="flex items-center justify-between">
            <label htmlFor="connexion-mot-de-passe" className="font-mono text-xs uppercase tracking-wide">Mot de passe</label>
            <Link href="/forgot-password" className="inline-block py-1 font-mono text-[10px] uppercase text-blue underline">
              Mot de passe oublié ?
            </Link>
          </div>
          <div className="relative">
            <input
              id="connexion-mot-de-passe"
              type={showPassword ? "text" : "password"}
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={`${inputClass} pr-16`}
            />
            <button
              type="button"
              onClick={() => setShowPassword((s) => !s)}
              className="champ-bouton absolute inset-y-0 right-2 font-mono text-[10px] uppercase"
              aria-label={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"}
            >
              {showPassword ? "Masquer" : "Voir"}
            </button>
          </div>
        </div>

        {error && <p className="font-mono text-xs text-red">{error}</p>}

        {needsConfirmation && (
          <ResendConfirmation
            email={email}
            onVerified={() => {
              router.prefetch("/dashboard");
              setIntro(true);
            }}
          />
        )}

        <button type="submit" disabled={loading} className={`w-full ${buttonSecondary}`}>
          {loading ? "Vérification…" : "Entrer"}
        </button>

        <p className="text-center font-body text-sm text-paper/70">
          Pas encore de dossier ?{" "}
          <Link href="/register" className="text-blue underline">
            Déposer une candidature
          </Link>
        </p>
      </form>
    </main>
  );
}
