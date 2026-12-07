import type { Ingredient, Unit } from "@/lib/supabase/types";

export interface Macros {
  calories: number;
  proteins: number;
  carbs: number;
  fat: number;
}

const ZERO: Macros = { calories: 0, proteins: 0, carbs: 0, fat: 0 };

export function gramsFor(
  quantity: number,
  unit: Unit | null,
  ingredient: Ingredient | null
): number | null {
  if (!unit) return null;

  if (unit.short_label === "pièce") {
    return ingredient?.grams_per_unit != null
      ? quantity * ingredient.grams_per_unit
      : null;
  }
  if (unit.short_label === "c. à café") {
    return ingredient?.grams_per_teaspoon != null
      ? quantity * ingredient.grams_per_teaspoon
      : null;
  }
  if (unit.short_label === "c. à soupe") {
    return ingredient?.grams_per_tablespoon != null
      ? quantity * ingredient.grams_per_tablespoon
      : null;
  }
  if (unit.conversion_to_grams != null) {
    return quantity * unit.conversion_to_grams;
  }
  return null;
}

export function macrosForGrams(ingredient: Ingredient, grams: number): Macros {
  const factor = grams / 100;
  return {
    calories: ingredient.calories_per_100g * factor,
    proteins: ingredient.proteins_per_100g * factor,
    carbs: ingredient.carbs_per_100g * factor,
    fat: ingredient.fat_per_100g * factor,
  };
}

export function addMacros(a: Macros, b: Macros): Macros {
  return {
    calories: a.calories + b.calories,
    proteins: a.proteins + b.proteins,
    carbs: a.carbs + b.carbs,
    fat: a.fat + b.fat,
  };
}

export function sumMacros(items: Macros[]): Macros {
  return items.reduce(addMacros, ZERO);
}

export function divideMacros(macros: Macros, by: number): Macros {
  if (by <= 0) return macros;
  return {
    calories: macros.calories / by,
    proteins: macros.proteins / by,
    carbs: macros.carbs / by,
    fat: macros.fat / by,
  };
}

export function roundMacros(macros: Macros): Macros {
  return {
    calories: Math.round(macros.calories),
    proteins: Math.round(macros.proteins * 10) / 10,
    carbs: Math.round(macros.carbs * 10) / 10,
    fat: Math.round(macros.fat * 10) / 10,
  };
}
