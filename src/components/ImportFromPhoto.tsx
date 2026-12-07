"use client";

import { useState } from "react";
import {
  importRecipeFromPhotos,
  IMPORT_ERROR_MESSAGES,
  type ExtractedRecipeDraft,
} from "@/lib/recipeImport";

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
      setError(IMPORT_ERROR_MESSAGES[result.error]);
      return;
    }

    onImported(result.draft, files);
  }

  return (
    <div className="flex flex-col gap-2 rounded-xl border border-dashed border-neutral-300 p-4">
      <label className="flex flex-col gap-1">
        <span className="text-sm font-medium">Importer depuis une ou plusieurs photos</span>
        <span className="text-xs text-neutral-500">
          Page de livre, note manuscrite ou capture d&apos;écran — l&apos;IA pré-remplit le
          formulaire ci-dessous.
        </span>
        <input
          type="file"
          accept="image/*"
          multiple
          onChange={handleFiles}
          disabled={loading}
          className="mt-1 text-sm"
        />
      </label>

      {loading && <p className="text-sm text-neutral-500">Lecture de la photo...</p>}
      {error && <p className="text-sm text-red-600">{error}</p>}
    </div>
  );
}
