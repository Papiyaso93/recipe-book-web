import { FocusedImage } from "@/components/FocusedImage";
import type { Recipe, Tag, Material } from "@/lib/supabase/types";
import type { Macros } from "@/lib/nutrition";

export interface ShareIngredientLine {
  name: string;
  quantity: number;
  unitLabel: string;
}

const CARD_WIDTH = 380;

export function RecipeShareCard({
  recipe,
  tags,
  materials,
  ingredientLines,
  totalsPerServing,
}: {
  recipe: Recipe;
  tags: Tag[];
  materials: Material[];
  ingredientLines: ShareIngredientLine[];
  totalsPerServing: Macros | null;
}) {
  return (
    <div
      style={{ width: CARD_WIDTH }}
      className="flex flex-col gap-4 rounded-2xl border border-neutral-200 bg-white p-5 text-neutral-900"
    >
      {recipe.photo_url ? (
        <FocusedImage
          src={recipe.photo_url}
          focusX={recipe.photo_focus_x}
          focusY={recipe.photo_focus_y}
          zoomScale={recipe.photo_zoom_scale}
          className="h-40 w-full rounded-xl"
        />
      ) : (
        <div className="flex h-40 w-full items-center justify-center rounded-xl bg-green-700/10 text-4xl">
          🍴
        </div>
      )}

      <h1 className="text-xl font-bold">{recipe.name}</h1>

      {tags.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {[...tags]
            .sort((a, b) => a.name.localeCompare(b.name))
            .map((tag) => (
              <span
                key={tag.id}
                className="rounded-full bg-green-700/10 px-2.5 py-1 text-xs text-green-800"
              >
                {tag.name}
              </span>
            ))}
        </div>
      )}

      <div className="flex gap-2.5">
        <ShareStat value={`${recipe.servings}`} label="Portions" />
        <ShareStat value={`${recipe.prep_time_minutes} min`} label="Préparation" />
        <ShareStat value={recipe.cook_time_minutes > 0 ? `${recipe.cook_time_minutes} min` : "–"} label="Cuisson" />
      </div>

      {totalsPerServing && (
        <div className="flex flex-col gap-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-neutral-500">
            Valeurs nutritionnelles · par portion
          </p>
          <div className="rounded-lg bg-green-700/[0.08] py-3 text-center">
            <span className="text-2xl font-bold">{Math.round(totalsPerServing.calories)}</span>
            <span className="text-sm font-medium text-neutral-500"> kcal</span>
          </div>
          <div className="flex gap-2">
            <ShareNutritionMetric value={totalsPerServing.proteins} label="Protéines" />
            <ShareNutritionMetric value={totalsPerServing.carbs} label="Glucides" />
            <ShareNutritionMetric value={totalsPerServing.fat} label="Lipides" />
          </div>
        </div>
      )}

      {ingredientLines.length > 0 && (
        <div className="flex flex-col gap-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-neutral-500">Ingrédients</p>
          <div className="flex flex-col gap-1.5">
            {ingredientLines.map((line, index) => (
              <p key={index} className="text-sm">
                •  {line.name} — {Math.round(line.quantity)} {line.unitLabel}
              </p>
            ))}
          </div>
        </div>
      )}

      {materials.length > 0 && (
        <div className="flex flex-col gap-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-neutral-500">Matériel</p>
          <div className="flex flex-wrap gap-1.5">
            {[...materials]
              .sort((a, b) => a.name.localeCompare(b.name))
              .map((material) => (
                <span
                  key={material.id}
                  className="rounded-full bg-green-700/10 px-2.5 py-1 text-xs text-green-800"
                >
                  {material.name}
                </span>
              ))}
          </div>
        </div>
      )}

      {recipe.steps.length > 0 && (
        <div className="flex flex-col gap-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-neutral-500">Étapes</p>
          {recipe.steps.map((step, index) => (
            <div key={index} className="flex items-start gap-2.5">
              <span className="flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full bg-green-700/10 text-xs font-semibold text-green-700">
                {index + 1}
              </span>
              <p className="text-sm">{step}</p>
            </div>
          ))}
        </div>
      )}

      <div className="flex items-center gap-1.5 border-t border-neutral-200 pt-2.5">
        <span className="text-base">🍴</span>
        <span className="text-[11px] text-neutral-500">Partagé depuis Gohan</span>
      </div>
    </div>
  );
}

function ShareStat({ value, label }: { value: string; label: string }) {
  return (
    <div className="flex flex-1 flex-col items-center gap-0.5 rounded-lg border border-neutral-200 py-2">
      <span className="text-sm font-semibold">{value}</span>
      <span className="text-[10px] text-neutral-500">{label}</span>
    </div>
  );
}

function ShareNutritionMetric({ value, label }: { value: number; label: string }) {
  return (
    <div className="flex flex-1 flex-col items-center gap-0.5 rounded-lg border border-neutral-200 py-2">
      <span className="text-xs font-semibold">{Math.round(value)} g</span>
      <span className="text-[10px] text-neutral-500">{label}</span>
    </div>
  );
}
