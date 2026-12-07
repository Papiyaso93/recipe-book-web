"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { AuthGate } from "@/components/AuthGate";
import { supabase } from "@/lib/supabase/client";
import type { Ingredient, Recipe, RecipeIngredient, Unit } from "@/lib/supabase/types";
import {
  gramsFor,
  macrosForGrams,
  sumMacros,
  divideMacros,
  roundMacros,
} from "@/lib/nutrition";

function RecipeDetail() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [recipe, setRecipe] = useState<Recipe | null>(null);
  const [recipeIngredients, setRecipeIngredients] = useState<RecipeIngredient[]>([]);
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      const [{ data: recipeData }, { data: riData }, { data: ingredientsData }, { data: unitsData }] =
        await Promise.all([
          supabase.from("recipes").select("*").eq("id", id).single(),
          supabase
            .from("recipe_ingredients")
            .select("*")
            .eq("recipe_id", id)
            .order("position", { ascending: true }),
          supabase.from("ingredients").select("*"),
          supabase.from("units").select("*"),
        ]);

      setRecipe(recipeData);
      setRecipeIngredients(riData ?? []);
      setIngredients(ingredientsData ?? []);
      setUnits(unitsData ?? []);
      setLoading(false);
    }
    load();
  }, [id]);

  async function handleDelete() {
    if (!confirm("Supprimer cette recette ?")) return;
    await supabase.from("recipes").delete().eq("id", id);
    router.push("/");
  }

  if (loading) {
    return (
      <main className="mx-auto max-w-xl px-6 py-10">
        <p className="text-sm text-neutral-500">Chargement...</p>
      </main>
    );
  }

  if (!recipe) {
    return (
      <main className="mx-auto max-w-xl px-6 py-10">
        <p className="text-sm text-neutral-500">Recette introuvable.</p>
        <Link href="/" className="text-sm text-green-700 underline">
          Retour
        </Link>
      </main>
    );
  }

  const ingredientById = new Map(ingredients.map((i) => [i.id, i]));
  const unitById = new Map(units.map((u) => [u.id, u]));

  const macrosByRow = recipeIngredients.map((row) => {
    const ingredient = row.ingredient_id ? ingredientById.get(row.ingredient_id) ?? null : null;
    const unit = row.unit_id ? unitById.get(row.unit_id) ?? null : null;
    const grams = ingredient ? gramsFor(row.quantity, unit, ingredient) : null;
    return ingredient && grams != null ? macrosForGrams(ingredient, grams) : null;
  });
  const knownMacros = macrosByRow.filter((m): m is NonNullable<typeof m> => m != null);
  const total = roundMacros(sumMacros(knownMacros));
  const perServing = roundMacros(divideMacros(sumMacros(knownMacros), recipe.servings || 1));

  return (
    <main className="mx-auto max-w-xl px-6 py-10">
      <Link href="/" className="text-sm text-neutral-500 underline">
        ← Mes recettes
      </Link>

      <div className="mt-4 flex items-start justify-between">
        <h1 className="text-2xl font-bold">{recipe.name}</h1>
        <div className="flex items-center gap-3">
          <Link href={`/recipes/${id}/edit`} className="text-sm text-green-700 underline">
            Modifier
          </Link>
          <button onClick={handleDelete} className="text-sm text-red-600 underline">
            Supprimer
          </button>
        </div>
      </div>

      <p className="mt-2 text-sm text-neutral-500">
        {recipe.servings} portion{recipe.servings > 1 ? "s" : ""} ·{" "}
        {recipe.prep_time_minutes} min prépa · {recipe.cook_time_minutes} min
        cuisson
      </p>

      {recipeIngredients.length > 0 && (
        <div className="mt-6">
          <h2 className="mb-2 font-semibold">Ingrédients</h2>
          <ul className="flex flex-col gap-1">
            {recipeIngredients.map((row) => {
              const ingredient = row.ingredient_id
                ? ingredientById.get(row.ingredient_id)
                : null;
              const unit = row.unit_id ? unitById.get(row.unit_id) : null;
              return (
                <li key={row.id} className="text-sm">
                  {row.quantity} {unit?.short_label ?? ""}{" "}
                  {ingredient?.name ?? row.raw_name}
                </li>
              );
            })}
          </ul>

          {knownMacros.length > 0 && (
            <div className="mt-3 rounded-lg bg-neutral-50 px-3 py-2 text-sm text-neutral-600">
              <p>
                Total : {total.calories} kcal · {total.proteins}g prot · {total.carbs}g gluc ·{" "}
                {total.fat}g lip
              </p>
              <p>
                Par portion : {perServing.calories} kcal · {perServing.proteins}g prot ·{" "}
                {perServing.carbs}g gluc · {perServing.fat}g lip
              </p>
            </div>
          )}
        </div>
      )}

      {recipe.steps.length > 0 && (
        <div className="mt-6">
          <h2 className="mb-2 font-semibold">Étapes</h2>
          <ol className="flex flex-col gap-2">
            {recipe.steps.map((step, index) => (
              <li key={index} className="text-sm">
                <span className="font-medium">{index + 1}.</span> {step}
              </li>
            ))}
          </ol>
        </div>
      )}
    </main>
  );
}

export default function RecipePage() {
  return (
    <AuthGate>
      <RecipeDetail />
    </AuthGate>
  );
}
