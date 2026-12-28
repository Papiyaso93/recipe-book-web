"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase/client";
import type { Material } from "@/lib/supabase/types";
import { ModalBackdrop } from "@/components/ModalBackdrop";
import { Button } from "@/components/Button";
import { TextField } from "@/components/TextField";

export function MaterialDialog({
  editing,
  prefillName,
  onClose,
  onSaved,
}: {
  editing: Material | null;
  prefillName?: string;
  onClose: () => void;
  onSaved: (message: string, material: Material) => void;
}) {
  const [name, setName] = useState(editing?.name ?? prefillName ?? "");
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
      <p className="text-h2">{editing ? "Modifier le matériel" : "Ajouter un matériel"}</p>

      <div className="mt-4 flex flex-col gap-3">
        <TextField
          label="Nom"
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            setError(null);
          }}
          error={error ?? undefined}
          autoFocus
        />
      </div>

      <div className="mt-5 flex flex-col-reverse gap-2 md:flex-row md:justify-end">
        <Button variant="secondary" className="w-full md:w-auto" onClick={onClose}>
          Annuler
        </Button>
        <Button variant="primary" className="w-full md:w-auto" onClick={handleSave} disabled={saving}>
          {saving ? "..." : "Enregistrer"}
        </Button>
      </div>
    </ModalBackdrop>
  );
}
