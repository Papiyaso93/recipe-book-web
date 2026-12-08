"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { AuthGate } from "@/components/AuthGate";
import { getSetting, setSetting, deleteSetting, ANTHROPIC_API_KEY_SETTING } from "@/lib/supabase/settings";
import { supabase } from "@/lib/supabase/client";
import { useSession } from "@/lib/supabase/useSession";
import { useProfile } from "@/lib/supabase/useProfile";

function AccountSection() {
  const router = useRouter();
  const { session } = useSession();
  const { profile, refresh } = useProfile(session);
  const [pseudo, setPseudo] = useState("");
  const [isEditingPseudo, setIsEditingPseudo] = useState(false);
  const [newEmail, setNewEmail] = useState("");
  const [isEditingEmail, setIsEditingEmail] = useState(false);
  const [emailSent, setEmailSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (profile) setPseudo(profile.pseudo);
  }, [profile]);

  async function handleSavePseudo() {
    if (!profile || !pseudo.trim()) return;
    const { error: updateError } = await supabase.from("profiles").update({ pseudo: pseudo.trim() }).eq("id", profile.id);
    if (updateError) {
      setError("Impossible de mettre à jour le pseudo.");
      return;
    }
    setError(null);
    setIsEditingPseudo(false);
    refresh();
  }

  async function handleChangeEmail() {
    if (!newEmail.trim()) return;
    const { error: updateError } = await supabase.auth.updateUser({ email: newEmail.trim() });
    if (updateError) {
      setError("Impossible de changer l'email.");
      return;
    }
    setError(null);
    setEmailSent(true);
  }

  async function handleSignOut() {
    await supabase.auth.signOut();
    router.replace("/login");
  }

  return (
    <div className="mb-6 rounded-xl border border-neutral-200 bg-white p-4">
      <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-neutral-500">Compte</p>

      <div className="mb-4">
        <p className="mb-1 text-sm font-semibold">Pseudo</p>
        {isEditingPseudo ? (
          <div className="flex items-center gap-2">
            <input
              value={pseudo}
              onChange={(e) => setPseudo(e.target.value)}
              className="flex-1 rounded-lg border border-neutral-300 px-3 py-2 text-sm outline-none"
            />
            <button onClick={handleSavePseudo} className="text-sm font-semibold text-green-700">
              OK
            </button>
          </div>
        ) : (
          <div className="flex items-center justify-between">
            <p className="text-sm text-neutral-700">{profile?.pseudo}</p>
            <button onClick={() => setIsEditingPseudo(true)} className="text-sm font-semibold text-green-700">
              Modifier
            </button>
          </div>
        )}
      </div>

      <div className="mb-4">
        <p className="mb-1 text-sm font-semibold">Email</p>
        {isEditingEmail ? (
          emailSent ? (
            <p className="text-sm text-neutral-500">
              Lien de confirmation envoyé à {newEmail}. Clique-le pour finaliser le changement.
            </p>
          ) : (
            <div className="flex items-center gap-2">
              <input
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="nouvel.email@exemple.com"
                className="flex-1 rounded-lg border border-neutral-300 px-3 py-2 text-sm outline-none"
              />
              <button onClick={handleChangeEmail} className="text-sm font-semibold text-green-700">
                Envoyer
              </button>
            </div>
          )
        ) : (
          <div className="flex items-center justify-between">
            <p className="text-sm text-neutral-700">{session?.user.email}</p>
            <button onClick={() => setIsEditingEmail(true)} className="text-sm font-semibold text-green-700">
              Modifier
            </button>
          </div>
        )}
      </div>

      {error && <p className="mb-3 text-sm text-red-600">⚠️ {error}</p>}

      <button onClick={handleSignOut} className="text-sm text-red-600">
        Se déconnecter
      </button>
    </div>
  );
}

function maskedKeyPreview(key: string): string {
  if (key.length <= 10) return "••••••••";
  return `${key.slice(0, 7)}••••••••${key.slice(-4)}`;
}

function SettingsForm() {
  const [savedKey, setSavedKey] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [input, setInput] = useState("");
  const [isRevealed, setIsRevealed] = useState(false);
  const [isValidating, setIsValidating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getSetting(ANTHROPIC_API_KEY_SETTING).then((value) => {
      setSavedKey(value);
      setLoading(false);
    });
  }, []);

  async function handleSave() {
    const trimmed = input.trim();
    if (!trimmed) return;
    setError(null);
    setIsValidating(true);

    try {
      const res = await fetch("/api/validate-anthropic-key", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ apiKey: trimmed }),
      });
      const data = await res.json();
      if (!data.valid) {
        setError(data.error ?? "Clé invalide");
        return;
      }
      await setSetting(ANTHROPIC_API_KEY_SETTING, trimmed);
      setSavedKey(trimmed);
      setIsEditing(false);
      setInput("");
    } catch {
      setError("Échec de la vérification — vérifie ta connexion");
    } finally {
      setIsValidating(false);
    }
  }

  async function handleClear() {
    await deleteSetting(ANTHROPIC_API_KEY_SETTING);
    setSavedKey(null);
    setIsEditing(false);
  }

  if (loading) {
    return <p className="text-sm text-neutral-500">Chargement...</p>;
  }

  return (
    <div className="rounded-xl border border-neutral-200 bg-white p-4">
      <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-neutral-500">Import par IA</p>
      <p className="mb-3 text-sm text-neutral-500">Nécessaire pour importer une recette depuis une photo.</p>

      {savedKey && !isEditing ? (
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-3 rounded-lg bg-neutral-50 px-3.5 py-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-green-700/15 text-green-700">
              ✓
            </div>
            <div className="flex-1">
              <p className="text-sm font-semibold">Clé API Anthropic connectée</p>
              <p className="text-xs text-neutral-500">{maskedKeyPreview(savedKey)}</p>
            </div>
            <button
              onClick={() => {
                setIsEditing(true);
                setInput(savedKey);
                setError(null);
              }}
              className="text-sm font-semibold text-green-700"
            >
              Modifier
            </button>
          </div>
          <button onClick={handleClear} className="self-center text-sm text-red-600">
            Déconnecter
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-2 rounded-lg border border-neutral-300 px-3.5 py-2.5">
            <input
              type={isRevealed ? "text" : "password"}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="sk-ant-..."
              className="flex-1 text-sm outline-none"
            />
            <button
              type="button"
              onClick={() => setIsRevealed((v) => !v)}
              className="text-xs text-neutral-500"
            >
              {isRevealed ? "Masquer" : "Afficher"}
            </button>
          </div>

          {error && <p className="text-sm text-red-600">⚠️ {error}</p>}

          <button
            onClick={handleSave}
            disabled={!input.trim() || isValidating}
            className="rounded-xl bg-green-700 py-3 text-sm font-semibold text-white disabled:bg-neutral-300"
          >
            {isValidating ? "Vérification..." : "Enregistrer"}
          </button>

          {savedKey && (
            <button
              onClick={() => {
                setIsEditing(false);
                setError(null);
              }}
              disabled={isValidating}
              className="self-center text-sm text-neutral-500"
            >
              Annuler
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export default function SettingsPage() {
  return (
    <AuthGate>
      <main className="mx-auto max-w-xl px-6 py-10">
        <Link href="/" className="text-sm text-neutral-500 underline">
          ← Mes recettes
        </Link>
        <h1 className="mb-4 mt-2 text-2xl font-bold">Réglages</h1>
        <AccountSection />
        <SettingsForm />
      </main>
    </AuthGate>
  );
}
