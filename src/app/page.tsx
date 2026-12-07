"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AuthGate } from "@/components/AuthGate";
import { supabase } from "@/lib/supabase/client";
import { useTags } from "@/components/TagPicker";
import type { Recipe } from "@/lib/supabase/types";

function RecipesList() {
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [recipeTagIdsById, setRecipeTagIdsById] = useState<Record<string, string[]>>({});
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [selectedTagId, setSelectedTagId] = useState<string | null>(null);
  const tags = useTags();

  useEffect(() => {
    async function load() {
      const [{ data: recipesData }, { data: tagLinks }] = await Promise.all([
        supabase.from("recipes").select("*").order("created_at", { ascending: false }),
        supabase.from("recipe_tags").select("recipe_id, tag_id"),
      ]);

      setRecipes(recipesData ?? []);

      const map: Record<string, string[]> = {};
      for (const link of tagLinks ?? []) {
        if (!map[link.recipe_id]) map[link.recipe_id] = [];
        map[link.recipe_id].push(link.tag_id);
      }
      setRecipeTagIdsById(map);
      setLoading(false);
    }
    load();
  }, []);

  const filteredRecipes = useMemo(() => {
    return recipes.filter((recipe) => {
      if (favoritesOnly && !recipe.is_favorite) return false;
      if (selectedTagId && !(recipeTagIdsById[recipe.id] ?? []).includes(selectedTagId)) {
        return false;
      }
      if (search.trim() && !recipe.name.toLowerCase().includes(search.trim().toLowerCase())) {
        return false;
      }
      return true;
    });
  }, [recipes, favoritesOnly, selectedTagId, search, recipeTagIdsById]);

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
          {tags.map((tag) => (
            <button
              key={tag.id}
              onClick={() => setSelectedTagId(selectedTagId === tag.id ? null : tag.id)}
              className={`rounded-full border px-3 py-1 text-sm ${
                selectedTagId === tag.id
                  ? "border-green-700 bg-green-700 text-white"
                  : "border-neutral-300 text-neutral-700"
              }`}
            >
              {tag.name}
            </button>
          ))}
        </div>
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
                className="block rounded-xl border border-neutral-200 px-4 py-3 hover:bg-neutral-50"
              >
                <p className="font-medium">
                  {recipe.is_favorite && "★ "}
                  {recipe.name}
                </p>
                <p className="text-sm text-neutral-500">
                  {recipe.servings} portion
                  {recipe.servings > 1 ? "s" : ""} · {recipe.prep_time_minutes}{" "}
                  min prépa
                </p>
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
