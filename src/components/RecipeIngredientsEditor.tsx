"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import type { Ingredient, Unit, RecipeIngredientDraft } from "@/lib/supabase/types";
import {
  gramsFor,
  macrosForGrams,
  sumMacros,
  divideMacros,
  roundMacros,
} from "@/lib/nutrition";

export function useIngredientOptions() {
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);

  useEffect(() => {
    supabase
      .from("ingredients")
      .select("*")
      .order("name", { ascending: true })
      .then(({ data }) => setIngredients(data ?? []));
    supabase
      .from("units")
      .select("*")
      .order("name", { ascending: true })
      .then(({ data }) => setUnits(data ?? []));
  }, []);

  return { ingredients, units };
}

function emptyRow(): RecipeIngredientDraft {
  return { ingredient_id: null, raw_name: "", quantity: 1, unit_id: null };
}

export function RecipeIngredientsEditor({
  rows,
  onChange,
  ingredients,
  units,
  servings,
}: {
  rows: RecipeIngredientDraft[];
  onChange: (rows: RecipeIngredientDraft[]) => void;
  ingredients: Ingredient[];
  units: Unit[];
  servings: number;
}) {
  function updateRow(index: number, patch: Partial<RecipeIngredientDraft>) {
    const next = rows.slice();
    next[index] = { ...next[index], ...patch };
    onChange(next);
  }

  function addRow() {
    onChange([...rows, emptyRow()]);
  }

  function removeRow(index: number) {
    onChange(rows.filter((_, i) => i !== index));
  }

  const macrosByRow = rows.map((row) => {
    const ingredient = ingredients.find((i) => i.id === row.ingredient_id) ?? null;
    const unit = units.find((u) => u.id === row.unit_id) ?? null;
    const grams = ingredient ? gramsFor(row.quantity, unit, ingredient) : null;
    return ingredient && grams != null ? macrosForGrams(ingredient, grams) : null;
  });

  const knownMacros = macrosByRow.filter((m): m is NonNullable<typeof m> => m != null);
  const total = roundMacros(sumMacros(knownMacros));
  const perServing = roundMacros(divideMacros(sumMacros(knownMacros), servings || 1));
  const hasUnknown = macrosByRow.some((m) => m == null) && rows.length > 0;

  return (
    <div className="flex flex-col gap-3">
      {rows.map((row, index) => (
        <div key={index} className="flex items-center gap-2">
          <select
            value={row.ingredient_id ?? ""}
            onChange={(e) =>
              updateRow(index, { ingredient_id: e.target.value || null })
            }
            className="flex-1 rounded-lg border border-neutral-300 px-3 py-2"
          >
            <option value="">Ingrédient libre</option>
            {ingredients.map((ingredient) => (
              <option key={ingredient.id} value={ingredient.id}>
                {ingredient.name}
              </option>
            ))}
          </select>

          {!row.ingredient_id && (
            <input
              placeholder="Nom libre"
              value={row.raw_name}
              onChange={(e) => updateRow(index, { raw_name: e.target.value })}
              className="flex-1 rounded-lg border border-neutral-300 px-3 py-2"
            />
          )}

          <input
            type="number"
            step="0.1"
            min={0}
            value={row.quantity}
            onChange={(e) => updateRow(index, { quantity: Number(e.target.value) })}
            className="w-20 rounded-lg border border-neutral-300 px-3 py-2"
          />

          <select
            value={row.unit_id ?? ""}
            onChange={(e) => updateRow(index, { unit_id: e.target.value || null })}
            className="w-32 rounded-lg border border-neutral-300 px-3 py-2"
          >
            <option value="">Unité</option>
            {units.map((unit) => (
              <option key={unit.id} value={unit.id}>
                {unit.short_label}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => removeRow(index)}
            className="text-sm text-red-600 underline"
          >
            Retirer
          </button>
        </div>
      ))}

      <button
        type="button"
        onClick={addRow}
        className="self-start text-sm text-green-700 underline"
      >
        + Ajouter un ingrédient
      </button>

      {rows.length > 0 && (
        <div className="mt-2 rounded-lg bg-neutral-50 px-3 py-2 text-sm text-neutral-600">
          <p>
            Total : {total.calories} kcal · {total.proteins}g prot · {total.carbs}g gluc ·{" "}
            {total.fat}g lip
          </p>
          <p>
            Par portion : {perServing.calories} kcal · {perServing.proteins}g prot ·{" "}
            {perServing.carbs}g gluc · {perServing.fat}g lip
          </p>
          {hasUnknown && (
            <p className="mt-1 text-amber-600">
              Certains ingrédients n&apos;ont pas de conversion en grammes et ne sont pas
              comptés.
            </p>
          )}
        </div>
      )}
    </div>
  );
}

export { emptyRow };
