"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { getSetting, setSetting, deleteSetting, ANTHROPIC_API_KEY_SETTING } from "@/lib/supabase/settings";
import { authHeaders } from "@/lib/supabase/client";
import { useTheme } from "@/components/ThemeProvider";
import type { ThemeMode } from "@/lib/theme";
import {
  AiImportIcon,
  BackIcon,
  CheckIcon,
  DarkThemeIcon,
  HideIcon,
  LightThemeIcon,
  RevealIcon,
  SystemThemeIcon,
  WarningIcon,
} from "@/components/icons";
import { Button } from "@/components/Button";

const THEME_OPTIONS: { value: ThemeMode; label: string; icon: typeof LightThemeIcon }[] = [
  { value: "system", label: "Système", icon: SystemThemeIcon },
  { value: "light", label: "Clair", icon: LightThemeIcon },
  { value: "dark", label: "Sombre", icon: DarkThemeIcon },
];

function AppearanceCard() {
  const { mode, setMode } = useTheme();

  return (
    <div className="mb-4 rounded-2xl border border-border bg-surface p-5">
      <h2 className="mb-3 flex items-center gap-2 text-h2">
        <DarkThemeIcon className="h-4 w-4 text-accent" />
        Apparence
      </h2>
      <div className="flex rounded-xl border border-border bg-background p-1">
        {THEME_OPTIONS.map(({ value, label, icon: Icon }) => (
          <button
            key={value}
            type="button"
            onClick={() => setMode(value)}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg py-1.5 text-[13px] font-medium transition-colors ${
              mode === value ? "bg-accent text-white" : "text-ink-muted hover:text-ink"
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            {label}
          </button>
        ))}
      </div>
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
    if (!trimmed) {
      setError("Entre une clé API");
      return;
    }
    setError(null);
    setIsValidating(true);

    try {
      const res = await fetch("/api/validate-anthropic-key", {
        method: "POST",
        headers: { "content-type": "application/json", ...(await authHeaders()) },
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
    return <p className="text-caption">Chargement...</p>;
  }

  return (
    <div className="rounded-2xl border border-border bg-surface p-5">
      <h2 className="mb-1 flex items-center gap-2 text-h2">
        <AiImportIcon className="h-4 w-4 text-accent" />
        Import par IA
      </h2>
      <p className="mb-3 text-sm text-ink">
        Nécessaire pour importer une recette depuis une photo ou un lien.
      </p>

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
            <Button
              variant="ghost"
              onClick={() => {
                setIsEditing(true);
                setInput("");
                setError(null);
              }}
            >
              Modifier
            </Button>
          </div>
          <button onClick={handleClear} className="self-center text-sm text-danger">
            Déconnecter
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-2 rounded-xl border border-border bg-surface px-3.5 py-2.5 focus-within:border-accent">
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

          {error && (
            <p className="flex items-center gap-1.5 text-sm text-danger">
              <WarningIcon className="h-3.5 w-3.5 shrink-0" />
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2">
            {savedKey && (
              <Button
                variant="secondary"
                onClick={() => {
                  setIsEditing(false);
                  setError(null);
                }}
                disabled={isValidating}
              >
                Annuler
              </Button>
            )}
            <Button variant="primary" onClick={handleSave} disabled={isValidating}>
              {isValidating ? "Vérification..." : "Enregistrer"}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function SettingsPage() {
  return (
    <main className="mx-auto max-w-4xl px-4 py-10 md:px-8">
      <Link
        href="/library"
        className="mb-4 inline-flex items-center gap-1 text-[13px] font-semibold text-accent md:hidden"
      >
        <BackIcon className="h-4 w-4" />
        Retour
      </Link>
      <h1 className="mb-6 text-display">Réglages</h1>
      <AppearanceCard />
      <SettingsForm />
    </main>
  );
}
