"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AuthGate } from "@/components/AuthGate";
import { supabase } from "@/lib/supabase/client";
import type { Recipe } from "@/lib/supabase/types";

function RecipesList() {
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase
      .from("recipes")
      .select("*")
      .order("created_at", { ascending: false })
      .then(({ data }) => {
        setRecipes(data ?? []);
        setLoading(false);
      });
  }, []);

  return (
    <main className="mx-auto max-w-2xl px-6 py-10">
      <div className="mb-8 flex items-center justify-between">
        <h1 className="text-2xl font-bold">Mes recettes</h1>
        <div className="flex items-center gap-3">
          <Link
            href="/ingredients"
            className="text-sm text-neutral-500 underline"
          >
            Ingrédients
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

      {loading ? (
        <p className="text-sm text-neutral-500">Chargement...</p>
      ) : recipes.length === 0 ? (
        <p className="text-sm text-neutral-500">
          Aucune recette pour l&apos;instant.
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {recipes.map((recipe) => (
            <li key={recipe.id}>
              <Link
                href={`/recipes/${recipe.id}`}
                className="block rounded-xl border border-neutral-200 px-4 py-3 hover:bg-neutral-50"
              >
                <p className="font-medium">{recipe.name}</p>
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
