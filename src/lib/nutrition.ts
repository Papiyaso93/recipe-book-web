import type { Ingredient, Unit } from "@/lib/supabase/types";

export interface Macros {
  calories: number;
  proteins: number;
  carbs: number;
  fat: number;
}

const ZERO: Macros = { calories: 0, proteins: 0, carbs: 0, fat: 0 };

// Un ingrédient précis (ex: "Bœuf Wellington") peut reprendre les valeurs
// nutritionnelles et conversions d'un ingrédient de référence plutôt que les
// siennes propres, pour rester cohérent sans perdre la précision du nom.
export function resolveIngredientNutrition(
  ingredient: Ingredient,
  ingredientById: Map<string, Ingredient>
): Ingredient {
  if (!ingredient.nutrition_source_id) return ingredient;
  const source = ingredientById.get(ingredient.nutrition_source_id);
  if (!source) return ingredient;
  return {
    ...ingredient,
    calories_per_100g: source.calories_per_100g,
    proteins_per_100g: source.proteins_per_100g,
    carbs_per_100g: source.carbs_per_100g,
    fat_per_100g: source.fat_per_100g,
    fiber_per_100g: source.fiber_per_100g,
    grams_per_unit: source.grams_per_unit,
    grams_per_teaspoon: source.grams_per_teaspoon,
    grams_per_tablespoon: source.grams_per_tablespoon,
  };
}

export function resolveIngredientsNutrition(ingredients: Ingredient[]): Ingredient[] {
  const byId = new Map(ingredients.map((i) => [i.id, i]));
  return ingredients.map((i) => resolveIngredientNutrition(i, byId));
}

export function gramsFor(
  quantity: number,
  unit: Unit | null,
  ingredient: Ingredient | null
): number | null {
  if (!unit) return null;

  // Poids spécifique à l'ingrédient en priorité pour les cuillères (une càs de miel et une
  // càs de farine ne pèsent pas pareil) — retombe sur l'approximation générique de l'unité
  // si rien n'est renseigné pour cet ingrédient précis. Reprend l'ordre de RecipeIngredient+Nutrition.swift.
  if (unit.name === "Cuillère à café" && ingredient?.grams_per_teaspoon != null) {
    return quantity * ingredient.grams_per_teaspoon;
  }
  if (unit.name === "Cuillère à soupe" && ingredient?.grams_per_tablespoon != null) {
    return quantity * ingredient.grams_per_tablespoon;
  }
  if (unit.conversion_to_grams != null) {
    return quantity * unit.conversion_to_grams;
  }
  // Unité sans conversion générique (ex: "Unité") : on retombe sur le poids spécifique à
  // l'ingrédient, quand il est renseigné.
  if (ingredient?.grams_per_unit != null) {
    return quantity * ingredient.grams_per_unit;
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
