"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase/client";
import { useSession } from "@/lib/supabase/useSession";
import { Button } from "@/components/Button";
import { TextField } from "@/components/TextField";
import { Toast } from "@/components/Toast";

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
  const router = useRouter();
  const { session } = useSession();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [usePassword, setUsePassword] = useState(false);
  const [status, setStatus] = useState<"idle" | "sending" | "sent">("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [isLeaving, setIsLeaving] = useState(false);

  useEffect(() => {
    if (sessionStorage.getItem("accountDeleted")) {
      sessionStorage.removeItem("accountDeleted");
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setToastMessage("Compte supprimé");
    }
    if (sessionStorage.getItem("signedOut")) {
      sessionStorage.removeItem("signedOut");
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setToastMessage("Déconnecté");
    }
  }, []);

  useEffect(() => {
    if (session) {
      setIsLeaving(true);
      const timeout = setTimeout(() => router.replace("/"), 200);
      return () => clearTimeout(timeout);
    }
  }, [session, router]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!EMAIL_PATTERN.test(email)) {
      setErrorMessage("Adresse email invalide. Vérifie l'orthographe.");
      return;
    }

    if (usePassword) {
      setStatus("sending");
      setErrorMessage(null);
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        console.error(error);
        setErrorMessage(
          /invalid login credentials/i.test(error.message)
            ? "Email ou mot de passe incorrect."
            : errorMessageFor(error)
        );
        setStatus("idle");
      }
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
    <main
      className={`flex min-h-screen items-center justify-center bg-background px-6 ${
        isLeaving ? "animate-fade-out" : "animate-fade-in"
      }`}
    >
      <div className="w-full max-w-sm rounded-2xl border border-border bg-surface p-7 shadow-[0_4px_16px_rgba(44,44,42,0.06)]">
        <div className="mb-6 flex flex-col items-center text-center">
          <Image src="/logo.svg" alt="" width={44} height={44} className="mb-3 rounded-[10px]" />
          <h1 className="text-h1">Connexion à Gohan</h1>
        </div>

        {status === "sent" ? (
          <div className="flex flex-col items-center gap-2 text-center">
            <Image
              src="/illustrations/message-sent.svg"
              alt=""
              width={160}
              height={120}
              className="mb-1 h-auto w-20"
            />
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
            <TextField
              id="email"
              type="email"
              label="Email"
              required
              placeholder="john.doe@gmail.com"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setErrorMessage(null);
              }}
              error={usePassword ? undefined : errorMessage ?? undefined}
            />
            {usePassword && (
              <TextField
                id="password"
                type="password"
                label="Mot de passe"
                required
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setErrorMessage(null);
                }}
                error={errorMessage ?? undefined}
              />
            )}
            <Button type="submit" variant="primary" disabled={status === "sending"} className="w-full">
              {status === "sending"
                ? usePassword
                  ? "Connexion..."
                  : "Envoi..."
                : usePassword
                  ? "Se connecter"
                  : "Recevoir un lien"}
            </Button>
            <button
              type="button"
              onClick={() => {
                setUsePassword((v) => !v);
                setErrorMessage(null);
              }}
              className="text-xs text-ink-muted underline"
            >
              {usePassword ? "Recevoir un lien par email" : "Se connecter avec un mot de passe"}
            </button>
            {usePassword && (
              <p className="text-center text-xs text-ink-muted">
                Première connexion ? Utilise le lien par email, puis définis un mot de passe
                depuis ton profil.
              </p>
            )}
          </form>
        )}
      </div>

      <Toast message={toastMessage} onHide={() => setToastMessage(null)} />
    </main>
  );
}
