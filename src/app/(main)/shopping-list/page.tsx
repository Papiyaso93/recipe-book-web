"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase/client";
import { Toast } from "@/components/Toast";
import { EmptyState } from "@/components/EmptyState";
import { Dropdown } from "@/components/Dropdown";
import { ModalBackdrop } from "@/components/ModalBackdrop";
import {
  CheckIcon,
  ChevronDownIcon,
  DeleteIcon,
  GroupByIcon,
  RecipesIcon,
} from "@/components/icons";
import type {
  Ingredient,
  IngredientGroup,
  Recipe,
  RecipeIngredient,
  ShoppingListItem,
  Unit,
} from "@/lib/supabase/types";

type Grouping = "category" | "recipe";

const GROUPING_LABELS: Record<Grouping, string> = {
  category: "Catégorie",
  recipe: "Recette",
};

const GROUPING_STORAGE_KEY = "shoppingListGrouping";
const OTHER_GROUP_LABEL = "Autres ingrédients";
const DELETED_RECIPE_LABEL = "Recette supprimée";

interface Aggregate {
  key: string;
  items: ShoppingListItem[];
  name: string;
  totalQuantity: number | null;
  unitLabel: string;
  isChecked: boolean;
}

function aggregateKey(item: ShoppingListItem): string {
  return `${item.ingredient_id ?? `raw:${item.raw_name}`}__${item.unit_id ?? ""}`;
}

function ShoppingList() {
  const router = useRouter();
  const [items, setItems] = useState<ShoppingListItem[]>([]);
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);
  const [groups, setGroups] = useState<IngredientGroup[]>([]);
  const [recipeIngredients, setRecipeIngredients] = useState<
    Pick<RecipeIngredient, "id" | "recipe_id">[]
  >([]);
  const [recipes, setRecipes] = useState<Pick<Recipe, "id" | "name">[]>([]);
  const [loading, setLoading] = useState(true);
  const [grouping, setGrouping] = useState<Grouping>("category");
  const [showDisplaySheet, setShowDisplaySheet] = useState(false);
  const [expandedKeys, setExpandedKeys] = useState<Set<string>>(new Set());
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [undoAction, setUndoAction] = useState<(() => void) | null>(null);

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
    Promise.all([
      supabase.from("ingredients").select("*"),
      supabase.from("units").select("*"),
      supabase.from("ingredient_groups").select("*"),
      supabase.from("recipe_ingredients").select("id, recipe_id"),
      supabase.from("recipes").select("id, name"),
    ]).then(([ingredientsRes, unitsRes, groupsRes, recipeIngredientsRes, recipesRes]) => {
      setIngredients(ingredientsRes.data ?? []);
      setUnits(unitsRes.data ?? []);
      setGroups(groupsRes.data ?? []);
      setRecipeIngredients(recipeIngredientsRes.data ?? []);
      setRecipes(recipesRes.data ?? []);
    });
    const stored = localStorage.getItem(GROUPING_STORAGE_KEY) as Grouping | null;
    if (stored) setGrouping(stored);
  }, []);

  function updateGrouping(next: Grouping) {
    setGrouping(next);
    localStorage.setItem(GROUPING_STORAGE_KEY, next);
  }

  const ingredientById = useMemo(() => new Map(ingredients.map((i) => [i.id, i])), [ingredients]);
  const unitById = useMemo(() => new Map(units.map((u) => [u.id, u])), [units]);
  const groupById = useMemo(() => new Map(groups.map((g) => [g.id, g])), [groups]);
  const recipeIdByRecipeIngredientId = useMemo(
    () => new Map(recipeIngredients.map((ri) => [ri.id, ri.recipe_id])),
    [recipeIngredients]
  );
  const recipeNameById = useMemo(() => new Map(recipes.map((r) => [r.id, r.name])), [recipes]);

  function itemName(item: ShoppingListItem): string {
    const ingredient = item.ingredient_id ? ingredientById.get(item.ingredient_id) : undefined;
    return ingredient?.name ?? item.raw_name ?? "Ingrédient supprimé";
  }

  function quantityLabel(item: ShoppingListItem): string {
    const unit = item.unit_id ? unitById.get(item.unit_id) : undefined;
    const qty = item.quantity != null ? Math.round(item.quantity) : "";
    return `${qty} ${unit?.short_label ?? ""}`.trim();
  }

  function recipeNameForItem(item: ShoppingListItem): string {
    if (item.recipe_id) {
      return recipeNameById.get(item.recipe_id) ?? DELETED_RECIPE_LABEL;
    }
    if (!item.recipe_ingredient_id) return DELETED_RECIPE_LABEL;
    const recipeId = recipeIdByRecipeIngredientId.get(item.recipe_ingredient_id);
    if (!recipeId) return DELETED_RECIPE_LABEL;
    return recipeNameById.get(recipeId) ?? DELETED_RECIPE_LABEL;
  }

  const aggregates: Aggregate[] = useMemo(() => {
    const buckets = new Map<string, ShoppingListItem[]>();
    for (const item of items) {
      const key = aggregateKey(item);
      const bucket = buckets.get(key);
      if (bucket) bucket.push(item);
      else buckets.set(key, [item]);
    }
    return [...buckets.entries()]
      .map(([key, lines]) => {
        const unit = lines[0].unit_id ? unitById.get(lines[0].unit_id) : undefined;
        const hasQuantity = lines.every((l) => l.quantity != null);
        return {
          key,
          items: lines,
          name: itemName(lines[0]),
          totalQuantity: hasQuantity
            ? lines.reduce((sum, l) => sum + (l.quantity ?? 0), 0)
            : null,
          unitLabel: unit?.short_label ?? "",
          isChecked: lines.every((l) => l.is_checked),
        };
      })
      .sort((a, b) => a.name.localeCompare(b.name, "fr"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, ingredientById, unitById]);

  const categorySections = useMemo(() => {
    const buckets = new Map<string, Aggregate[]>();
    for (const agg of aggregates) {
      const firstItem = agg.items[0];
      const ingredient = firstItem.ingredient_id ? ingredientById.get(firstItem.ingredient_id) : undefined;
      const groupName = ingredient?.group_id
        ? groupById.get(ingredient.group_id)?.name ?? OTHER_GROUP_LABEL
        : OTHER_GROUP_LABEL;
      const bucket = buckets.get(groupName);
      if (bucket) bucket.push(agg);
      else buckets.set(groupName, [agg]);
    }
    return [...buckets.entries()]
      .map(([category, categoryAggregates]) => ({ category, aggregates: categoryAggregates }))
      .sort((a, b) => a.category.localeCompare(b.category, "fr"));
  }, [aggregates, ingredientById, groupById]);

  const recipeSections = useMemo(() => {
    const buckets = new Map<string, ShoppingListItem[]>();
    for (const item of items) {
      const name = recipeNameForItem(item);
      const bucket = buckets.get(name);
      if (bucket) bucket.push(item);
      else buckets.set(name, [item]);
    }
    return [...buckets.entries()]
      .map(([recipeName, lines]) => ({
        recipeName,
        lines: [...lines].sort((a, b) => itemName(a).localeCompare(itemName(b), "fr")),
      }))
      .sort((a, b) => a.recipeName.localeCompare(b.recipeName, "fr"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, recipeIdByRecipeIngredientId, recipeNameById, ingredientById]);

  function toggleExpanded(key: string) {
    setExpandedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  async function toggleAggregateChecked(agg: Aggregate) {
    const newValue = !agg.isChecked;
    const ids = agg.items.map((i) => i.id);
    const { error } = await supabase.from("shopping_list_items").update({ is_checked: newValue }).in("id", ids);
    if (error) {
      setToastMessage("Échec de la mise à jour");
      return;
    }
    setItems((prev) => prev.map((i) => (ids.includes(i.id) ? { ...i, is_checked: newValue } : i)));
  }

  async function toggleItemChecked(item: ShoppingListItem) {
    const { error } = await supabase
      .from("shopping_list_items")
      .update({ is_checked: !item.is_checked })
      .eq("id", item.id);
    if (error) {
      setToastMessage("Échec de la mise à jour");
      return;
    }
    setItems((prev) =>
      prev.map((i) => (i.id === item.id ? { ...i, is_checked: !i.is_checked } : i))
    );
  }

  async function restoreItems(snapshot: ShoppingListItem[]) {
    const restored = snapshot.map((item) => {
      const { id, ...rest } = item;
      void id;
      return rest;
    });
    const { data, error } = await supabase.from("shopping_list_items").insert(restored).select();
    if (error) {
      setToastMessage("Échec de la restauration");
      return;
    }
    setItems((prev) => [...prev, ...(data ?? [])]);
  }

  async function removeAggregate(agg: Aggregate) {
    const snapshot = agg.items;
    const ids = snapshot.map((i) => i.id);
    const { error } = await supabase.from("shopping_list_items").delete().in("id", ids);
    if (error) {
      setToastMessage("Échec de la suppression");
      return;
    }
    setItems((prev) => prev.filter((i) => !ids.includes(i.id)));
    setUndoAction(() => () => restoreItems(snapshot));
    setToastMessage("Article supprimé");
  }

  async function removeItem(item: ShoppingListItem) {
    const { error } = await supabase.from("shopping_list_items").delete().eq("id", item.id);
    if (error) {
      setToastMessage("Échec de la suppression");
      return;
    }
    setItems((prev) => prev.filter((i) => i.id !== item.id));
    setUndoAction(() => () => restoreItems([item]));
    setToastMessage("Article supprimé");
  }

  async function handleClearAll() {
    const snapshot = items;
    const ids = items.map((i) => i.id);
    if (ids.length === 0) return;
    const { error } = await supabase.from("shopping_list_items").delete().in("id", ids);
    if (error) {
      setToastMessage("Échec de la suppression");
      return;
    }
    setItems([]);
    setToastMessage("Liste de courses vidée");
    setUndoAction(() => () => restoreItems(snapshot));
  }

  return (
    <main className="mx-auto max-w-4xl px-4 py-10 md:px-8">
      <h1 className="mb-1 text-display">Liste de courses</h1>

      {!loading && items.length > 0 && (
        <>
          <p className="mb-2 text-sm text-ink-muted">
            {items.filter((i) => i.is_checked).length} sur {items.length} achetés
          </p>
          <div className="mb-6 h-1.5 w-full overflow-hidden rounded-full bg-border">
            <div
              className="h-full rounded-full bg-accent transition-all"
              style={{
                width: `${(items.filter((i) => i.is_checked).length / items.length) * 100}%`,
              }}
            />
          </div>
        </>
      )}

      {!loading && items.length > 0 && (
        <div className="mb-4 flex items-center justify-between">
          <button
            onClick={() => setShowDisplaySheet(true)}
            className="flex items-center gap-1.5 rounded-xl border border-border bg-surface px-3 py-2 text-[13px] font-semibold text-ink transition-colors hover:bg-background md:hidden"
          >
            <GroupByIcon className="h-4 w-4" />
            Affichage
          </button>

          <div className="hidden md:block">
            <Dropdown
              trigger={({ open, toggle }) => (
                <button
                  onClick={toggle}
                  className={`flex items-center gap-1.5 rounded-xl border px-3 py-2 text-[13px] font-semibold transition-colors ${
                    open
                      ? "border-accent bg-accent/10 text-accent"
                      : "border-border bg-surface text-ink hover:bg-background"
                  }`}
                >
                  <GroupByIcon className="h-4 w-4" />
                  Affichage
                </button>
              )}
              panelClassName="left-0 top-[calc(100%+6px)] w-[200px] p-3"
            >
              {() => (
                <>
                  <p className="mb-1 text-xs font-semibold text-ink">Grouper par</p>
                  <div className="flex flex-col gap-0.5">
                    {(Object.keys(GROUPING_LABELS) as Grouping[]).map((key) => (
                      <button
                        key={key}
                        onClick={() => updateGrouping(key)}
                        className={`flex items-center justify-between rounded-md px-2 py-1.5 text-left text-[13px] ${
                          grouping === key
                            ? "bg-accent/10 font-semibold text-accent"
                            : "text-ink hover:bg-background"
                        }`}
                      >
                        {GROUPING_LABELS[key]}
                        {grouping === key && <CheckIcon className="h-3.5 w-3.5" />}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </Dropdown>
          </div>

          {showDisplaySheet && (
            <ModalBackdrop onClose={() => setShowDisplaySheet(false)} maxWidth="max-w-sm">
              <p className="mb-3 text-h2">Grouper par</p>
              <div className="flex flex-col gap-0.5">
                {(Object.keys(GROUPING_LABELS) as Grouping[]).map((key) => (
                  <button
                    key={key}
                    onClick={() => {
                      updateGrouping(key);
                      setShowDisplaySheet(false);
                    }}
                    className={`flex items-center justify-between rounded-xl px-3 py-2.5 text-left text-sm ${
                      grouping === key
                        ? "bg-accent/10 font-semibold text-accent"
                        : "text-ink hover:bg-background"
                    }`}
                  >
                    {GROUPING_LABELS[key]}
                    {grouping === key && <CheckIcon className="h-4 w-4" />}
                  </button>
                ))}
              </div>
            </ModalBackdrop>
          )}

          <button
            onClick={handleClearAll}
            className="flex items-center gap-1.5 text-sm text-danger"
          >
            <DeleteIcon className="h-3.5 w-3.5" />
            Vider la liste
          </button>
        </div>
      )}

      {loading ? (
        <p className="text-caption">Chargement...</p>
      ) : items.length === 0 ? (
        <EmptyState
          illustration="/illustrations/empty-shopping-list.svg"
          title="Ta liste est vide"
          description="Ouvre une recette et ajoute ses ingrédients en un clic pour les retrouver ici."
          action={{ label: "Voir mes recettes", onClick: () => router.push("/") }}
        />
      ) : grouping === "category" ? (
        <div className="flex flex-col gap-4">
          {categorySections.map((section) => (
            <div
              key={section.category}
              className="rounded-2xl border border-border bg-surface px-4 py-3.5"
            >
              <p className="mb-2 text-xs font-bold uppercase tracking-wide text-accent">
                {section.category}
              </p>
              <div className="flex flex-col">
                {section.aggregates.map((agg, index) => (
                  <div
                    key={agg.key}
                    className={index > 0 ? "border-t border-background" : undefined}
                  >
                    <div className="flex items-center gap-3 py-2.5">
                      <Checkbox checked={agg.isChecked} onClick={() => toggleAggregateChecked(agg)} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <p
                            className={`text-sm ${
                              agg.isChecked ? "text-ink-muted line-through" : "text-ink"
                            }`}
                          >
                            {agg.name}
                            {agg.totalQuantity != null && (
                              <span> — {Math.round(agg.totalQuantity)} {agg.unitLabel}</span>
                            )}
                          </p>
                          {agg.items.length > 1 && (
                            <button
                              onClick={() => toggleExpanded(agg.key)}
                              aria-label="Voir le détail"
                              className="flex h-5 w-5 shrink-0 items-center justify-center"
                            >
                              <ChevronDownIcon
                                className={`h-3.5 w-3.5 text-accent transition-transform ${
                                  expandedKeys.has(agg.key) ? "rotate-180" : ""
                                }`}
                              />
                            </button>
                          )}
                        </div>
                        {agg.items.length === 1 && (
                          <p className="flex items-center gap-1 text-xs text-ink-muted">
                            <RecipesIcon className="h-3 w-3" />
                            {recipeNameForItem(agg.items[0])}
                          </p>
                        )}
                      </div>
                      <button
                        onClick={() => removeAggregate(agg)}
                        aria-label="Supprimer l'article"
                        className="shrink-0 text-ink-muted/60 hover:text-danger"
                      >
                        <DeleteIcon className="h-4 w-4" />
                      </button>
                    </div>
                    {agg.items.length > 1 && expandedKeys.has(agg.key) && (
                      <div className="mb-2.5 ml-9 flex flex-col gap-1.5">
                        {agg.items.map((line) => (
                          <div
                            key={line.id}
                            className="flex w-full items-center justify-between gap-2 rounded-lg bg-background py-2 pl-2.5 pr-4"
                          >
                            <p className="flex items-center gap-1.5 text-xs text-ink">
                              <RecipesIcon className="h-3 w-3 text-ink-muted" />
                              {recipeNameForItem(line)} — <span className="font-semibold">{quantityLabel(line)}</span>
                            </p>
                            <button
                              onClick={() => removeItem(line)}
                              aria-label="Retirer cette ligne"
                              className="shrink-0 text-ink-muted/60 hover:text-danger"
                            >
                              <DeleteIcon className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {recipeSections.map((section) => (
            <div
              key={section.recipeName}
              className="rounded-2xl border border-border bg-surface px-4 py-3.5"
            >
              <p className="mb-2 text-xs font-bold uppercase tracking-wide text-accent">
                {section.recipeName}
              </p>
              <div className="flex flex-col">
                {section.lines.map((item, index) => (
                  <div
                    key={item.id}
                    className={`flex items-center gap-3 py-2.5 ${
                      index > 0 ? "border-t border-background" : ""
                    }`}
                  >
                    <Checkbox checked={item.is_checked} onClick={() => toggleItemChecked(item)} />
                    <p
                      className={`flex-1 text-sm ${
                        item.is_checked ? "text-ink-muted line-through" : "text-ink"
                      }`}
                    >
                      {itemName(item)} — {quantityLabel(item)}
                    </p>
                    <button
                      onClick={() => removeItem(item)}
                      aria-label="Supprimer l'article"
                      className="shrink-0 text-ink-muted/60 hover:text-danger"
                    >
                      <DeleteIcon className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      <Toast
        message={toastMessage}
        onHide={() => {
          setToastMessage(null);
          setUndoAction(null);
        }}
        duration={undoAction ? 5000 : undefined}
        actionLabel={undoAction ? "Annuler" : undefined}
        onAction={undoAction ?? undefined}
      />
    </main>
  );
}

function Checkbox({ checked, onClick }: { checked: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      aria-label={checked ? "Décocher" : "Cocher"}
      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-[5px] border ${
        checked ? "border-accent bg-accent" : "border-border bg-transparent"
      }`}
    >
      {checked && <CheckIcon className="h-3 w-3 text-white" />}
    </button>
  );
}

export default function ShoppingListPage() {
  return <ShoppingList />;
}
