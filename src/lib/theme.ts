"use client";

import { useCallback, useEffect, useState } from "react";
import { useSession } from "@/lib/supabase/useSession";
import { getSetting, setSetting } from "@/lib/supabase/settings";

export type ThemeMode = "light" | "dark" | "system";

export const THEME_STORAGE_KEY = "gohan-theme";
export const THEME_SETTING = "theme";

function isThemeMode(value: string | null): value is ThemeMode {
  return value === "light" || value === "dark" || value === "system";
}

function prefersDark(): boolean {
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

function applyTheme(mode: ThemeMode) {
  const root = document.documentElement;
  const isDark = mode === "dark" || (mode === "system" && prefersDark());
  root.classList.add("theme-transition");
  root.classList.toggle("dark", isDark);
  window.setTimeout(() => root.classList.remove("theme-transition"), 250);
}

function readStoredMode(): ThemeMode {
  if (typeof window === "undefined") return "system";
  return isThemeMode(localStorage.getItem(THEME_STORAGE_KEY))
    ? (localStorage.getItem(THEME_STORAGE_KEY) as ThemeMode)
    : "system";
}

// Hook interne : contient tout l'état/effets. N'utiliser qu'une seule fois,
// via ThemeProvider — les écrans consomment useTheme() (contexte) à la place.
export function useThemeState() {
  const { session } = useSession();
  const [mode, setModeState] = useState<ThemeMode>(readStoredMode);

  useEffect(() => {
    applyTheme(mode);
  }, [mode]);

  // Système : suit les changements de préférence OS tant que l'app reste ouverte.
  useEffect(() => {
    if (mode !== "system") return;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const listener = () => applyTheme("system");
    media.addEventListener("change", listener);
    return () => media.removeEventListener("change", listener);
  }, [mode]);

  // Synchronise avec la préférence enregistrée côté compte (multi-appareils).
  useEffect(() => {
    if (!session) return;
    getSetting(THEME_SETTING).then((value) => {
      if (isThemeMode(value)) {
        setModeState(value);
        localStorage.setItem(THEME_STORAGE_KEY, value);
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.user.id]);

  const setMode = useCallback(
    (next: ThemeMode) => {
      setModeState(next);
      localStorage.setItem(THEME_STORAGE_KEY, next);
      if (session) {
        setSetting(THEME_SETTING, next).catch(() => {});
      }
    },
    [session]
  );

  return { mode, setMode };
}
