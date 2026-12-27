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
// Marques ISOBMFF ("ftyp") des variantes HEIC/HEIF — utilisées quand Safari ne donne ni le bon
// type MIME ni une extension .heic (ex: photo issue du picker natif avec un nom générique).
const HEIC_FTYP_BRANDS = new Set(["heic", "heix", "heim", "heis", "hevc", "hevm", "hevs", "hevx", "mif1", "msf1"]);

async function sniffIsHeic(file: File): Promise<boolean> {
  try {
    const header = new Uint8Array(await file.slice(0, 12).arrayBuffer());
    if (header.length < 12 || String.fromCharCode(...header.slice(4, 8)) !== "ftyp") return false;
    return HEIC_FTYP_BRANDS.has(String.fromCharCode(...header.slice(8, 12)).toLowerCase());
  } catch {
    return false;
  }
}

async function isHeic(file: File): Promise<boolean> {
  if (HEIC_TYPES.includes(file.type.toLowerCase()) || /\.hei[cf]$/i.test(file.name)) return true;
  return sniffIsHeic(file);
}

interface HeifImage {
  get_width(): number;
  get_height(): number;
  display(imageData: ImageData, callback: (result: ImageData | null) => void): void;
}

interface HeifDecoderModule {
  HeifDecoder: new () => { decode(buffer: Uint8Array): HeifImage[] };
}

// Le décodage HEIC natif (via <img> ou createImageBitmap) n'est pas fiable selon la version
// de WebKit, et heic2any embarque une vieille version de libheif qui ne supporte pas tous les
// profils HEIC récents ("ERR_LIBHEIF format not supported" constaté sur une photo iPhone réelle).
// libheif-js est activement maintenu et décode en JS/WASM, indépendamment du navigateur.
// Import dynamique : le bundle wasm ne doit pas alourdir le chargement initial de l'app.
async function decodeHeicToCanvas(file: File): Promise<HTMLCanvasElement> {
  const mod = await import("libheif-js/wasm-bundle");
  const libheif = (await mod.default) as unknown as HeifDecoderModule;
  const decoder = new libheif.HeifDecoder();
  const images = decoder.decode(new Uint8Array(await file.arrayBuffer()));
  const image = images[0];
  if (!image) throw new Error("Aucune image trouvée dans le fichier HEIC");

  const width = image.get_width();
  const height = image.get_height();
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no 2d context");
  const imageData = ctx.createImageData(width, height);

  await new Promise<void>((resolve, reject) => {
    image.display(imageData, (result) => {
      if (!result) {
        reject(new Error("Échec du décodage HEIF"));
        return;
      }
      resolve();
    });
  });

  ctx.putImageData(imageData, 0, 0);
  return canvas;
}

// Puis on repasse systématiquement par un canvas, donc tout ce qu'on envoie à l'API est
// forcément un JPEG — jamais le format d'origine (HEIC, etc.) qu'Anthropic n'accepte pas.
async function fileToCompressedImage(file: File): Promise<{ mediaType: string; data: string }> {
  const source = (await isHeic(file)) ? await decodeHeicToCanvas(file) : file;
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
