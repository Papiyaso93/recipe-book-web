"use client";

import { useState } from "react";
import {
  importRecipeFromPhotos,
  IMPORT_ERROR_MESSAGES,
  type ExtractedRecipeDraft,
} from "@/lib/recipeImport";
import { AiImportIcon, PhotoCreationIcon } from "@/components/icons";

export function ImportFromPhoto({
  knownIngredientNames,
  onImported,
}: {
  knownIngredientNames: string[];
  onImported: (draft: ExtractedRecipeDraft, files: File[]) => void;
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleFiles(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;

    setLoading(true);
    setError(null);

    const result = await importRecipeFromPhotos(files, knownIngredientNames);

    setLoading(false);
    e.target.value = "";

    if ("error" in result) {
      setError(
        IMPORT_ERROR_MESSAGES[result.error] + ("detail" in result && result.detail ? ` (${result.detail})` : "")
      );
      return;
    }

    onImported(result.draft, files);
  }

  return (
    <div className="flex flex-col items-center gap-5 rounded-2xl border border-border bg-surface px-8 pb-8 pt-10 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-accent/10">
        <AiImportIcon className="h-5 w-5 text-accent" />
      </span>
      <div>
        <p className="text-h2">Importer depuis une photo</p>
        <p className="mt-1 text-[13px] text-ink-muted">
          Page de livre, note manuscrite ou capture d&apos;écran. L&apos;IA pré-remplit le
          formulaire pour toi.
        </p>
      </div>

      <label
        htmlFor="recipe-import-photo-input"
        className={`flex items-center gap-2 rounded-xl bg-accent px-5 py-2.5 text-[13px] font-semibold text-white transition-opacity ${
          loading ? "cursor-default opacity-60" : "cursor-pointer hover:opacity-90"
        }`}
      >
        <PhotoCreationIcon className="h-4 w-4" />
        {loading ? "Lecture de la photo..." : "Choisir une ou plusieurs photos"}
      </label>
      <input
        id="recipe-import-photo-input"
        type="file"
        accept="image/*"
        multiple
        onChange={handleFiles}
        disabled={loading}
        className="hidden"
      />

      {error && <p className="text-sm text-danger">{error}</p>}
    </div>
  );
}
