import { describe, expect, it } from "vitest";
import type { Ingredient, Unit } from "@/lib/supabase/types";
import {
  addMacros,
  divideMacros,
  gramsFor,
  macrosForGrams,
  resolveIngredientsNutrition,
  roundMacros,
  sumMacros,
} from "@/lib/nutrition";

function makeIngredient(overrides: Partial<Ingredient> = {}): Ingredient {
  return {
    id: "ing-1",
    name: "Test",
    group_id: null,
    owner_id: null,
    calories_per_100g: 100,
    proteins_per_100g: 10,
    carbs_per_100g: 20,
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

describe("gramsFor", () => {
  it("retourne null sans unité", () => {
    expect(gramsFor(100, null, makeIngredient())).toBeNull();
  });

  it("utilise la conversion générique de l'unité", () => {
    const unit = makeUnit({ conversion_to_grams: 1 });
    expect(gramsFor(150, unit, makeIngredient())).toBe(150);
  });

  it("priorise le poids par cuillère à café spécifique à l'ingrédient", () => {
    const unit = makeUnit({ name: "Cuillère à café", conversion_to_grams: 5 });
    const ingredient = makeIngredient({ grams_per_teaspoon: 7 });
    expect(gramsFor(2, unit, ingredient)).toBe(14);
  });

  it("priorise le poids par cuillère à soupe spécifique à l'ingrédient", () => {
    const unit = makeUnit({ name: "Cuillère à soupe", conversion_to_grams: 15 });
    const ingredient = makeIngredient({ grams_per_tablespoon: 20 });
    expect(gramsFor(1, unit, ingredient)).toBe(20);
  });

  it("retombe sur la conversion générique si l'ingrédient n'a pas de poids par cuillère", () => {
    const unit = makeUnit({ name: "Cuillère à café", conversion_to_grams: 5 });
    expect(gramsFor(2, unit, makeIngredient())).toBe(10);
  });

  it("retombe sur le poids par unité de l'ingrédient quand l'unité n'a pas de conversion générique", () => {
    const unit = makeUnit({ name: "Unité", conversion_to_grams: null });
    const ingredient = makeIngredient({ grams_per_unit: 60 });
    expect(gramsFor(3, unit, ingredient)).toBe(180);
  });

  it("retourne null si aucune conversion n'est disponible", () => {
    const unit = makeUnit({ name: "Unité", conversion_to_grams: null });
    expect(gramsFor(3, unit, makeIngredient())).toBeNull();
  });
});

describe("macrosForGrams", () => {
  it("met les macros à l'échelle du nombre de grammes", () => {
    const ingredient = makeIngredient({
      calories_per_100g: 200,
      proteins_per_100g: 10,
      carbs_per_100g: 30,
      fat_per_100g: 8,
    });
    expect(macrosForGrams(ingredient, 50)).toEqual({
      calories: 100,
      proteins: 5,
      carbs: 15,
      fat: 4,
    });
  });
});

describe("addMacros / sumMacros", () => {
  it("additionne deux jeux de macros", () => {
    const a = { calories: 100, proteins: 10, carbs: 20, fat: 5 };
    const b = { calories: 50, proteins: 5, carbs: 10, fat: 2 };
    expect(addMacros(a, b)).toEqual({ calories: 150, proteins: 15, carbs: 30, fat: 7 });
  });

  it("retourne zéro pour une liste vide", () => {
    expect(sumMacros([])).toEqual({ calories: 0, proteins: 0, carbs: 0, fat: 0 });
  });

  it("additionne une liste de macros", () => {
    const items = [
      { calories: 100, proteins: 10, carbs: 20, fat: 5 },
      { calories: 200, proteins: 20, carbs: 40, fat: 10 },
    ];
    expect(sumMacros(items)).toEqual({ calories: 300, proteins: 30, carbs: 60, fat: 15 });
  });
});

describe("divideMacros", () => {
  it("divise chaque macro par le nombre de parts", () => {
    const macros = { calories: 400, proteins: 40, carbs: 80, fat: 20 };
    expect(divideMacros(macros, 4)).toEqual({ calories: 100, proteins: 10, carbs: 20, fat: 5 });
  });

  it("retourne les macros inchangées si le diviseur est nul ou négatif", () => {
    const macros = { calories: 400, proteins: 40, carbs: 80, fat: 20 };
    expect(divideMacros(macros, 0)).toEqual(macros);
    expect(divideMacros(macros, -1)).toEqual(macros);
  });
});

describe("roundMacros", () => {
  it("arrondit les calories à l'entier et le reste à une décimale", () => {
    const macros = { calories: 123.456, proteins: 12.34, carbs: 45.678, fat: 6.789 };
    expect(roundMacros(macros)).toEqual({ calories: 123, proteins: 12.3, carbs: 45.7, fat: 6.8 });
  });
});

describe("resolveIngredientsNutrition", () => {
  it("laisse inchangé un ingrédient sans source nutritionnelle", () => {
    const ingredient = makeIngredient();
    expect(resolveIngredientsNutrition([ingredient])).toEqual([ingredient]);
  });

  it("reprend les valeurs nutritionnelles de l'ingrédient source", () => {
    const source = makeIngredient({
      id: "source",
      calories_per_100g: 500,
      proteins_per_100g: 50,
      carbs_per_100g: 1,
      fat_per_100g: 2,
      fiber_per_100g: 3,
      grams_per_unit: 10,
      grams_per_teaspoon: 4,
      grams_per_tablespoon: 12,
    });
    const derived = makeIngredient({
      id: "derived",
      name: "Bœuf Wellington",
      nutrition_source_id: "source",
      calories_per_100g: 1,
    });

    const [, resolved] = resolveIngredientsNutrition([source, derived]);
    expect(resolved.name).toBe("Bœuf Wellington");
    expect(resolved.calories_per_100g).toBe(500);
    expect(resolved.grams_per_teaspoon).toBe(4);
    expect(resolved.grams_per_tablespoon).toBe(12);
  });

  it("laisse inchangé un ingrédient dont la source référencée n'existe pas", () => {
    const derived = makeIngredient({ nutrition_source_id: "missing" });
    expect(resolveIngredientsNutrition([derived])).toEqual([derived]);
  });
});
