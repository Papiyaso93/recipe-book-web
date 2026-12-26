"use client";

import { useState } from "react";
import {
  importRecipeFromUrl,
  importRecipeFromText,
  IMPORT_ERROR_MESSAGES,
  type ExtractedRecipeDraft,
} from "@/lib/recipeImport";
import { AiImportIcon, PasteTextIcon, UrlCreationIcon } from "@/components/icons";
import { Button } from "@/components/Button";

export function ImportFromUrl({
  knownIngredientNames,
  onImported,
}: {
  knownIngredientNames: string[];
  onImported: (draft: ExtractedRecipeDraft, imageUrl: string | null, sourceUrl: string) => void;
}) {
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showPasteFallback, setShowPasteFallback] = useState(false);
  const [pastedText, setPastedText] = useState("");
  const [pasteLoading, setPasteLoading] = useState(false);
  const [pasteError, setPasteError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = url.trim();
    if (!trimmed) {
      setError(IMPORT_ERROR_MESSAGES.no_url);
      return;
    }

    setLoading(true);
    setError(null);

    const result = await importRecipeFromUrl(trimmed, knownIngredientNames);

    setLoading(false);

    if ("error" in result) {
      setError(IMPORT_ERROR_MESSAGES[result.error]);
      return;
    }

    onImported(result.draft, result.imageUrl, trimmed);
  }

  async function handlePasteSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = pastedText.trim();
    if (!trimmed) {
      setPasteError("Colle le texte de la publication.");
      return;
    }

    setPasteLoading(true);
    setPasteError(null);

    const result = await importRecipeFromText(trimmed, knownIngredientNames);

    setPasteLoading(false);

    if ("error" in result) {
      setPasteError(IMPORT_ERROR_MESSAGES[result.error]);
      return;
    }

    onImported(result.draft, null, url.trim());
  }

  return (
    <div className="flex flex-col gap-3">
      {showPasteFallback ? (
        <form
          onSubmit={handlePasteSubmit}
          className="flex flex-col items-center gap-4 rounded-2xl border border-border bg-surface px-8 pb-6 pt-8 text-center"
        >
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-accent/10">
            <PasteTextIcon className="h-5 w-5 text-accent" />
          </span>
          <div>
            <p className="text-h2">Coller le texte de la recette</p>
            <p className="mt-1 text-[13px] text-ink-muted">
              Copie le texte d&apos;une recette : légende d&apos;un post, article de blog.
            </p>
          </div>

          <textarea
            value={pastedText}
            onChange={(e) => {
              setPastedText(e.target.value);
              setPasteError(null);
            }}
            rows={3}
            placeholder="Colle le texte ici"
            disabled={pasteLoading}
            className="w-full overflow-y-auto rounded-xl border border-border bg-surface px-3 py-2.5 text-sm text-ink outline-none focus:border-accent"
          />

          <Button type="submit" variant="primary" disabled={pasteLoading}>
            <PasteTextIcon className="h-4 w-4" />
            {pasteLoading ? "Lecture du texte..." : "Importer ce texte"}
          </Button>

          {pasteError && <p className="text-sm text-danger">{pasteError}</p>}
        </form>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="flex flex-col items-center gap-4 rounded-2xl border border-border bg-surface px-8 pb-6 pt-8 text-center"
        >
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-accent/10">
            <AiImportIcon className="h-5 w-5 text-accent" />
          </span>
          <div>
            <p className="text-h2">Importer depuis un lien</p>
            <p className="mt-1 text-[13px] text-ink-muted">
              Colle le lien d&apos;une recette trouvée sur un blog ou un réseau social.
            </p>
          </div>

          <div className="flex w-full items-center gap-2">
            <input
              type="url"
              required
              placeholder="https://..."
              value={url}
              onChange={(e) => {
                setUrl(e.target.value);
                setError(null);
              }}
              disabled={loading}
              className="flex-1 rounded-xl border border-border bg-surface px-3 py-2.5 text-sm text-ink outline-none focus:border-accent"
            />
          </div>

          <Button type="submit" variant="primary" disabled={loading}>
            <UrlCreationIcon className="h-4 w-4" />
            {loading ? "Lecture de la page..." : "Importer depuis ce lien"}
          </Button>

          {error && <p className="text-sm text-danger">{error}</p>}
        </form>
      )}

      <button
        type="button"
        onClick={() => setShowPasteFallback(!showPasteFallback)}
        className="self-center text-[13px] font-medium text-ink-muted hover:underline"
      >
        {showPasteFallback
          ? "Revenir à l'import par lien"
          : "Le lien ne fonctionne pas ? Essaie avec le texte"}
      </button>
    </div>
  );
}
