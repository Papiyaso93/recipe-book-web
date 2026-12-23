"use client";

import { useRef, useState } from "react";
import { toPng } from "html-to-image";
import { RecipeShareCard, type ShareIngredientLine } from "@/components/RecipeShareCard";
import { ShareIcon } from "@/components/icons";
import type { Recipe, Tag, Material } from "@/lib/supabase/types";
import type { Macros } from "@/lib/nutrition";

export function ShareRecipeButton({
  recipe,
  tags,
  materials,
  ingredientLines,
  totalsPerServing,
  variant = "button",
  onTriggered,
}: {
  recipe: Recipe;
  tags: Tag[];
  materials: Material[];
  ingredientLines: ShareIngredientLine[];
  totalsPerServing: Macros | null;
  variant?: "button" | "menuItem";
  onTriggered?: () => void;
}) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleShare() {
    if (!cardRef.current) return;
    setGenerating(true);
    setError(null);
    try {
      const dataUrl = await toPng(cardRef.current, { pixelRatio: 2, cacheBust: true });
      const response = await fetch(dataUrl);
      const blob = await response.blob();
      const fileName = `${recipe.name.replace(/[^a-z0-9]+/gi, "-").toLowerCase() || "recette"}.png`;
      const file = new File([blob], fileName, { type: "image/png" });

      const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);

      if (isMobile && navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: recipe.name });
      } else {
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = fileName;
        a.click();
        URL.revokeObjectURL(url);
      }
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        // L'utilisateur a annulé le partage natif, pas une erreur.
      } else {
        setError("Échec de la génération de l'image");
      }
    } finally {
      setGenerating(false);
    }
  }

  function handleClick() {
    onTriggered?.();
    handleShare();
  }

  return (
    <>
      {variant === "menuItem" ? (
        <button
          onClick={handleClick}
          disabled={generating}
          className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm text-ink hover:bg-background disabled:text-ink-muted"
        >
          <ShareIcon className="h-4 w-4" />
          {generating ? "Génération..." : "Partager"}
        </button>
      ) : (
        <button
          onClick={handleClick}
          disabled={generating}
          className="w-full rounded-xl border border-border bg-surface py-3 text-sm font-semibold text-ink disabled:text-ink-muted"
        >
          {generating ? "Génération..." : "Partager la recette"}
        </button>
      )}
      {error && <p className="mt-1 text-sm text-red-600">{error}</p>}

      <div style={{ position: "fixed", top: 0, left: -9999 }} aria-hidden>
        <div ref={cardRef}>
          <RecipeShareCard
            recipe={recipe}
            tags={tags}
            materials={materials}
            ingredientLines={ingredientLines}
            totalsPerServing={totalsPerServing}
          />
        </div>
      </div>
    </>
  );
}
