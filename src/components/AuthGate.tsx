"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { useSession } from "@/lib/supabase/useSession";
import { useProfile } from "@/lib/supabase/useProfile";
import { supabase } from "@/lib/supabase/client";
import { AppShell } from "@/components/AppShell";

type PseudoStatus = "idle" | "checking" | "available" | "taken";

function escapeLike(value: string): string {
  return value.replace(/[%_\\]/g, (m) => `\\${m}`);
}

function OnboardingForm({ onDone }: { onDone: () => void }) {
  const [pseudo, setPseudo] = useState("");
  const [status, setStatus] = useState<PseudoStatus>("idle");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const trimmed = pseudo.trim();
    if (!trimmed) {
      setStatus("idle");
      return;
    }
    setStatus("checking");
    const timeout = setTimeout(async () => {
      const { data } = await supabase
        .from("profiles")
        .select("id")
        .ilike("pseudo", escapeLike(trimmed))
        .maybeSingle();
      setStatus(data ? "taken" : "available");
    }, 400);
    return () => clearTimeout(timeout);
  }, [pseudo]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = pseudo.trim();
    if (!trimmed) {
      setError("Entre un pseudo.");
      return;
    }
    if (status === "checking") {
      setError("Vérification en cours, réessaie dans un instant.");
      return;
    }
    if (status === "taken") {
      setError("Ce pseudo est déjà pris.");
      return;
    }
    setSaving(true);
    setError(null);
    const { data: userData } = await supabase.auth.getUser();
    const userId = userData.user?.id;
    if (!userId) {
      setError("Session invalide, recharge la page.");
      setSaving(false);
      return;
    }
    const { error: insertError } = await supabase.from("profiles").insert({ id: userId, pseudo: trimmed });
    if (insertError) {
      if (insertError.code === "23505") {
        setError("Ce pseudo est déjà pris.");
        setStatus("taken");
      } else {
        setError("Impossible d'enregistrer le pseudo.");
      }
      setSaving(false);
      return;
    }
    onDone();
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-6">
      <div className="w-full max-w-sm rounded-2xl border border-border bg-surface p-7 shadow-[0_4px_16px_rgba(44,44,42,0.06)]">
        <div className="mb-6 flex flex-col items-center text-center">
          <Image src="/logo.svg" alt="" width={44} height={44} className="mb-3 rounded-[10px]" />
          <h1 className="text-xl font-bold text-ink">Bienvenue sur Gohan</h1>
          <p className="mt-1 text-[13px] text-ink-muted">
            Choisis un pseudo : il permettra à tes amis de te retrouver sur l&apos;app pour
            partager des recettes.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          <div className="flex flex-col gap-1">
            <label
              htmlFor="pseudo"
              className="text-[11px] font-medium uppercase tracking-wide text-ink-muted"
            >
              Pseudo
            </label>
            <input
              id="pseudo"
              autoFocus
              value={pseudo}
              onChange={(e) => {
                setPseudo(e.target.value);
                setError(null);
              }}
              placeholder="Ton pseudo"
              className="rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm text-ink outline-none focus:border-accent"
            />
            {status === "checking" && <p className="text-xs text-ink-muted">Vérification...</p>}
            {status === "available" && <p className="text-xs text-accent">Pseudo disponible</p>}
            {status === "taken" && <p className="text-xs text-red-600">Ce pseudo est déjà pris.</p>}
            {error && <p className="text-xs text-red-600">{error}</p>}
          </div>
          <button
            type="submit"
            disabled={!pseudo.trim() || saving || status === "checking" || status === "taken"}
            className="rounded-xl bg-accent px-3.5 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
          >
            {saving ? "Enregistrement..." : "Continuer"}
          </button>
        </form>
      </div>
    </main>
  );
}

export function AuthGate({
  children,
  shell = true,
}: {
  children: React.ReactNode;
  shell?: boolean;
}) {
  const { session, loading: sessionLoading } = useSession();
  const { profile, loading: profileLoading, refresh } = useProfile(session);
  const router = useRouter();

  useEffect(() => {
    if (!sessionLoading && !session) {
      router.replace("/login");
    }
  }, [sessionLoading, session, router]);

  if (sessionLoading || !session || profileLoading) {
    return (
      <main className="flex min-h-screen items-center justify-center">
        <p className="text-sm text-neutral-500">Chargement...</p>
      </main>
    );
  }

  if (!profile) {
    return <OnboardingForm onDone={refresh} />;
  }

  return shell ? <AppShell>{children}</AppShell> : <>{children}</>;
}
