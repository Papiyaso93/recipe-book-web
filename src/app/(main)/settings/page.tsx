"use client";

import { useEffect, useState } from "react";
import { getSetting, setSetting, deleteSetting, ANTHROPIC_API_KEY_SETTING } from "@/lib/supabase/settings";
import { AiImportIcon, CheckIcon, HideIcon, RevealIcon } from "@/components/icons";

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
    if (!trimmed) {
      setError("Entre une clé API");
      return;
    }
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
    } catch (err) {
      setError("Échec de la vérification — vérifie ta connexion");
      console.error(err);
    } finally {
      setIsValidating(false);
    }
  }

  async function handleClear() {
    try {
      await deleteSetting(ANTHROPIC_API_KEY_SETTING);
      setSavedKey(null);
      setIsEditing(false);
    } catch (err) {
      setError("Une erreur est survenue, réessaie.");
      console.error(err);
    }
  }

  if (loading) {
    return <p className="text-sm text-ink-muted">Chargement...</p>;
  }

  return (
    <div className="rounded-2xl border border-border bg-surface p-5">
      <h2 className="mb-1 flex items-center gap-2 text-[15px] font-bold text-ink">
        <AiImportIcon className="h-4 w-4 text-accent" />
        Import par IA
      </h2>
      <p className="mb-3 text-sm text-ink">Nécessaire pour importer une recette depuis une photo.</p>

      {savedKey && !isEditing ? (
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-3 rounded-lg bg-background px-3.5 py-3">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent/10 text-accent">
              <CheckIcon className="h-4 w-4" />
            </div>
            <div className="flex-1">
              <p className="text-sm font-semibold text-ink">Clé API Anthropic connectée</p>
              <p className="text-xs text-ink-muted">{maskedKeyPreview(savedKey)}</p>
            </div>
            <button
              onClick={() => {
                setIsEditing(true);
                setInput("");
                setError(null);
              }}
              className="text-sm font-semibold text-accent"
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
          <div className="flex items-center gap-2 rounded-lg border border-border px-3.5 py-2.5">
            <input
              type={isRevealed ? "text" : "password"}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="sk-ant-..."
              className="flex-1 text-sm text-ink outline-none placeholder:text-ink-muted"
            />
            <button
              type="button"
              onClick={() => setIsRevealed((v) => !v)}
              aria-label={isRevealed ? "Masquer la clé" : "Afficher la clé"}
              className="text-ink-muted"
            >
              {isRevealed ? <HideIcon className="h-4 w-4" /> : <RevealIcon className="h-4 w-4" />}
            </button>
          </div>

          {error && <p className="text-sm text-red-600">⚠️ {error}</p>}

          <div className="flex justify-end gap-2">
            {savedKey && (
              <button
                onClick={() => {
                  setIsEditing(false);
                  setError(null);
                }}
                disabled={isValidating}
                className="rounded-xl border border-border px-4 py-2 text-[13px] font-medium text-ink hover:bg-background"
              >
                Annuler
              </button>
            )}
            <button
              onClick={handleSave}
              disabled={isValidating}
              className="rounded-xl bg-accent px-4 py-2 text-[13px] font-semibold text-white disabled:bg-border/50 disabled:text-ink-muted"
            >
              {isValidating ? "Vérification..." : "Enregistrer"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function SettingsPage() {
  return (
    <main className="mx-auto max-w-4xl px-8 py-10">
      <h1 className="mb-6 text-2xl font-bold">Réglages</h1>
      <SettingsForm />
    </main>
  );
}
