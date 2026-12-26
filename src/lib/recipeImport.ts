import { getSetting, ANTHROPIC_API_KEY_SETTING } from "@/lib/supabase/settings";
import { supabase } from "@/lib/supabase/client";

async function authHeaders(): Promise<Record<string, string>> {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  return session ? { authorization: `Bearer ${session.access_token}` } : {};
}

export interface ExtractedIngredient {
  name: string;
  matchedName: string | null;
  quantity: number | null;
  unit: string | null;
  quantityUncertain: boolean;
}

export interface ExtractedRecipeDraft {
  name: string;
  servings: number | null;
  prepTimeMinutes: number | null;
  cookTimeMinutes: number | null;
  steps: string[];
  ingredients: ExtractedIngredient[];
  materials: string[];
}

export type ImportErrorCode =
  | "no_api_key"
  | "no_images"
  | "no_url"
  | "fetch_failed"
  | "no_content"
  | "invalid_key"
  | "insufficient_credits"
  | "extraction_failed"
  | "network_error"
  | "unauthorized";

export const IMPORT_ERROR_MESSAGES: Record<ImportErrorCode, string> = {
  no_api_key: "Aucune clé API Anthropic configurée — ajoute-la dans Réglages.",
  no_images: "Choisis au moins une photo.",
  no_url: "Colle un lien valide.",
  fetch_failed:
    "Impossible d'accéder à cette page — le lien nécessite peut-être une connexion, ou n'est pas accessible.",
  no_content: "Aucune recette trouvée sur cette page.",
  invalid_key: "La clé API Anthropic est invalide ou a expiré.",
  insufficient_credits: "Le compte Anthropic associé n'a plus de crédit.",
  extraction_failed: "Impossible d'extraire la recette, réessaie.",
  network_error: "Impossible de contacter le service d'import — vérifie ta connexion.",
  unauthorized: "Tu dois être connecté pour importer une recette.",
};

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      resolve(result.split(",")[1] ?? "");
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

export async function importRecipeFromPhotos(
  files: File[],
  knownIngredientNames: string[]
): Promise<{ draft: ExtractedRecipeDraft } | { error: ImportErrorCode }> {
  try {
    const images = await Promise.all(
      files.map(async (file) => ({
        mediaType: file.type || "image/jpeg",
        data: await fileToBase64(file),
      }))
    );

    const apiKey = await getSetting(ANTHROPIC_API_KEY_SETTING);

    const res = await fetch("/api/import-recipe", {
      method: "POST",
      headers: { "content-type": "application/json", ...(await authHeaders()) },
      body: JSON.stringify({ images, knownIngredientNames, apiKey }),
    });

    const data = await res.json();
    if (!res.ok || data.error) {
      return { error: (data.error as ImportErrorCode) ?? "extraction_failed" };
    }
    return { draft: data.draft as ExtractedRecipeDraft };
  } catch {
    return { error: "network_error" };
  }
}

export async function importRecipeFromUrl(
  url: string,
  knownIngredientNames: string[]
): Promise<{ draft: ExtractedRecipeDraft; imageUrl: string | null } | { error: ImportErrorCode }> {
  try {
    const apiKey = await getSetting(ANTHROPIC_API_KEY_SETTING);

    const res = await fetch("/api/import-recipe-url", {
      method: "POST",
      headers: { "content-type": "application/json", ...(await authHeaders()) },
      body: JSON.stringify({ url, knownIngredientNames, apiKey }),
    });

    const data = await res.json();
    if (!res.ok || data.error) {
      return { error: (data.error as ImportErrorCode) ?? "extraction_failed" };
    }
    return { draft: data.draft as ExtractedRecipeDraft, imageUrl: data.imageUrl ?? null };
  } catch {
    return { error: "network_error" };
  }
}

export async function importRecipeFromText(
  rawText: string,
  knownIngredientNames: string[]
): Promise<{ draft: ExtractedRecipeDraft } | { error: ImportErrorCode }> {
  try {
    const apiKey = await getSetting(ANTHROPIC_API_KEY_SETTING);

    const res = await fetch("/api/import-recipe-url", {
      method: "POST",
      headers: { "content-type": "application/json", ...(await authHeaders()) },
      body: JSON.stringify({ rawText, knownIngredientNames, apiKey }),
    });

    const data = await res.json();
    if (!res.ok || data.error) {
      return { error: (data.error as ImportErrorCode) ?? "extraction_failed" };
    }
    return { draft: data.draft as ExtractedRecipeDraft };
  } catch {
    return { error: "network_error" };
  }
}
