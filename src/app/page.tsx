"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AuthGate } from "@/components/AuthGate";
import { FocusedImage } from "@/components/FocusedImage";
import { supabase } from "@/lib/supabase/client";
import { useTags } from "@/components/TagPicker";
import {
  RecipeFilterPanel,
  emptyCharacteristicFilters,
  type CharacteristicFilters,
} from "@/components/RecipeFilterPanel";
import { computeCharacteristics } from "@/lib/characteristics";
import type { Ingredient, Recipe, RecipeIngredient, Unit } from "@/lib/supabase/types";

type SortOrder = "recentFirst" | "oldestFirst" | "alphabetical";

const SORT_LABELS: Record<SortOrder, string> = {
  recentFirst: "Plus récent",
  oldestFirst: "Plus ancien",
  alphabetical: "Alphabétique",
};

const SORT_STORAGE_KEY = "recipesSortOrder";

function RecipesList() {
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [recipeTagIdsById, setRecipeTagIdsById] = useState<Record<string, string[]>>({});
  const [recipeIngredientsById, setRecipeIngredientsById] = useState<
    Record<string, RecipeIngredient[]>
  >({});
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [sortOrder, setSortOrder] = useState<SortOrder>("recentFirst");
  const [typeDePlatIds, setTypeDePlatIds] = useState<Set<string>>(new Set());
  const [regimeIds, setRegimeIds] = useState<Set<string>>(new Set());
  const [characteristics, setCharacteristics] = useState<CharacteristicFilters>(
    emptyCharacteristicFilters
  );
  const tags = useTags();

  useEffect(() => {
    const stored = localStorage.getItem(SORT_STORAGE_KEY) as SortOrder | null;
    if (stored) setSortOrder(stored);
  }, []);

  function updateSortOrder(order: SortOrder) {
    setSortOrder(order);
    localStorage.setItem(SORT_STORAGE_KEY, order);
  }

  useEffect(() => {
    async function load() {
      const [
        { data: recipesData },
        { data: tagLinks },
        { data: ingredientLinks },
        { data: ingredientsData },
        { data: unitsData },
      ] = await Promise.all([
        supabase.from("recipes").select("*"),
        supabase.from("recipe_tags").select("recipe_id, tag_id"),
        supabase.from("recipe_ingredients").select("*"),
        supabase.from("ingredients").select("*"),
        supabase.from("units").select("*"),
      ]);

      setRecipes(recipesData ?? []);
      setIngredients(ingredientsData ?? []);
      setUnits(unitsData ?? []);

      const tagMap: Record<string, string[]> = {};
      for (const link of tagLinks ?? []) {
        if (!tagMap[link.recipe_id]) tagMap[link.recipe_id] = [];
        tagMap[link.recipe_id].push(link.tag_id);
      }
      setRecipeTagIdsById(tagMap);

      const ingredientMap: Record<string, RecipeIngredient[]> = {};
      for (const row of ingredientLinks ?? []) {
        if (!ingredientMap[row.recipe_id]) ingredientMap[row.recipe_id] = [];
        ingredientMap[row.recipe_id].push(row);
      }
      setRecipeIngredientsById(ingredientMap);

      setLoading(false);
    }
    load();
  }, []);

  const ingredientById = useMemo(() => new Map(ingredients.map((i) => [i.id, i])), [ingredients]);
  const unitById = useMemo(() => new Map(units.map((u) => [u.id, u])), [units]);

  const hasActiveFilters =
    typeDePlatIds.size > 0 ||
    regimeIds.size > 0 ||
    Object.values(characteristics).some(Boolean);

  const sortedRecipes = useMemo(() => {
    const copy = [...recipes];
    switch (sortOrder) {
      case "recentFirst":
        return copy.sort((a, b) => b.created_at.localeCompare(a.created_at));
      case "oldestFirst":
        return copy.sort((a, b) => a.created_at.localeCompare(b.created_at));
      case "alphabetical":
        return copy.sort((a, b) => a.name.localeCompare(b.name));
    }
  }, [recipes, sortOrder]);

  const filteredRecipes = useMemo(() => {
    return sortedRecipes.filter((recipe) => {
      if (favoritesOnly && !recipe.is_favorite) return false;
      if (search.trim() && !recipe.name.toLowerCase().includes(search.trim().toLowerCase())) {
        return false;
      }

      const recipeTagIds = recipeTagIdsById[recipe.id] ?? [];
      if (typeDePlatIds.size > 0 && ![...typeDePlatIds].some((id) => recipeTagIds.includes(id))) {
        return false;
      }
      if (regimeIds.size > 0 && ![...regimeIds].some((id) => recipeTagIds.includes(id))) {
        return false;
      }

      if (Object.values(characteristics).some(Boolean)) {
        const recipeIngredients = recipeIngredientsById[recipe.id] ?? [];
        const computed = computeCharacteristics(
          recipe,
          recipeIngredients,
          ingredientById,
          unitById
        );
        if (characteristics.sansCuisson && !computed.isSansCuisson) return false;
        if (characteristics.rapide && !computed.isRapide) return false;
        if (characteristics.peuDIngredients && !computed.hasPeuDIngredients) return false;
        if (characteristics.hyperproteine && !computed.isHyperproteine) return false;
      }

      return true;
    });
  }, [
    sortedRecipes,
    favoritesOnly,
    search,
    typeDePlatIds,
    regimeIds,
    characteristics,
    recipeTagIdsById,
    recipeIngredientsById,
    ingredientById,
    unitById,
  ]);

  function toggleInSet(set: Set<string>, id: string, setter: (s: Set<string>) => void) {
    const next = new Set(set);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setter(next);
  }

  return (
    <main className="mx-auto max-w-2xl px-6 py-10">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-y-3">
        <h1 className="text-2xl font-bold">Mes recettes</h1>
        <div className="flex flex-wrap items-center gap-3">
          <Link href="/shopping-list" className="text-sm text-neutral-500 underline">
            Liste de courses
          </Link>
          <Link href="/ingredients" className="text-sm text-neutral-500 underline">
            Ingrédients
          </Link>
          <Link href="/tags" className="text-sm text-neutral-500 underline">
            Tags
          </Link>
          <Link href="/materials" className="text-sm text-neutral-500 underline">
            Matériel
          </Link>
          <Link href="/settings" className="text-sm text-neutral-500 underline">
            Réglages
          </Link>
          <Link
            href="/recipes/new"
            className="rounded-lg bg-green-700 px-3 py-2 text-sm font-medium text-white"
          >
            Nouvelle recette
          </Link>
          <button
            onClick={() => supabase.auth.signOut()}
            className="text-sm text-neutral-500 underline"
          >
            Déconnexion
          </button>
        </div>
      </div>

      <div className="mb-6 flex flex-col gap-3">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Rechercher une recette..."
          className="rounded-lg border border-neutral-300 px-3 py-2"
        />

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setFavoritesOnly((v) => !v)}
            className={`rounded-full border px-3 py-1 text-sm ${
              favoritesOnly
                ? "border-green-700 bg-green-700 text-white"
                : "border-neutral-300 text-neutral-700"
            }`}
          >
            ★ Favoris
          </button>

          <button
            onClick={() => setShowFilters((v) => !v)}
            className={`rounded-full border px-3 py-1 text-sm ${
              hasActiveFilters
                ? "border-green-700 bg-green-700 text-white"
                : "border-neutral-300 text-neutral-700"
            }`}
          >
            Filtres{hasActiveFilters ? ` (${typeDePlatIds.size + regimeIds.size + Object.values(characteristics).filter(Boolean).length})` : ""}
          </button>

          <select
            value={sortOrder}
            onChange={(e) => updateSortOrder(e.target.value as SortOrder)}
            className="rounded-full border border-neutral-300 px-3 py-1 text-sm"
          >
            {(Object.keys(SORT_LABELS) as SortOrder[]).map((key) => (
              <option key={key} value={key}>
                {SORT_LABELS[key]}
              </option>
            ))}
          </select>
        </div>

        {showFilters && (
          <RecipeFilterPanel
            tags={tags}
            typeDePlatIds={typeDePlatIds}
            onToggleTypeDePlat={(id) => toggleInSet(typeDePlatIds, id, setTypeDePlatIds)}
            regimeIds={regimeIds}
            onToggleRegime={(id) => toggleInSet(regimeIds, id, setRegimeIds)}
            characteristics={characteristics}
            onToggleCharacteristic={(key) =>
              setCharacteristics((prev) => ({ ...prev, [key]: !prev[key] }))
            }
            onReset={() => {
              setTypeDePlatIds(new Set());
              setRegimeIds(new Set());
              setCharacteristics(emptyCharacteristicFilters);
            }}
          />
        )}
      </div>

      {loading ? (
        <p className="text-sm text-neutral-500">Chargement...</p>
      ) : filteredRecipes.length === 0 ? (
        <p className="text-sm text-neutral-500">Aucune recette ne correspond.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {filteredRecipes.map((recipe) => (
            <li key={recipe.id}>
              <Link
                href={`/recipes/${recipe.id}`}
                className="flex items-center gap-3 rounded-xl border border-neutral-200 px-4 py-3 hover:bg-neutral-50"
              >
                {recipe.photo_url && (
                  <FocusedImage
                    src={recipe.photo_url}
                    focusX={recipe.photo_focus_x}
                    focusY={recipe.photo_focus_y}
                    zoomScale={recipe.photo_zoom_scale}
                    className="h-14 w-14 shrink-0 rounded-lg"
                  />
                )}
                <div>
                  <p className="font-medium">
                    {recipe.is_favorite && "★ "}
                    {recipe.name}
                  </p>
                  <p className="text-sm text-neutral-500">
                    {recipe.servings} portion
                    {recipe.servings > 1 ? "s" : ""} · {recipe.prep_time_minutes}{" "}
                    min prépa
                  </p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}

export default function Home() {
  return (
    <AuthGate>
      <RecipesList />
    </AuthGate>
  );
}
