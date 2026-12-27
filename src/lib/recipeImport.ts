import { getSetting, ANTHROPIC_API_KEY_SETTING } from "@/lib/supabase/settings";
import { authHeaders } from "@/lib/supabase/client";
import heic2any from "heic2any";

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
  | "unauthorized"
  | "unsupported_image";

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
  unsupported_image: "Ce format d'image n'a pas pu être lu, essaie une autre photo.",
};

const HEIC_TYPES = ["image/heic", "image/heif", "image/heic-sequence", "image/heif-sequence"];

function isHeic(file: File): boolean {
  return HEIC_TYPES.includes(file.type.toLowerCase()) || /\.hei[cf]$/i.test(file.name);
}

// Le décodage HEIC natif (via <img> ou createImageBitmap) n'est pas fiable selon la version
// de WebKit — heic2any décode en JS/WASM, indépendamment du support du navigateur.
async function convertHeicToJpeg(file: File): Promise<Blob> {
  const result = await heic2any({ blob: file, toType: "image/jpeg", quality: JPEG_QUALITY });
  return Array.isArray(result) ? result[0] : result;
}

// Puis on repasse systématiquement par un canvas, donc tout ce qu'on envoie à l'API est
// forcément un JPEG — jamais le format d'origine (HEIC, etc.) qu'Anthropic n'accepte pas.
async function fileToCompressedImage(file: File): Promise<{ mediaType: string; data: string }> {
  const source = isHeic(file) ? await convertHeicToJpeg(file) : file;
  const bitmap = await createImageBitmap(source);
  try {
    const scale = Math.min(1, MAX_IMAGE_DIMENSION / Math.max(bitmap.width, bitmap.height));
    const width = Math.round(bitmap.width * scale);
    const height = Math.round(bitmap.height * scale);

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("no 2d context");
    ctx.drawImage(bitmap, 0, 0, width, height);

    const dataUrl = canvas.toDataURL("image/jpeg", JPEG_QUALITY);
    return { mediaType: "image/jpeg", data: dataUrl.split(",")[1] ?? "" };
  } finally {
    bitmap.close();
  }
}

function errorMessage(err: unknown): string {
  // heic2any rejette avec un objet { code, message } qui n'est pas une vraie instance d'Error.
  if (err && typeof err === "object" && "message" in err) {
    return String((err as { message?: unknown }).message);
  }
  return String(err);
}

export async function importRecipeFromPhotos(
  files: File[],
  knownIngredientNames: string[]
): Promise<{ draft: ExtractedRecipeDraft } | { error: ImportErrorCode; detail?: string }> {
  let images: { mediaType: string; data: string }[];
  try {
    images = await Promise.all(files.map(fileToCompressedImage));
  } catch (err) {
    return { error: "unsupported_image", detail: errorMessage(err) };
  }

  try {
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
