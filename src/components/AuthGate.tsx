"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "@/lib/supabase/useSession";
import { useProfile } from "@/lib/supabase/useProfile";
import { supabase } from "@/lib/supabase/client";
import { AppShell } from "@/components/AppShell";

function OnboardingForm({ onDone }: { onDone: () => void }) {
  const [pseudo, setPseudo] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = pseudo.trim();
    if (!trimmed) return;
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
      setError("Impossible d'enregistrer le pseudo.");
      setSaving(false);
      return;
    }
    onDone();
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-6">
      <form onSubmit={handleSubmit} className="w-full max-w-sm rounded-xl border border-neutral-200 bg-white p-6">
        <h1 className="mb-1 text-xl font-bold">Bienvenue sur Gohan</h1>
        <p className="mb-4 text-sm text-neutral-500">Choisis un pseudo pour continuer.</p>
        <input
          autoFocus
          value={pseudo}
          onChange={(e) => setPseudo(e.target.value)}
          placeholder="Ton pseudo"
          className="mb-3 w-full rounded-lg border border-neutral-300 px-3.5 py-2.5 text-sm outline-none"
        />
        {error && <p className="mb-3 text-sm text-red-600">⚠️ {error}</p>}
        <button
          type="submit"
          disabled={!pseudo.trim() || saving}
          className="w-full rounded-xl bg-green-700 py-3 text-sm font-semibold text-white disabled:bg-neutral-300"
        >
          {saving ? "Enregistrement..." : "Continuer"}
        </button>
      </form>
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
