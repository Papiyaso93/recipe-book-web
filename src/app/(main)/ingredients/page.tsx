"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import { useSession } from "@/lib/supabase/useSession";
import { useProfile } from "@/lib/supabase/useProfile";
import type { Ingredient, IngredientGroup } from "@/lib/supabase/types";
import { resolveIngredientsNutrition } from "@/lib/nutrition";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { IngredientDialog } from "@/components/IngredientDialog";
import { Toast } from "@/components/Toast";
import { useClickOutside } from "@/lib/useClickOutside";
import {
  AddIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  DeleteIcon,
  EditIcon,
  FilterIcon,
  MoreIcon,
  SearchIcon,
} from "@/components/icons";
import { Button } from "@/components/Button";
import { EmptyState } from "@/components/EmptyState";

const OWN_LABEL = "Personnel";
const DEFAULT_GROUP_NAME = "Autres ingrédients";

type SortKey = "name" | "group" | "calories" | "proteins" | "carbs" | "fat";
type SortDir = "asc" | "desc";

function SortableHeader({
  label,
  sortKey,
  currentKey,
  dir,
  onSort,
  align = "left",
  className = "",
}: {
  label: string;
  sortKey: SortKey;
  currentKey: SortKey;
  dir: SortDir;
  onSort: (key: SortKey) => void;
  align?: "left" | "right";
  className?: string;
}) {
  const active = sortKey === currentKey;
  return (
    <th className={`bg-ink/[0.03] px-4 py-2.5 text-xs font-semibold text-ink ${className}`}>
      <button
        type="button"
        onClick={() => onSort(sortKey)}
        className={`flex w-full items-center gap-1 ${align === "right" ? "justify-end" : "justify-start"} ${
          active ? "text-ink" : "text-ink-muted hover:text-ink"
        }`}
      >
        <span>{label}</span>
        {active &&
          (dir === "asc" ? (
            <ChevronUpIcon className="h-3 w-3 shrink-0" />
          ) : (
            <ChevronDownIcon className="h-3 w-3 shrink-0" />
          ))}
      </button>
    </th>
  );
}

function RowActionsMenu({
  ingredientName,
  onEdit,
  onDelete,
}: {
  ingredientName: string;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  useClickOutside(containerRef, () => setOpen(false), open);

  return (
    <div ref={containerRef} className="relative inline-block">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={`Actions pour ${ingredientName}`}
        className="flex h-7 w-7 items-center justify-center rounded-md text-ink-muted hover:bg-background"
      >
        <MoreIcon className="h-4 w-4" />
      </button>
      {open && (
        <div className="absolute right-0 top-8 z-10 w-36 rounded-lg border border-border bg-surface p-1 shadow-[0_8px_24px_rgba(44,44,42,0.12)]">
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              onEdit();
            }}
            className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm text-ink hover:bg-background"
          >
            <EditIcon className="h-4 w-4" />
            Modifier
          </button>
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              onDelete();
            }}
            className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm text-danger hover:bg-background"
          >
            <DeleteIcon className="h-4 w-4" />
            Supprimer
          </button>
        </div>
      )}
    </div>
  );
}

function IngredientsLibrary() {
  const { session } = useSession();
  const { profile } = useProfile(session);
  const [rawIngredients, setRawIngredients] = useState<Ingredient[]>([]);
  const [groups, setGroups] = useState<IngredientGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [groupFilter, setGroupFilter] = useState<Set<string>>(new Set());
  const [ownOnly, setOwnOnly] = useState(false);
  const [sortKey, setSortKey] = useState<SortKey>("name");
  const [sortDir, setSortDir] = useState<SortDir>("asc");
  const [showFilters, setShowFilters] = useState(false);
  const [showDialog, setShowDialog] = useState(false);
  const [editingIngredient, setEditingIngredient] = useState<Ingredient | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Ingredient | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [undoAction, setUndoAction] = useState<(() => void) | null>(null);

  async function loadData() {
    const [{ data: ingredientsData }, { data: groupsData }] = await Promise.all([
      supabase.from("ingredients").select("*").order("name", { ascending: true }),
      supabase.from("ingredient_groups").select("*").order("name", { ascending: true }),
    ]);
    setRawIngredients(ingredientsData ?? []);
    setGroups(groupsData ?? []);
    setLoading(false);
  }

  useEffect(() => {
    loadData();
  }, []);

  const ingredients = useMemo(() => resolveIngredientsNutrition(rawIngredients), [rawIngredients]);
  const groupById = useMemo(() => new Map(groups.map((g) => [g.id, g])), [groups]);
  const defaultGroupId = groups.find((g) => g.name === DEFAULT_GROUP_NAME)?.id ?? "";
  const hasOwnIngredients = !!profile && ingredients.some((i) => i.owner_id === profile.id);
  const hasActiveFilters = groupFilter.size > 0 || ownOnly;

  const filteredIngredients = ingredients.filter((ingredient) => {
    if (groupFilter.size > 0 && !(ingredient.group_id && groupFilter.has(ingredient.group_id))) return false;
    if (ownOnly && !(profile && ingredient.owner_id === profile.id)) return false;
    if (search.trim() && !ingredient.name.toLowerCase().includes(search.trim().toLowerCase())) return false;
    return true;
  });

  const sortedIngredients = [...filteredIngredients].sort((a, b) => {
    const factor = sortDir === "asc" ? 1 : -1;
    switch (sortKey) {
      case "group": {
        const nameA = a.group_id ? (groupById.get(a.group_id)?.name ?? "") : "";
        const nameB = b.group_id ? (groupById.get(b.group_id)?.name ?? "") : "";
        return nameA.localeCompare(nameB) * factor;
      }
      case "calories":
        return (a.calories_per_100g - b.calories_per_100g) * factor;
      case "proteins":
        return (a.proteins_per_100g - b.proteins_per_100g) * factor;
      case "carbs":
        return (a.carbs_per_100g - b.carbs_per_100g) * factor;
      case "fat":
        return (a.fat_per_100g - b.fat_per_100g) * factor;
      default:
        return a.name.localeCompare(b.name) * factor;
    }
  });

  function toggleGroupFilter(id: string) {
    const next = new Set(groupFilter);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setGroupFilter(next);
  }

  function toggleSort(key: SortKey) {
    if (sortKey === key) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir("asc");
    }
  }

  async function handleDelete(id: string) {
    const ingredient = rawIngredients.find((i) => i.id === id);
    if (!ingredient) return;
    const [{ data: linkedRecipeIngredients }, { data: linkedShoppingListItems }] = await Promise.all([
      supabase.from("recipe_ingredients").select("id").eq("ingredient_id", id),
      supabase.from("shopping_list_items").select("id").eq("ingredient_id", id),
    ]);
    await supabase.from("ingredients").delete().eq("id", id);
    setPendingDelete(null);
    loadData();
    setToastMessage("Ingrédient supprimé");
    setUndoAction(() => () =>
      restoreIngredient(
        ingredient,
        (linkedRecipeIngredients ?? []).map((r) => r.id),
        (linkedShoppingListItems ?? []).map((r) => r.id)
      )
    );
  }

  async function restoreIngredient(
    ingredient: Ingredient,
    recipeIngredientIds: string[],
    shoppingListItemIds: string[]
  ) {
    await supabase.from("ingredients").insert(ingredient);
    if (recipeIngredientIds.length) {
      await supabase
        .from("recipe_ingredients")
        .update({ ingredient_id: ingredient.id })
        .in("id", recipeIngredientIds);
    }
    if (shoppingListItemIds.length) {
      await supabase
        .from("shopping_list_items")
        .update({ ingredient_id: ingredient.id })
        .in("id", shoppingListItemIds);
    }
    loadData();
    setToastMessage("Ingrédient restauré");
  }

  return (
    <main className="mx-auto max-w-4xl px-8 py-10">
      <div className="mb-5">
        <h1 className="text-display">Ingrédients</h1>
      </div>

      <div className="mb-5 flex flex-col gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[220px] flex-1">
            <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher un ingrédient"
              className="w-full rounded-xl border border-border bg-surface py-2.5 pl-9 pr-3.5 text-sm text-ink outline-none placeholder:text-ink-muted focus:border-accent"
            />
          </div>

          <button
            onClick={() => setShowFilters((v) => !v)}
            className={`flex items-center gap-1.5 rounded-xl border px-3 py-2 text-[13px] font-semibold transition-colors ${
              hasActiveFilters || showFilters
                ? "border-accent bg-accent/10 text-accent"
                : "border-border bg-surface text-ink hover:bg-background"
            }`}
          >
            <FilterIcon className="h-4 w-4" />
            Filtres
            {hasActiveFilters && (
              <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[11px] text-white">
                {groupFilter.size + (ownOnly ? 1 : 0)}
              </span>
            )}
          </button>

          <Button
            variant="primary"
            onClick={() => {
              setEditingIngredient(null);
              setShowDialog(true);
            }}
          >
            <AddIcon className="h-4 w-4" />
            Ajouter un ingrédient
          </Button>
        </div>

        {showFilters && (
          <div className="relative flex flex-col gap-4 rounded-2xl border border-border bg-surface p-4 shadow-[0_1px_2px_rgba(44,44,42,0.04)]">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  setGroupFilter(new Set());
                  setOwnOnly(false);
                }}
                className="absolute right-4 top-4 text-[13px] font-medium text-danger hover:underline"
              >
                Réinitialiser
              </button>
            )}

            {hasOwnIngredients && (
              <div>
                <p className="mb-2 text-xs font-semibold text-ink">Origine</p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setOwnOnly((v) => !v)}
                    className={`rounded-full border px-3 py-1.5 text-[13px] font-medium transition-colors ${
                      ownOnly
                        ? "border-transparent bg-accent text-white"
                        : "border-border text-ink hover:bg-background"
                    }`}
                  >
                    Mes ingrédients
                  </button>
                </div>
              </div>
            )}

            <div>
              <p className="mb-2 text-xs font-semibold text-ink">Catégorie</p>
              <div className="flex flex-wrap gap-2">
                {groups.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => toggleGroupFilter(g.id)}
                    className={`rounded-full border px-3 py-1.5 text-[13px] font-medium transition-colors ${
                      groupFilter.has(g.id)
                        ? "border-transparent bg-accent text-white"
                        : "border-border text-ink hover:bg-background"
                    }`}
                  >
                    {g.name}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {loading ? (
        <p className="text-caption">Chargement...</p>
      ) : filteredIngredients.length === 0 ? (
        <EmptyState
          illustration="/illustrations/no-results.svg"
          title="Aucun résultat"
          description="Aucun ingrédient ne correspond à ta recherche."
          action={
            hasActiveFilters || search
              ? {
                  label: "Réinitialiser les filtres",
                  onClick: () => {
                    setGroupFilter(new Set());
                    setOwnOnly(false);
                    setSearch("");
                  },
                }
              : undefined
          }
        />
      ) : (
        <div className="rounded-2xl border border-border bg-surface">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-border">
                <SortableHeader
                  label="Nom"
                  sortKey="name"
                  currentKey={sortKey}
                  dir={sortDir}
                  onSort={toggleSort}
                  className="rounded-tl-2xl"
                />
                <SortableHeader
                  label="Catégorie"
                  sortKey="group"
                  currentKey={sortKey}
                  dir={sortDir}
                  onSort={toggleSort}
                />
                <SortableHeader
                  label="Calories"
                  sortKey="calories"
                  currentKey={sortKey}
                  dir={sortDir}
                  onSort={toggleSort}
                  align="right"
                />
                <SortableHeader
                  label="Protéines"
                  sortKey="proteins"
                  currentKey={sortKey}
                  dir={sortDir}
                  onSort={toggleSort}
                  align="right"
                />
                <SortableHeader
                  label="Glucides"
                  sortKey="carbs"
                  currentKey={sortKey}
                  dir={sortDir}
                  onSort={toggleSort}
                  align="right"
                />
                <SortableHeader
                  label="Lipides"
                  sortKey="fat"
                  currentKey={sortKey}
                  dir={sortDir}
                  onSort={toggleSort}
                  align="right"
                />
                <th className="rounded-tr-2xl bg-ink/[0.03] px-4 py-2.5" />
              </tr>
            </thead>
            <tbody>
              {sortedIngredients.map((ingredient, index) => {
                const isMine = !!profile && ingredient.owner_id === profile.id;
                return (
                  <tr key={ingredient.id} className={index > 0 ? "border-t border-background" : ""}>
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-2">
                        <span className="text-ink">{ingredient.name}</span>
                        {isMine && (
                          <span className="shrink-0 rounded-full bg-secondary/10 px-2 py-0.5 text-[11px] font-semibold text-secondary-tint">
                            {OWN_LABEL}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-2.5">
                      {ingredient.group_id && groupById.get(ingredient.group_id) ? (
                        <span className="rounded-full bg-secondary/10 px-2.5 py-1 text-[11px] font-semibold text-secondary-tint">
                          {groupById.get(ingredient.group_id)?.name}
                        </span>
                      ) : (
                        ""
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-right text-ink">{ingredient.calories_per_100g}</td>
                    <td className="px-4 py-2.5 text-right text-ink">{ingredient.proteins_per_100g}</td>
                    <td className="px-4 py-2.5 text-right text-ink">{ingredient.carbs_per_100g}</td>
                    <td className="px-4 py-2.5 text-right text-ink">{ingredient.fat_per_100g}</td>
                    <td className="px-4 py-2.5 text-right">
                      {isMine && (
                        <RowActionsMenu
                          ingredientName={ingredient.name}
                          onEdit={() => {
                            setEditingIngredient(ingredient);
                            setShowDialog(true);
                          }}
                          onDelete={() => setPendingDelete(ingredient)}
                        />
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {showDialog && profile && (
        <IngredientDialog
          editing={editingIngredient}
          ownerId={profile.id}
          groups={groups}
          ingredients={ingredients}
          defaultGroupId={defaultGroupId}
          onClose={() => setShowDialog(false)}
          onSaved={(message) => {
            loadData();
            setToastMessage(message);
          }}
        />
      )}

      {pendingDelete && (
        <ConfirmDialog
          title={`Supprimer "${pendingDelete.name}" ?`}
          description="Cette action est irréversible."
          confirmLabel="Supprimer"
          cancelLabel="Annuler"
          onConfirm={() => handleDelete(pendingDelete.id)}
          onCancel={() => setPendingDelete(null)}
        />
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

export default function IngredientsPage() {
  return <IngredientsLibrary />;
}
