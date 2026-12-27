import { NextRequest, NextResponse } from "next/server";
import { getAuthedUserId } from "@/lib/supabase/requireUser";

const MODEL = "claude-sonnet-5-5";

function buildPrompt(knownIngredientNames: string[], multiplePhotos: boolean) {
  const ingredientList = [...knownIngredientNames].sort().join(", ");
  const sourceDescription = multiplePhotos
    ? "à partir de plusieurs photos (pages successives d'un livre, ou plusieurs captures d'écran d'un même post) qui décrivent TOUTES la même recette — combine leurs informations en une seule recette cohérente"
    : "à partir d'une photo (page de livre, note manuscrite ou capture d'écran)";

  return `Tu extrais le contenu d'une recette de cuisine ${sourceDescription}. Réponds UNIQUEMENT avec un objet JSON, sans texte ni balises autour, au format exact suivant :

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

"name" est le nom de l'ingrédient tel que lu sur la photo (reste précis, ex: "poulet fermier bio Label Rouge"). "matchedName" est le nom le PLUS PROCHE dans cette liste d'ingrédients déjà connus de l'application, en utilisant ton bon sens culinaire (ex: "poulet fermier bio" → "Poulet", "parmesan râpé" → "Parmesan") — mets null seulement si vraiment rien ne correspond raisonnablement. Liste des ingrédients connus : [${ingredientList}].

"quantityUncertain" doit être true seulement quand tu n'es pas sûr d'avoir bien lu la quantité (écriture ambiguë, chiffre flou, ou quantité non chiffrée comme "au goût"/"une pincée" — dans ce dernier cas laisse "quantity" à null). Les unités doivent rester simples (ex: "g", "cuillère à soupe", "unité"). "materials" liste le matériel de cuisine notable nécessaire (ex: "four", "robot pâtissier", "moule à tarte", "mixeur") — qu'il soit dans une section dédiée OU seulement mentionné au fil des étapes (ex: "enfourner 20 min" implique "four"). N'inclus jamais d'ustensiles basiques évidents (couteau, planche à découper, bol, cuillère). Si une information n'est pas présente sur la photo, utilise null (ou un tableau vide pour les étapes/ingrédients/matériel) plutôt que d'inventer.`;
}

interface ImageInput {
  mediaType: string;
  data: string;
}

export async function POST(req: NextRequest) {
  const userId = await getAuthedUserId(req);
  if (!userId) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const { images, knownIngredientNames, apiKey: clientApiKey } = (await req.json()) as {
    images: ImageInput[];
    knownIngredientNames: string[];
    apiKey?: string;
  };

  const apiKey = clientApiKey?.trim();
  if (!apiKey) {
    return NextResponse.json({ error: "no_api_key" }, { status: 500 });
  }

  if (!Array.isArray(images) || images.length === 0) {
    return NextResponse.json({ error: "no_images" }, { status: 400 });
  }

  const imageBlocks = images.map((img) => ({
    type: "image",
    source: { type: "base64", media_type: img.mediaType, data: img.data },
  }));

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
          content: [
            ...imageBlocks,
            { type: "text", text: buildPrompt(knownIngredientNames ?? [], images.length > 1) },
          ],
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
      `import-recipe: échec de l'appel Anthropic ${anthropicRes.status} ${JSON.stringify(data)}`
    );
    return NextResponse.json({ error: "extraction_failed" }, { status: 502 });
  }

  const rawText: string | undefined = data.content
    ?.map((block: { text?: string }) => block.text)
    .find((text: string | undefined) => !!text);

  if (!rawText) {
    console.error("import-recipe: réponse Anthropic sans texte exploitable", data);
    return NextResponse.json({ error: "extraction_failed" }, { status: 502 });
  }

  const cleaned = rawText
    .trim()
    .replace(/```json/g, "")
    .replace(/```/g, "")
    .trim();

  let extracted;
  try {
    extracted = JSON.parse(cleaned);
  } catch {
    console.error("import-recipe: JSON non parsable depuis la réponse Anthropic", cleaned);
    return NextResponse.json({ error: "extraction_failed" }, { status: 502 });
  }

  if (!extracted.name) {
    return NextResponse.json({ error: "extraction_failed" }, { status: 502 });
  }

  return NextResponse.json({ draft: extracted });
}
