import { getSetting, ANTHROPIC_API_KEY_SETTING } from "@/lib/supabase/settings";
import { authHeaders } from "@/lib/supabase/client";

// Anthropic downscale de toute façon les images au-delà de cette taille avant lecture —
// recompresser côté client évite de dépasser la limite de requête de Vercel (4.5 Mo) avec
// une photo brute de téléphone (qui peut facilement faire plusieurs Mo).
const MAX_IMAGE_DIMENSION = 1568;
const JPEG_QUALITY = 0.85;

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

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => resolve(img);
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("image decode failed"));
    };
    img.src = url;
  });
}

async function fileToCompressedImage(file: File): Promise<{ mediaType: string; data: string }> {
  try {
    if (!file.type.startsWith("image/") || file.type === "image/svg+xml") {
      throw new Error("not a raster image");
    }

    const img = await loadImage(file);
    const scale = Math.min(1, MAX_IMAGE_DIMENSION / Math.max(img.width, img.height));
    const width = Math.round(img.width * scale);
    const height = Math.round(img.height * scale);

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("no 2d context");
    ctx.drawImage(img, 0, 0, width, height);
    URL.revokeObjectURL(img.src);

    const dataUrl = canvas.toDataURL("image/jpeg", JPEG_QUALITY);
    return { mediaType: "image/jpeg", data: dataUrl.split(",")[1] ?? "" };
  } catch {
    // Image non décodable côté navigateur (format exotique, etc.) — on retombe sur l'envoi brut.
    return { mediaType: file.type || "image/jpeg", data: await fileToBase64(file) };
  }
}

export async function importRecipeFromPhotos(
  files: File[],
  knownIngredientNames: string[]
): Promise<{ draft: ExtractedRecipeDraft } | { error: ImportErrorCode }> {
  try {
    const images = await Promise.all(files.map(fileToCompressedImage));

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
