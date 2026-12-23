"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import type { Ingredient, ShoppingListItem, Unit } from "@/lib/supabase/types";
import { Toast } from "@/components/Toast";

function ShoppingList() {
  const [items, setItems] = useState<ShoppingListItem[]>([]);
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);
  const [loading, setLoading] = useState(true);
  const [newItem, setNewItem] = useState("");
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  async function loadItems() {
    const { data } = await supabase
      .from("shopping_list_items")
      .select("*")
      .order("created_at", { ascending: true });
    setItems(data ?? []);
    setLoading(false);
  }

  useEffect(() => {
    loadItems();
    supabase
      .from("ingredients")
      .select("*")
      .then(({ data }) => setIngredients(data ?? []));
    supabase
      .from("units")
      .select("*")
      .then(({ data }) => setUnits(data ?? []));
  }, []);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!newItem.trim()) return;
    await supabase.from("shopping_list_items").insert({ raw_name: newItem.trim() });
    setNewItem("");
    loadItems();
    setToastMessage("Ajouté à la liste de courses");
  }

  async function handleToggle(item: ShoppingListItem) {
    await supabase
      .from("shopping_list_items")
      .update({ is_checked: !item.is_checked })
      .eq("id", item.id);
    setItems((prev) =>
      prev.map((i) => (i.id === item.id ? { ...i, is_checked: !i.is_checked } : i))
    );
  }

  async function handleDelete(id: string) {
    await supabase.from("shopping_list_items").delete().eq("id", id);
    loadItems();
    setToastMessage("Article supprimé");
  }

  async function handleClearChecked() {
    await supabase.from("shopping_list_items").delete().eq("is_checked", true);
    loadItems();
    setToastMessage("Articles cochés supprimés");
  }

  const ingredientById = new Map(ingredients.map((i) => [i.id, i]));
  const unitById = new Map(units.map((u) => [u.id, u]));

  function labelFor(item: ShoppingListItem) {
    const ingredient = item.ingredient_id ? ingredientById.get(item.ingredient_id) : null;
    const unit = item.unit_id ? unitById.get(item.unit_id) : null;
    const name = ingredient?.name ?? item.raw_name ?? "";
    if (item.quantity == null) return name;
    return `${item.quantity} ${unit?.short_label ?? ""} ${name}`.trim();
  }

  const hasChecked = items.some((i) => i.is_checked);

  return (
    <main className="mx-auto max-w-4xl px-8 py-10">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold">Liste de courses</h1>
        {hasChecked && (
          <button onClick={handleClearChecked} className="text-sm text-red-600 underline">
            Vider les cochés
          </button>
        )}
      </div>

      <form onSubmit={handleAdd} className="mb-6 flex gap-2">
        <input
          value={newItem}
          onChange={(e) => setNewItem(e.target.value)}
          placeholder="Ajouter un article..."
          className="flex-1 rounded-lg border border-neutral-300 px-3 py-2"
        />
        <button
          type="submit"
          className="rounded-lg bg-green-700 px-3 py-2 text-sm font-medium text-white"
        >
          Ajouter
        </button>
      </form>

      {loading ? (
        <p className="text-sm text-neutral-500">Chargement...</p>
      ) : items.length === 0 ? (
        <p className="text-sm text-neutral-500">Liste vide.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {items.map((item) => (
            <li
              key={item.id}
              className="flex items-center justify-between gap-2 rounded-lg border border-neutral-200 px-3 py-2"
            >
              <label className="flex flex-1 items-center gap-2">
                <input
                  type="checkbox"
                  checked={item.is_checked}
                  onChange={() => handleToggle(item)}
                />
                <span className={item.is_checked ? "text-neutral-400 line-through" : ""}>
                  {labelFor(item)}
                </span>
              </label>
              <button
                onClick={() => handleDelete(item.id)}
                className="text-red-600"
                aria-label="Supprimer l'article"
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}

      <Toast message={toastMessage} onHide={() => setToastMessage(null)} />
    </main>
  );
}

export default function ShoppingListPage() {
  return <ShoppingList />;
}
