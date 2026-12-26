import { NextRequest, NextResponse } from "next/server";
import { ImageResponse } from "next/og";
import { createClient } from "@supabase/supabase-js";
import {
  gramsFor,
  macrosForGrams,
  resolveIngredientsNutrition,
  sumMacros,
  divideMacros,
  roundMacros,
  type Macros,
} from "@/lib/nutrition";

export const runtime = "nodejs";

const CARD_WIDTH = 760;
const PADDING = 40;
const GAP = 32;
const ACCENT = "#15803d";
const ACCENT_TINT = "rgba(21, 128, 61, 0.1)";
const ACCENT_TINT_SOFT = "rgba(21, 128, 61, 0.08)";
const LOGO_DATA_URL =
  "data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTAyNCIgaGVpZ2h0PSIxMDI0IiB2aWV3Qm94PSIwIDAgMTAwIDEwMCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj4KICA8cmVjdCB4PSIyIiB5PSIyIiB3aWR0aD0iOTYiIGhlaWdodD0iOTYiIHJ4PSIyMiIgZmlsbD0iIzE3MzQwNCIvPgogIDxwYXRoIGQ9Ik0yOCA1MiBRMjggNzIgNTAgNzIgUTcyIDcyIDcyIDUyIFoiIGZpbGw9IiNGM0Y1RUMiLz4KICA8cGF0aCBkPSJNMjYgNTIgTDc0IDUyIEw3MSA0NiBMMjkgNDYgWiIgZmlsbD0iI0MwREQ5NyIvPgogIDxlbGxpcHNlIGN4PSI1MCIgY3k9IjQ2IiByeD0iMjEiIHJ5PSI1IiBmaWxsPSIjOTdDNDU5Ii8+CiAgPHBhdGggZD0iTTQwIDM2IFEzOCAzMCA0MiAyNiIgc3Ryb2tlPSIjQzBERDk3IiBzdHJva2Utd2lkdGg9IjMiIGZpbGw9Im5vbmUiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIvPgogIDxwYXRoIGQ9Ik01MCAzNCBRNDggMjcgNTIgMjIiIHN0cm9rZT0iI0YzRjVFQyIgc3Ryb2tlLXdpZHRoPSIzIiBmaWxsPSJub25lIiBzdHJva2UtbGluZWNhcD0icm91bmQiLz4KICA8cGF0aCBkPSJNNjAgMzYgUTU4IDMwIDYyIDI2IiBzdHJva2U9IiNDMEREOTciIHN0cm9rZS13aWR0aD0iMyIgZmlsbD0ibm9uZSIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIi8+Cjwvc3ZnPgo=";
const BORDER = "#e5e5e5";
const TEXT = "#171717";
const TEXT_MUTED = "#737373";

interface TagRow {
  id: string;
  name: string;
}
interface MaterialRow {
  id: string;
  name: string;
}
interface IngredientLine {
  name: string;
  quantity: number;
  unitLabel: string;
}
interface CardData {
  name: string;
  photoUrl: string | null;
  photoFocusX: number;
  photoFocusY: number;
  servings: number;
  prepTimeMinutes: number;
  cookTimeMinutes: number;
  steps: string[];
  tags: TagRow[];
  materials: MaterialRow[];
  ingredientLines: IngredientLine[];
  totalsPerServing: Macros | null;
}

async function loadGoogleFont(text: string, weight: 400 | 700): Promise<ArrayBuffer> {
  const url = `https://fonts.googleapis.com/css2?family=Roboto:wght@${weight}&text=${encodeURIComponent(text)}`;
  const css = await (await fetch(url)).text();
  const match = css.match(/src: url\(([^)]+)\) format\('(?:opentype|truetype)'\)/);
  if (!match) throw new Error("font_css_parse_failed");
  const fontRes = await fetch(match[1]);
  return await fontRes.arrayBuffer();
}

function estimateHeight(data: CardData): number {
  let total = PADDING * 2 + 320 + GAP + 48 + GAP;

  if (data.tags.length > 0) {
    const totalChars = data.tags.reduce((s, t) => s + t.name.length + 3, 0);
    total += Math.max(1, Math.ceil(totalChars / 40)) * 48 + GAP;
  }

  total += 100 + GAP; // stats row

  if (data.totalsPerServing) {
    total += 264 + GAP;
  }

  if (data.ingredientLines.length > 0) {
    total += 48 + data.ingredientLines.length * 36 + GAP;
  }

  if (data.materials.length > 0) {
    const totalChars = data.materials.reduce((s, m) => s + m.name.length + 3, 0);
    total += 48 + Math.max(1, Math.ceil(totalChars / 40)) * 56 + GAP;
  }

  if (data.steps.length > 0) {
    total += 48;
    for (const step of data.steps) {
      const lines = Math.max(1, Math.ceil(step.length / 38));
      total += Math.max(56, lines * 40 + 20);
    }
    total += GAP;
  }

  total += 96; // footer

  return Math.round(total) + 120; // marge de sécurité contre le rendu réel (retours à la ligne, interlignage)
}

function buildCard(data: CardData) {
  const sortedTags = [...data.tags].sort((a, b) => a.name.localeCompare(b.name));
  const sortedMaterials = [...data.materials].sort((a, b) => a.name.localeCompare(b.name));
  const chipStyle = {
    borderRadius: 9999,
    background: ACCENT_TINT,
    color: "#166534",
    padding: "8px 20px",
    fontSize: 24,
    fontWeight: 500,
  };
  const labelStyle = {
    display: "flex",
    fontSize: 24,
    fontWeight: 700,
    textTransform: "uppercase" as const,
    letterSpacing: "0.02em",
    color: TEXT_MUTED,
  };

  return (
    <div style={{ display: "flex", width: CARD_WIDTH, flexDirection: "column" }}>
    <div
      style={{
        width: CARD_WIDTH,
        display: "flex",
        flexDirection: "column",
        gap: GAP,
        borderRadius: 32,
        border: `2px solid ${BORDER}`,
        background: "#ffffff",
        padding: PADDING,
        color: TEXT,
        fontFamily: "Roboto",
      }}
    >
      {data.photoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={data.photoUrl}
          alt=""
          width={CARD_WIDTH - PADDING * 2}
          height={320}
          style={{
            borderRadius: 24,
            objectFit: "cover",
            objectPosition: `${data.photoFocusX * 100}% ${data.photoFocusY * 100}%`,
          }}
        />
      ) : (
        <div
          style={{
            display: "flex",
            height: 320,
            width: "100%",
            alignItems: "center",
            justifyContent: "center",
            borderRadius: 24,
            background: ACCENT_TINT,
            fontSize: 72,
          }}
        >
          🍴
        </div>
      )}

      <div style={{ display: "flex", fontSize: 40, fontWeight: 700 }}>{data.name}</div>

      {sortedTags.length > 0 && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 16 }}>
          {sortedTags.map((tag) => (
            <span key={tag.id} style={chipStyle}>
              {tag.name}
            </span>
          ))}
        </div>
      )}

      <div style={{ display: "flex", gap: 20 }}>
        <ShareStat value={`${data.servings}`} label="Portions" />
        <ShareStat value={`${data.prepTimeMinutes} min`} label="Préparation" />
        <ShareStat
          value={data.cookTimeMinutes > 0 ? `${data.cookTimeMinutes} min` : "–"}
          label="Cuisson"
        />
      </div>

      {data.totalsPerServing && (
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div style={labelStyle}>Valeurs nutritionnelles · par portion</div>
          <div
            style={{
              display: "flex",
              alignItems: "baseline",
              justifyContent: "center",
              borderRadius: 16,
              background: ACCENT_TINT_SOFT,
              padding: "24px 0",
            }}
          >
            <span style={{ fontSize: 48, fontWeight: 700 }}>
              {Math.round(data.totalsPerServing.calories)}
            </span>
            <span style={{ fontSize: 28, fontWeight: 400, color: TEXT_MUTED, marginLeft: 6 }}>
              kcal
            </span>
          </div>
          <div style={{ display: "flex", gap: 16 }}>
            <ShareNutritionMetric value={data.totalsPerServing.proteins} label="Protéines" />
            <ShareNutritionMetric value={data.totalsPerServing.carbs} label="Glucides" />
            <ShareNutritionMetric value={data.totalsPerServing.fat} label="Lipides" />
          </div>
        </div>
      )}

      {data.ingredientLines.length > 0 && (
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div style={labelStyle}>Ingrédients</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {data.ingredientLines.map((line, index) => (
              <div key={index} style={{ display: "flex", fontSize: 28 }}>
                •&nbsp;&nbsp;{line.name} — {Math.round(line.quantity)} {line.unitLabel}
              </div>
            ))}
          </div>
        </div>
      )}

      {sortedMaterials.length > 0 && (
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div style={labelStyle}>Matériels</div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
            {sortedMaterials.map((material) => (
              <span key={material.id} style={chipStyle}>
                {material.name}
              </span>
            ))}
          </div>
        </div>
      )}

      {data.steps.length > 0 && (
        <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
          <div style={labelStyle}>Étapes</div>
          {data.steps.map((step, index) => (
            <div key={index} style={{ display: "flex", alignItems: "flex-start", gap: 20 }}>
              <span
                style={{
                  display: "flex",
                  height: 44,
                  width: 44,
                  flexShrink: 0,
                  alignItems: "center",
                  justifyContent: "center",
                  borderRadius: 9999,
                  background: ACCENT_TINT,
                  fontSize: 24,
                  fontWeight: 700,
                  color: ACCENT,
                }}
              >
                {index + 1}
              </span>
              <div style={{ display: "flex", fontSize: 28 }}>{step}</div>
            </div>
          ))}
        </div>
      )}

      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 12,
          borderTop: `2px solid ${BORDER}`,
          paddingTop: 20,
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={LOGO_DATA_URL} alt="" width={32} height={32} style={{ borderRadius: 8 }} />
        <span style={{ fontSize: 22, color: TEXT_MUTED }}>Partagé depuis Gohan</span>
      </div>
    </div>
    </div>
  );
}

function ShareStat({ value, label }: { value: string; label: string }) {
  return (
    <div
      style={{
        display: "flex",
        flex: 1,
        flexDirection: "column",
        alignItems: "center",
        gap: 4,
        borderRadius: 16,
        border: `2px solid ${BORDER}`,
        padding: "16px 0",
      }}
    >
      <span style={{ fontSize: 28, fontWeight: 700 }}>{value}</span>
      <span style={{ fontSize: 20, color: TEXT_MUTED }}>{label}</span>
    </div>
  );
}

function ShareNutritionMetric({ value, label }: { value: number; label: string }) {
  return (
    <div
      style={{
        display: "flex",
        flex: 1,
        flexDirection: "column",
        alignItems: "center",
        gap: 4,
        borderRadius: 16,
        border: `2px solid ${BORDER}`,
        padding: "16px 0",
      }}
    >
      <span style={{ fontSize: 24, fontWeight: 700 }}>{Math.round(value)} g</span>
      <span style={{ fontSize: 20, color: TEXT_MUTED }}>{label}</span>
    </div>
  );
}

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const authHeader = req.headers.get("authorization");
  if (!authHeader) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;
  const supabase = createClient(supabaseUrl, supabaseKey, {
    global: { headers: { Authorization: authHeader } },
  });

  const [
    { data: recipe },
    { data: recipeIngredients },
    { data: ingredients },
    { data: units },
    { data: tagLinks },
    { data: materialLinks },
  ] = await Promise.all([
    supabase.from("recipes").select("*").eq("id", id).single(),
    supabase
      .from("recipe_ingredients")
      .select("*")
      .eq("recipe_id", id)
      .order("position", { ascending: true }),
    supabase.from("ingredients").select("*"),
    supabase.from("units").select("*"),
    supabase.from("recipe_tags").select("tags(id, name)").eq("recipe_id", id),
    supabase.from("recipe_materials").select("materials(id, name)").eq("recipe_id", id),
  ]);

  if (!recipe) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }

  const ingredientById = new Map(resolveIngredientsNutrition(ingredients ?? []).map((i) => [i.id, i]));
  const unitById = new Map((units ?? []).map((u) => [u.id, u]));

  const macrosByRow = (recipeIngredients ?? []).map((row) => {
    if (row.excluded_from_calories) return null;
    const ingredient = row.ingredient_id ? ingredientById.get(row.ingredient_id) ?? null : null;
    const unit = row.unit_id ? unitById.get(row.unit_id) ?? null : null;
    const grams = ingredient ? gramsFor(row.quantity, unit, ingredient) : null;
    return ingredient && grams != null ? macrosForGrams(ingredient, grams) : null;
  });
  const knownMacros = macrosByRow.filter((m): m is Macros => m != null);
  const totalsPerServing =
    knownMacros.length > 0
      ? roundMacros(divideMacros(sumMacros(knownMacros), recipe.servings || 1))
      : null;

  const tags = (tagLinks ?? []).flatMap((link) =>
    link.tags ? [link.tags as unknown as TagRow] : []
  );
  const materials = (materialLinks ?? []).flatMap((link) =>
    link.materials ? [link.materials as unknown as MaterialRow] : []
  );
  const ingredientLines: IngredientLine[] = (recipeIngredients ?? []).map((row) => {
    const ingredient = row.ingredient_id ? ingredientById.get(row.ingredient_id) : undefined;
    const unit = row.unit_id ? unitById.get(row.unit_id) : undefined;
    return {
      name: ingredient?.name ?? row.raw_name ?? "Ingrédient supprimé",
      quantity: row.quantity,
      unitLabel: unit?.short_label ?? "",
    };
  });

  const cardData: CardData = {
    name: recipe.name,
    photoUrl: recipe.photo_url,
    photoFocusX: recipe.photo_focus_x,
    photoFocusY: recipe.photo_focus_y,
    servings: recipe.servings,
    prepTimeMinutes: recipe.prep_time_minutes,
    cookTimeMinutes: recipe.cook_time_minutes,
    steps: recipe.steps,
    tags,
    materials,
    ingredientLines,
    totalsPerServing,
  };

  const allText = [
    cardData.name,
    "Portions Préparation Cuisson",
    "Valeurs nutritionnelles · par portion kcal Protéines Glucides Lipides",
    "Ingrédients",
    ...ingredientLines.map((l) => `${l.name} ${Math.round(l.quantity)} ${l.unitLabel}`),
    "Matériels",
    ...materials.map((m) => m.name),
    "Étapes",
    ...recipe.steps,
    "Partagé depuis Gohan",
    ...tags.map((t) => t.name),
    "0123456789–",
  ].join(" ");
  const fullAllText = allText + allText.toUpperCase();

  const [fontRegular, fontBold] = await Promise.all([
    loadGoogleFont(fullAllText, 400),
    loadGoogleFont(fullAllText, 700),
  ]);

  return new ImageResponse(buildCard(cardData), {
    width: CARD_WIDTH,
    height: estimateHeight(cardData),
    fonts: [
      { name: "Roboto", data: fontRegular, weight: 400, style: "normal" },
      { name: "Roboto", data: fontBold, weight: 700, style: "normal" },
    ],
  });
}
