import { describe, expect, it } from "vitest";
import type { Ingredient, Recipe, RecipeIngredient, Unit } from "@/lib/supabase/types";
import { computeCharacteristics } from "@/lib/characteristics";

function makeRecipe(overrides: Partial<Recipe> = {}): Recipe {
  return {
    id: "recipe-1",
    owner_id: "owner-1",
    name: "Recette test",
    photo_url: null,
    photo_focus_x: 0.5,
    photo_focus_y: 0.5,
    photo_zoom_scale: 1,
    servings: 2,
    prep_time_minutes: 10,
    cook_time_minutes: 10,
    steps: [],
    source_url: null,
    is_favorite: false,
    created_at: "2026-01-01T00:00:00Z",
    favorited_at: null,
    ...overrides,
  };
}

function makeIngredient(overrides: Partial<Ingredient> = {}): Ingredient {
  return {
    id: "ing-1",
    name: "Poulet",
    group_id: null,
    owner_id: null,
    calories_per_100g: 150,
    proteins_per_100g: 25,
    carbs_per_100g: 0,
    fat_per_100g: 5,
    fiber_per_100g: 0,
    grams_per_unit: null,
    grams_per_teaspoon: null,
    grams_per_tablespoon: null,
    nutrition_source_id: null,
    ...overrides,
  };
}

function makeUnit(overrides: Partial<Unit> = {}): Unit {
  return {
    id: "unit-1",
    name: "Gramme",
    short_label: "g",
    conversion_to_grams: 1,
    ...overrides,
  };
}

function makeRow(overrides: Partial<RecipeIngredient> = {}): RecipeIngredient {
  return {
    id: "row-1",
    recipe_id: "recipe-1",
    ingredient_id: "ing-1",
    raw_name: null,
    quantity: 100,
    unit_id: "unit-1",
    position: 0,
    excluded_from_calories: false,
    ...overrides,
  };
}

describe("computeCharacteristics", () => {
  it("détecte une recette sans cuisson et rapide avec peu d'ingrédients", () => {
    const recipe = makeRecipe({ prep_time_minutes: 5, cook_time_minutes: 0 });
    const result = computeCharacteristics(recipe, [], new Map(), new Map());

    expect(result.isSansCuisson).toBe(true);
    expect(result.isRapide).toBe(true);
    expect(result.hasPeuDIngredients).toBe(true);
  });

  it("ne détecte pas sans-cuisson/rapide pour un temps de cuisson ou de préparation élevé", () => {
    const recipe = makeRecipe({ prep_time_minutes: 15, cook_time_minutes: 20 });
    const result = computeCharacteristics(recipe, [], new Map(), new Map());

    expect(result.isSansCuisson).toBe(false);
    expect(result.isRapide).toBe(false);
  });

  it("détecte plus de 5 ingrédients", () => {
    const recipe = makeRecipe();
    const rows = Array.from({ length: 6 }, (_, i) => makeRow({ id: `row-${i}` }));
    const result = computeCharacteristics(recipe, rows, new Map(), new Map());

    expect(result.hasPeuDIngredients).toBe(false);
  });

  it("calcule les protéines par portion à partir des ingrédients connus", () => {
    const recipe = makeRecipe({ servings: 2 });
    const ingredient = makeIngredient({ proteins_per_100g: 50 });
    const unit = makeUnit();
    const row = makeRow({ quantity: 200 });

    const ingredientById = new Map([[ingredient.id, ingredient]]);
    const unitById = new Map([[unit.id, unit]]);

    // 200g à 50g de protéines/100g = 100g de protéines, / 2 portions = 50g/portion → hyperprotéiné
    const result = computeCharacteristics(recipe, [row], ingredientById, unitById);
    expect(result.isHyperproteine).toBe(true);
  });

  it("n'est pas hyperprotéiné sous le seuil de 25g par portion", () => {
    const recipe = makeRecipe({ servings: 4 });
    const ingredient = makeIngredient({ proteins_per_100g: 20 });
    const unit = makeUnit();
    const row = makeRow({ quantity: 100 });

    const ingredientById = new Map([[ingredient.id, ingredient]]);
    const unitById = new Map([[unit.id, unit]]);

    const result = computeCharacteristics(recipe, [row], ingredientById, unitById);
    expect(result.isHyperproteine).toBe(false);
  });

  it("ignore les lignes dont l'ingrédient ou l'unité est introuvable", () => {
    const recipe = makeRecipe();
    const row = makeRow({ ingredient_id: "missing", unit_id: "missing" });

    const result = computeCharacteristics(recipe, [row], new Map(), new Map());
    expect(result.isHyperproteine).toBe(false);
  });

  it("gère un nombre de portions nul sans diviser par zéro", () => {
    const recipe = makeRecipe({ servings: 0 });
    const result = computeCharacteristics(recipe, [], new Map(), new Map());
    expect(result.isHyperproteine).toBe(false);
  });
});
