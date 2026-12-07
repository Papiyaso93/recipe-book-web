"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AuthGate } from "@/components/AuthGate";
import { supabase } from "@/lib/supabase/client";
import type { Ingredient } from "@/lib/supabase/types";

function IngredientsLibrary() {
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [loading, setLoading] = useState(true);

  const [name, setName] = useState("");
  const [calories, setCalories] = useState(0);
  const [proteins, setProteins] = useState(0);
  const [carbs, setCarbs] = useState(0);
  const [fat, setFat] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function loadIngredients() {
    const { data } = await supabase
      .from("ingredients")
      .select("*")
      .order("name", { ascending: true });
    setIngredients(data ?? []);
    setLoading(false);
  }

  useEffect(() => {
    loadIngredients();
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);

    const { error } = await supabase.from("ingredients").insert({
      name,
      calories_per_100g: calories,
      proteins_per_100g: proteins,
      carbs_per_100g: carbs,
      fat_per_100g: fat,
    });

    setSaving(false);

    if (error) {
      setError(error.message);
      return;
    }

    setName("");
    setCalories(0);
    setProteins(0);
    setCarbs(0);
    setFat(0);
    loadIngredients();
  }

  async function handleDelete(id: string) {
    if (!confirm("Supprimer cet ingrédient ?")) return;
    await supabase.from("ingredients").delete().eq("id", id);
    loadIngredients();
  }

  return (
    <main className="mx-auto max-w-2xl px-6 py-10">
      <Link href="/" className="text-sm text-neutral-500 underline">
        ← Mes recettes
      </Link>

      <h1 className="mt-4 mb-6 text-2xl font-bold">
        Bibliothèque d&apos;ingrédients
      </h1>

      <form
        onSubmit={handleSubmit}
        className="mb-8 flex flex-col gap-3 rounded-xl border border-neutral-200 p-4"
      >
        <label className="flex flex-col gap-1">
          <span className="text-sm font-medium">Nom</span>
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="rounded-lg border border-neutral-300 px-3 py-2"
          />
        </label>

        <p className="text-sm text-neutral-500">Valeurs pour 100g</p>
        <div className="flex gap-3">
          <label className="flex flex-1 flex-col gap-1">
            <span className="text-sm font-medium">Calories</span>
            <input
              type="number"
              step="0.1"
              value={calories}
              onChange={(e) => setCalories(Number(e.target.value))}
              className="rounded-lg border border-neutral-300 px-3 py-2"
            />
          </label>
          <label className="flex flex-1 flex-col gap-1">
            <span className="text-sm font-medium">Protéines (g)</span>
            <input
              type="number"
              step="0.1"
              value={proteins}
              onChange={(e) => setProteins(Number(e.target.value))}
              className="rounded-lg border border-neutral-300 px-3 py-2"
            />
          </label>
          <label className="flex flex-1 flex-col gap-1">
            <span className="text-sm font-medium">Glucides (g)</span>
            <input
              type="number"
              step="0.1"
              value={carbs}
              onChange={(e) => setCarbs(Number(e.target.value))}
              className="rounded-lg border border-neutral-300 px-3 py-2"
            />
          </label>
          <label className="flex flex-1 flex-col gap-1">
            <span className="text-sm font-medium">Lipides (g)</span>
            <input
              type="number"
              step="0.1"
              value={fat}
              onChange={(e) => setFat(Number(e.target.value))}
              className="rounded-lg border border-neutral-300 px-3 py-2"
            />
          </label>
        </div>

        {error && <p className="text-sm text-red-600">{error}</p>}

        <button
          type="submit"
          disabled={saving}
          className="self-start rounded-lg bg-green-700 px-3 py-2 text-sm font-medium text-white disabled:opacity-50"
        >
          {saving ? "Enregistrement..." : "Ajouter l'ingrédient"}
        </button>
      </form>

      {loading ? (
        <p className="text-sm text-neutral-500">Chargement...</p>
      ) : ingredients.length === 0 ? (
        <p className="text-sm text-neutral-500">Aucun ingrédient pour l&apos;instant.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {ingredients.map((ingredient) => (
            <li
              key={ingredient.id}
              className="flex items-center justify-between rounded-xl border border-neutral-200 px-4 py-3"
            >
              <div>
                <p className="font-medium">{ingredient.name}</p>
                <p className="text-sm text-neutral-500">
                  {ingredient.calories_per_100g} kcal · {ingredient.proteins_per_100g}g prot ·{" "}
                  {ingredient.carbs_per_100g}g gluc · {ingredient.fat_per_100g}g lip
                  {" "}(/100g)
                </p>
              </div>
              <button
                onClick={() => handleDelete(ingredient.id)}
                className="text-sm text-red-600 underline"
              >
                Supprimer
              </button>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}

export default function IngredientsPage() {
  return (
    <AuthGate>
      <IngredientsLibrary />
    </AuthGate>
  );
}
