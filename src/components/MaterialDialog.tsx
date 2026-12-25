"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase/client";
import type { Material } from "@/lib/supabase/types";
import { ModalBackdrop } from "@/components/ModalBackdrop";

export function MaterialDialog({
  editing,
  onClose,
  onSaved,
}: {
  editing: Material | null;
  onClose: () => void;
  onSaved: (message: string, material: Material) => void;
}) {
  const [name, setName] = useState(editing?.name ?? "");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSave() {
    const trimmed = name.trim();
    if (!trimmed) {
      setError("Entre un nom.");
      return;
    }

    setSaving(true);
    setError(null);

    const { data, error: saveError } = editing
      ? await supabase.from("materials").update({ name: trimmed }).eq("id", editing.id).select().single()
      : await supabase.from("materials").insert({ name: trimmed }).select().single();

    setSaving(false);

    if (saveError) {
      if (saveError.code === "23505") {
        setError("Un matériel porte déjà ce nom.");
      } else {
        setError("Impossible d'enregistrer le matériel.");
      }
      return;
    }

    onSaved(editing ? "Matériel modifié" : "Matériel ajouté", data);
    onClose();
  }

  return (
    <ModalBackdrop onClose={onClose} maxWidth="max-w-md">
      <p className="text-[16px] font-semibold text-ink">{editing ? "Modifier le matériel" : "Ajouter un matériel"}</p>

      <div className="mt-4 flex flex-col gap-3">
        <label className="flex flex-col gap-1">
          <span className="text-xs font-semibold text-ink">
            Nom <span className="text-red-500">*</span>
          </span>
          <input
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setError(null);
            }}
            className="rounded-lg border border-border px-3 py-2 text-sm text-ink outline-none"
            autoFocus
          />
          {error && <p className="text-xs text-red-600">{error}</p>}
        </label>
      </div>

      <div className="mt-5 flex justify-end gap-2">
        <button
          type="button"
          onClick={onClose}
          className="rounded-xl border border-border px-4 py-2 text-[13px] font-medium text-ink hover:bg-background"
        >
          Annuler
        </button>
        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="rounded-xl bg-accent px-4 py-2 text-[13px] font-semibold text-white disabled:bg-border/50 disabled:text-ink-muted"
        >
          {saving ? "..." : "Enregistrer"}
        </button>
      </div>
    </ModalBackdrop>
  );
}
