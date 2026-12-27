import { NextRequest, NextResponse } from "next/server";
import { getAuthedUserId } from "@/lib/supabase/requireUser";

const MODEL = "claude-sonnet-5-5";
const FETCH_TIMEOUT_MS = 10_000;
const MAX_BODY_TEXT_LENGTH = 8_000;

function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ");
}

function extractJsonLdBlocks(html: string): unknown[] {
  const blocks: unknown[] = [];
  const re = /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let match: RegExpExecArray | null;
  while ((match = re.exec(html))) {
    try {
      blocks.push(JSON.parse(match[1].trim()));
    } catch {
      // ignore malformed JSON-LD blocks
    }
  }
  return blocks;
}

function findRecipeNode(node: unknown): Record<string, unknown> | null {
  if (!node || typeof node !== "object") return null;
  if (Array.isArray(node)) {
    for (const item of node) {
      const found = findRecipeNode(item);
      if (found) return found;
    }
    return null;
  }
  const obj = node as Record<string, unknown>;
  const types = Array.isArray(obj["@type"]) ? obj["@type"] : [obj["@type"]];
  if (types.includes("Recipe")) return obj;
  if (obj["@graph"]) return findRecipeNode(obj["@graph"]);
  return null;
}

function extractMetaContent(html: string, property: string): string | null {
  const escaped = property.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const re1 = new RegExp(`<meta[^>]+(?:property|name)=["']${escaped}["'][^>]+content=["']([^"']*)["']`, "i");
  const re2 = new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]+(?:property|name)=["']${escaped}["']`, "i");
  const match = html.match(re1) || html.match(re2);
  return match ? decodeHtmlEntities(match[1]) : null;
}

function stripHtmlTags(html: string): string {
  return decodeHtmlEntities(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
  ).trim();
}

function flattenInstructions(items: unknown[]): string[] {
  const lines: string[] = [];
  for (const item of items) {
    if (typeof item === "string") {
      lines.push(`- ${item}`);
      continue;
    }
    if (!item || typeof item !== "object") continue;
    const obj = item as Record<string, unknown>;
    const types = Array.isArray(obj["@type"]) ? obj["@type"] : [obj["@type"]];

    if (types.includes("HowToSection") && Array.isArray(obj.itemListElement)) {
      if (typeof obj.name === "string") lines.push(`${obj.name} :`);
      lines.push(...flattenInstructions(obj.itemListElement));
      continue;
    }

    const text = (obj.text as string) ?? (obj.name as string) ?? "";
    if (text) lines.push(`- ${text}`);
  }
  return lines;
}

function recipeNodeToText(recipe: Record<string, unknown>): string {
  const lines: string[] = [];
  if (typeof recipe.name === "string") lines.push(`Titre : ${decodeHtmlEntities(recipe.name)}`);
  if (recipe.recipeYield) {
    const yieldValue = Array.isArray(recipe.recipeYield)
      ? recipe.recipeYield.join(" / ")
      : String(recipe.recipeYield);
    lines.push(`Portions : ${decodeHtmlEntities(yieldValue)}`);
  }
  if (typeof recipe.prepTime === "string") lines.push(`Préparation (ISO 8601) : ${recipe.prepTime}`);
  if (typeof recipe.cookTime === "string") lines.push(`Cuisson (ISO 8601) : ${recipe.cookTime}`);

  const ingredients = recipe.recipeIngredient;
  if (Array.isArray(ingredients) && ingredients.length > 0) {
    lines.push("Ingrédients :");
    for (const ingredient of ingredients) lines.push(`- ${decodeHtmlEntities(String(ingredient))}`);
  }

  const instructions = recipe.recipeInstructions;
  if (Array.isArray(instructions) && instructions.length > 0) {
    lines.push("Étapes :");
    lines.push(...flattenInstructions(instructions).map(decodeHtmlEntities));
  } else if (typeof instructions === "string") {
    lines.push("Étapes :", decodeHtmlEntities(instructions));
  }

  return lines.join("\n");
}

function extractImageUrl(recipe: Record<string, unknown> | null, html: string): string | null {
  if (recipe?.image) {
    let image: unknown = recipe.image;
    if (Array.isArray(image)) image = image[0];
    if (image && typeof image === "object") image = (image as Record<string, unknown>).url;
    if (typeof image === "string" && image.startsWith("http")) return image;
  }
  const og = extractMetaContent(html, "og:image");
  return og && og.startsWith("http") ? og : null;
}

function buildPrompt(knownIngredientNames: string[], sourceText: string) {
  const ingredientList = [...knownIngredientNames].sort().join(", ");

  return `Tu extrais le contenu d'une recette de cuisine à partir du texte suivant, récupéré automatiquement depuis une page web ou un post de réseau social. Ce texte peut contenir du bruit (menu du site, commentaires, hashtags, légende tronquée...) — ignore tout ce qui n'est pas la recette elle-même. Réponds UNIQUEMENT avec un objet JSON, sans texte ni balises autour, au format exact suivant :

{
  "name": "string",
  "servings": nombre entier ou null,
  "prepTimeMinutes": nombre entier ou null,
  "cookTimeMinutes": nombre entier ou null,
  "steps": ["string", ...],
  "ingredients": [
    {"name": "string", "matchedName": "string ou null", "quantity": nombre ou null, "unit": "string ou null", "quantityUncertain": booléen}
  ],
  "materials": ["string", ...]
}

"name" est le nom de l'ingrédient tel qu'écrit dans le texte source. "matchedName" est le nom le PLUS PROCHE dans cette liste d'ingrédients déjà connus de l'application, en utilisant ton bon sens culinaire (ex: "poulet fermier bio" → "Poulet", "parmesan râpé" → "Parmesan") — mets null seulement si vraiment rien ne correspond raisonnablement. Liste des ingrédients connus : [${ingredientList}].

"quantityUncertain" doit être true seulement quand tu n'es pas sûr d'avoir bien lu la quantité, ou quand elle n'est pas chiffrée (ex: "au goût"/"une pincée" — dans ce cas laisse "quantity" à null). Les unités doivent rester simples (ex: "g", "cuillère à soupe", "unité"). Les durées ISO 8601 (ex: "PT15M", "PT1H30M") doivent être converties en minutes. "materials" liste le matériel de cuisine notable nécessaire (ex: "four", "robot pâtissier", "moule à tarte", "mixeur") — qu'il soit mentionné explicitement OU seulement impliqué par une étape (ex: "enfourner 20 min" implique "four"). N'inclus jamais d'ustensiles basiques évidents (couteau, planche à découper, bol, cuillère). Si une information n'est pas présente dans le texte, utilise null (ou un tableau vide pour les étapes/ingrédients/matériel) plutôt que d'inventer. Si le texte ne décrit visiblement aucune recette de cuisine, réponds avec "name": null.

Texte source :
"""
${sourceText}
"""`;
}

export async function POST(req: NextRequest) {
  const userId = await getAuthedUserId(req);
  if (!userId) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const {
    url,
    rawText,
    knownIngredientNames,
    apiKey: clientApiKey,
  } = (await req.json()) as {
    url?: string;
    rawText?: string;
    knownIngredientNames: string[];
    apiKey?: string;
  };

  const apiKey = clientApiKey?.trim();
  if (!apiKey) {
    return NextResponse.json({ error: "no_api_key" }, { status: 500 });
  }

  let sourceText: string;
  let imageUrl: string | null = null;

  if (rawText?.trim()) {
    sourceText = rawText.trim();
  } else {
    if (!url || !/^https?:\/\//i.test(url)) {
      return NextResponse.json({ error: "no_url" }, { status: 400 });
    }

    let html: string;
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
      const pageRes = await fetch(url, {
        signal: controller.signal,
        headers: {
          "user-agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
          accept: "text/html,application/xhtml+xml",
        },
      });
      clearTimeout(timeout);
      if (!pageRes.ok) {
        return NextResponse.json({ error: "fetch_failed" }, { status: 502 });
      }
      html = await pageRes.text();
    } catch {
      return NextResponse.json({ error: "fetch_failed" }, { status: 502 });
    }

    const jsonLdBlocks = extractJsonLdBlocks(html);
    let recipeNode: Record<string, unknown> | null = null;
    for (const block of jsonLdBlocks) {
      recipeNode = findRecipeNode(block);
      if (recipeNode) break;
    }

    if (recipeNode) {
      sourceText = recipeNodeToText(recipeNode);
    } else {
      const ogTitle = extractMetaContent(html, "og:title");
      const ogDescription = extractMetaContent(html, "og:description");
      const metaDescription = extractMetaContent(html, "description");
      const bodyText = stripHtmlTags(html).slice(0, MAX_BODY_TEXT_LENGTH);
      sourceText = [ogTitle, ogDescription, metaDescription, bodyText]
        .filter((part): part is string => !!part && part.trim().length > 0)
        .join("\n\n");
    }

    imageUrl = extractImageUrl(recipeNode, html);
  }

  if (!sourceText || sourceText.trim().length < 20) {
    return NextResponse.json({ error: "no_content" }, { status: 422 });
  }

  const anthropicRes = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
      "content-type": "application/json",
    },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: 4096,
      messages: [
        {
          role: "user",
          content: [{ type: "text", text: buildPrompt(knownIngredientNames ?? [], sourceText) }],
        },
      ],
    }),
  });

  if (anthropicRes.status === 401 || anthropicRes.status === 403) {
    return NextResponse.json({ error: "invalid_key" }, { status: 401 });
  }

  const data = await anthropicRes.json();

  if (anthropicRes.status === 400 && JSON.stringify(data).toLowerCase().includes("credit balance")) {
    return NextResponse.json({ error: "insufficient_credits" }, { status: 400 });
  }

  if (!anthropicRes.ok) {
    console.error(
      `import-recipe-url: échec de l'appel Anthropic ${anthropicRes.status} ${JSON.stringify(data)}`
    );
    return NextResponse.json({ error: "extraction_failed" }, { status: 502 });
  }

  const responseText: string | undefined = data.content
    ?.map((block: { text?: string }) => block.text)
    .find((text: string | undefined) => !!text);

  if (!responseText) {
    console.error("import-recipe-url: réponse Anthropic sans texte exploitable", data);
    return NextResponse.json({ error: "extraction_failed" }, { status: 502 });
  }

  const cleaned = responseText
    .trim()
    .replace(/```json/g, "")
    .replace(/```/g, "")
    .trim();

  let extracted;
  try {
    extracted = JSON.parse(cleaned);
  } catch {
    console.error("import-recipe-url: JSON non parsable depuis la réponse Anthropic", cleaned);
    return NextResponse.json({ error: "extraction_failed" }, { status: 502 });
  }

  if (!extracted.name) {
    return NextResponse.json({ error: "no_content" }, { status: 422 });
  }

  return NextResponse.json({ draft: extracted, imageUrl });
}
