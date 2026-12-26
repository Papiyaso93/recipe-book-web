"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase/client";
import { ShareIcon } from "@/components/icons";
import { Button } from "@/components/Button";

export function ShareRecipeButton({
  recipeId,
  recipeName,
  variant = "button",
  onTriggered,
  onStatusChange,
}: {
  recipeId: string;
  recipeName: string;
  variant?: "button" | "menuItem";
  onTriggered?: () => void;
  onStatusChange?: (status: "generating" | "error" | "idle") => void;
}) {
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleShare() {
    setGenerating(true);
    setError(null);
    onStatusChange?.("generating");
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) throw new Error("no_session");

      const res = await fetch(`/api/recipes/${recipeId}/share-image`, {
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      if (!res.ok) throw new Error("share_image_failed");
      const blob = await res.blob();
      const fileName = `${recipeName.replace(/[^a-z0-9]+/gi, "-").toLowerCase() || "recette"}.png`;
      const file = new File([blob], fileName, { type: "image/png" });

      const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);

      if (isMobile && navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: recipeName });
      } else {
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = fileName;
        a.click();
        URL.revokeObjectURL(url);
      }
      onStatusChange?.("idle");
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        // L'utilisateur a annulé le partage natif, pas une erreur.
        onStatusChange?.("idle");
      } else {
        setError("Échec de la génération de l'image");
        onStatusChange?.("error");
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
        <Button
          variant="secondary"
          onClick={handleClick}
          disabled={generating}
          className="w-full py-3 text-sm"
        >
          {generating ? "Génération..." : "Partager la recette"}
        </Button>
      )}
      {error && <p className="mt-1 text-sm text-danger">{error}</p>}
    </>
  );
}
