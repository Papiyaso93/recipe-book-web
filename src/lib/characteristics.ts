import type { Ingredient, Recipe, RecipeIngredient, Unit } from "@/lib/supabase/types";
import { gramsFor, macrosForGrams, sumMacros, divideMacros } from "@/lib/nutrition";

export interface RecipeCharacteristics {
  isSansCuisson: boolean;
  isRapide: boolean;
  hasPeuDIngredients: boolean;
  isHyperproteine: boolean;
}

export function computeCharacteristics(
  recipe: Recipe,
  recipeIngredients: RecipeIngredient[],
  ingredientById: Map<string, Ingredient>,
  unitById: Map<string, Unit>
): RecipeCharacteristics {
  const macros = recipeIngredients.map((row) => {
    const ingredient = row.ingredient_id ? ingredientById.get(row.ingredient_id) ?? null : null;
    const unit = row.unit_id ? unitById.get(row.unit_id) ?? null : null;
    const grams = ingredient ? gramsFor(row.quantity, unit, ingredient) : null;
    return ingredient && grams != null ? macrosForGrams(ingredient, grams) : null;
  });
  const knownMacros = macros.filter((m): m is NonNullable<typeof m> => m != null);
  const proteinPerServing = divideMacros(sumMacros(knownMacros), recipe.servings || 1).proteins;

  return {
    isSansCuisson: recipe.cook_time_minutes === 0,
    isRapide: recipe.prep_time_minutes + recipe.cook_time_minutes < 20,
    hasPeuDIngredients: recipeIngredients.length <= 5,
    isHyperproteine: proteinPerServing >= 25,
  };
}
