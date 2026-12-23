"use client";

import { useState } from "react";
import Image from "next/image";
import { supabase } from "@/lib/supabase/client";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function errorMessageFor(error: { name?: string; status?: number; message: string }): string {
  if (error.name === "AuthRetryableFetchError") {
    return "Impossible de contacter le serveur. Vérifie ta connexion et réessaie.";
  }
  if (error.status === 429 || /rate limit/i.test(error.message)) {
    return "Trop de tentatives. Réessaie dans quelques minutes.";
  }
  if (/email/i.test(error.message) && /invalid|unable to validate/i.test(error.message)) {
    return "Adresse email invalide. Vérifie l'orthographe.";
  }
  return "Le lien n'a pas pu être envoyé. Réessaie.";
}

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "sent">("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!EMAIL_PATTERN.test(email)) {
      setErrorMessage("Adresse email invalide. Vérifie l'orthographe.");
      return;
    }
    setStatus("sending");
    setErrorMessage(null);
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: {
        emailRedirectTo:
          typeof window !== "undefined" ? window.location.origin : undefined,
      },
    });
    if (error) {
      console.error(error);
      setErrorMessage(errorMessageFor(error));
      setStatus("idle");
    } else {
      setStatus("sent");
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-6">
      <div className="w-full max-w-sm rounded-2xl border border-border bg-surface p-7 shadow-[0_4px_16px_rgba(44,44,42,0.06)]">
        <div className="mb-6 flex flex-col items-center text-center">
          <Image src="/logo.svg" alt="" width={44} height={44} className="mb-3 rounded-[10px]" />
          <h1 className="text-xl font-bold text-ink">Connexion à Gohan</h1>
        </div>

        {status === "sent" ? (
          <div className="flex flex-col gap-2 text-center">
            <p className="text-sm text-ink-muted">
              Lien envoyé à <b className="text-ink">{email}</b>. Ouvre-le depuis ta boîte mail
              pour continuer.
            </p>
            <button
              type="button"
              onClick={() => setStatus("idle")}
              className="text-xs text-ink-muted underline"
            >
              Ce n&apos;est pas le bon email ?
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col gap-3">
            <div className="flex flex-col gap-1">
              <label
                htmlFor="email"
                className="text-[11px] font-medium uppercase tracking-wide text-ink-muted"
              >
                Email
              </label>
              <input
                id="email"
                type="email"
                required
                placeholder="john.doe@gmail.com"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setErrorMessage(null);
                }}
                className="rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm text-ink outline-none focus:border-accent"
              />
              {errorMessage && <p className="text-xs text-red-600">{errorMessage}</p>}
            </div>
            <button
              type="submit"
              disabled={status === "sending"}
              className="rounded-xl bg-accent px-3.5 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
            >
              {status === "sending" ? "Envoi..." : "Recevoir un lien"}
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
