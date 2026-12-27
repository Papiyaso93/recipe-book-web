"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { FocusedImage } from "@/components/FocusedImage";
import { CreateRecipeModal } from "@/components/CreateRecipeModal";
import { Toast } from "@/components/Toast";
import { EmptyState } from "@/components/EmptyState";
import { Button } from "@/components/Button";
import { supabase } from "@/lib/supabase/client";
import { useSession } from "@/lib/supabase/useSession";
import { useTagCategories, useTags } from "@/components/TagPicker";
import { Dropdown } from "@/components/Dropdown";
import {
  RecipeFilterPanel,
  emptyCharacteristicFilters,
  type CharacteristicFilters,
} from "@/components/RecipeFilterPanel";
import { computeCharacteristics } from "@/lib/characteristics";
import {
  AddIcon,
  CheckIcon,
  ClockIcon,
  DisplayOptionsIcon,
  FilterIcon,
  CaloriesIcon,
  HeartIcon,
  PlaceholderIcon,
  SearchIcon,
} from "@/components/icons";
import {
  gramsFor,
  macrosForGrams,
  resolveIngredientsNutrition,
  sumMacros,
  divideMacros,
} from "@/lib/nutrition";
import type {
  DeletedRecipeSnapshot,
  Ingredient,
  Recipe,
  RecipeIngredient,
  Unit,
} from "@/lib/supabase/types";

type SortOrder = "recentFirst" | "oldestFirst" | "alphabetical";

const SORT_LABELS: Record<SortOrder, string> = {
  recentFirst: "Plus récent",
  oldestFirst: "Plus ancien",
  alphabetical: "Alphabétique",
};

const SORT_STORAGE_KEY = "recipesSortOrder";

function RecipesList() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { session } = useSession();
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [recipeTagIdsById, setRecipeTagIdsById] = useState<Record<string, string[]>>({});
  const [recipeIngredientsById, setRecipeIngredientsById] = useState<
    Record<string, RecipeIngredient[]>
  >({});
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [isMobileSearchOpen, setIsMobileSearchOpen] = useState(false);
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [sortOrder, setSortOrder] = useState<SortOrder>("recentFirst");
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [typeDePlatIds, setTypeDePlatIds] = useState<Set<string>>(new Set());
  const [regimeIds, setRegimeIds] = useState<Set<string>>(new Set());
  const [characteristics, setCharacteristics] = useState<CharacteristicFilters>(
    emptyCharacteristicFilters
  );
  const [tags] = useTags();
  const [tagCategories] = useTagCategories();

  const [undoAction, setUndoAction] = useState<(() => void) | null>(null);

  useEffect(() => {
    const deletedId = searchParams.get("deleted");
    if (deletedId) {
      const raw = sessionStorage.getItem(`deletedRecipe:${deletedId}`);
      sessionStorage.removeItem(`deletedRecipe:${deletedId}`);
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setToastMessage("Recette supprimée");
      if (raw) {
        const snapshot = JSON.parse(raw) as DeletedRecipeSnapshot;
        setUndoAction(() => () => restoreRecipe(snapshot));
      }
      router.replace("/");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  async function restoreRecipe(snapshot: DeletedRecipeSnapshot) {
    const { error } = await supabase.from("recipes").insert(snapshot.recipe);
    if (error) {
      setToastMessage("Échec de la restauration");
      return;
    }
    if (snapshot.ingredients.length) {
      await supabase.from("recipe_ingredients").insert(snapshot.ingredients);
    }
    if (snapshot.tags.length) {
      await supabase.from("recipe_tags").insert(snapshot.tags);
    }
    if (snapshot.materials.length) {
      await supabase.from("recipe_materials").insert(snapshot.materials);
    }
    if (snapshot.notes.length) {
      await supabase.from("notes").insert(snapshot.notes);
    }
    await loadData();
    setToastMessage("Recette restaurée");
  }

  useEffect(() => {
    const stored = localStorage.getItem(SORT_STORAGE_KEY) as SortOrder | null;
    if (stored) setSortOrder(stored);
  }, []);

  function updateSortOrder(order: SortOrder) {
    setSortOrder(order);
    localStorage.setItem(SORT_STORAGE_KEY, order);
  }

  async function toggleFavorite(e: React.MouseEvent, recipe: Recipe) {
    e.preventDefault();
    e.stopPropagation();
    const nextFavorite = !recipe.is_favorite;
    await supabase
      .from("recipes")
      .update({
        is_favorite: nextFavorite,
        favorited_at: nextFavorite ? new Date().toISOString() : null,
      })
      .eq("id", recipe.id);
    setRecipes((prev) =>
      prev.map((r) => (r.id === recipe.id ? { ...r, is_favorite: nextFavorite } : r))
    );
    setToastMessage(nextFavorite ? "Ajouté aux favoris" : "Retiré des favoris");
  }

  async function loadData() {
    if (!session) return;
    const [
      { data: recipesData },
      { data: tagLinks },
      { data: ingredientLinks },
      { data: ingredientsData },
      { data: unitsData },
    ] = await Promise.all([
      supabase.from("recipes").select("*").eq("owner_id", session.user.id),
      supabase.from("recipe_tags").select("recipe_id, tag_id"),
      supabase.from("recipe_ingredients").select("*"),
      supabase.from("ingredients").select("*"),
      supabase.from("units").select("*"),
    ]);

    setRecipes(recipesData ?? []);
    setIngredients(resolveIngredientsNutrition(ingredientsData ?? []));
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

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session]);

  const ingredientById = useMemo(() => new Map(ingredients.map((i) => [i.id, i])), [ingredients]);
  const unitById = useMemo(() => new Map(units.map((u) => [u.id, u])), [units]);

  function caloriesPerServingLabel(recipe: Recipe): string {
    const rows = recipeIngredientsById[recipe.id] ?? [];
    const macros = rows.flatMap((row) => {
      if (row.excluded_from_calories) return [];
      const ingredient = row.ingredient_id ? ingredientById.get(row.ingredient_id) ?? null : null;
      const unit = row.unit_id ? unitById.get(row.unit_id) ?? null : null;
      const grams = ingredient ? gramsFor(row.quantity, unit, ingredient) : null;
      return ingredient && grams != null ? [macrosForGrams(ingredient, grams)] : [];
    });
    const perServing = divideMacros(sumMacros(macros), recipe.servings || 1);
    return `${Math.round(perServing.calories)} kcal`;
  }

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
    <main className="relative mx-auto min-h-dvh max-w-4xl px-8 py-10">
      <div className="mb-5">
        <h1 className="text-display">Recettes</h1>
      </div>

      <div className="mb-5 flex flex-col gap-2.5">
        <div className="hidden flex-wrap items-center gap-2 md:flex">
          <div className="relative min-w-[220px] flex-1">
            <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher une recette"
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
                {typeDePlatIds.size + regimeIds.size + Object.values(characteristics).filter(Boolean).length}
              </span>
            )}
          </button>

          <button
            onClick={() => setFavoritesOnly((v) => !v)}
            aria-label="Favoris"
            aria-pressed={favoritesOnly}
            className={`flex h-[38px] w-[38px] flex-shrink-0 items-center justify-center rounded-xl border transition-colors ${
              favoritesOnly
                ? "border-accent bg-accent/10 text-accent"
                : "border-border bg-surface text-ink hover:bg-background"
            }`}
          >
            <HeartIcon className={`h-4 w-4 ${favoritesOnly ? "fill-current" : ""}`} />
          </button>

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
                <DisplayOptionsIcon className="h-4 w-4" />
                Trier
              </button>
            )}
            panelClassName="right-0 top-[calc(100%+6px)] w-[220px] p-3"
          >
            {() => (
              <div className="flex flex-col gap-0.5">
                {(Object.keys(SORT_LABELS) as SortOrder[]).map((key) => (
                  <button
                    key={key}
                    onClick={() => updateSortOrder(key)}
                    className={`flex items-center justify-between rounded-md px-2 py-1.5 text-left text-[13px] ${
                      sortOrder === key
                        ? "bg-accent/10 font-semibold text-accent"
                        : "text-ink hover:bg-background"
                    }`}
                  >
                    {SORT_LABELS[key]}
                    {sortOrder === key && <CheckIcon className="h-3.5 w-3.5" />}
                  </button>
                ))}
              </div>
            )}
          </Dropdown>

          <div className="hidden md:block">
            <Button variant="primary" onClick={() => setShowCreateModal(true)}>
              <AddIcon className="h-4 w-4" />
              Nouvelle recette
            </Button>
          </div>
        </div>

        <div className="flex items-center gap-2 md:hidden">
          {isMobileSearchOpen ? (
            <>
              <div className="relative flex-1">
                <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
                <input
                  autoFocus
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Rechercher une recette"
                  className="w-full rounded-xl border border-accent bg-surface py-2.5 pl-9 pr-3.5 text-sm text-ink outline-none placeholder:text-ink-muted"
                />
              </div>
              <button
                onClick={() => {
                  setIsMobileSearchOpen(false);
                  setSearch("");
                }}
                className="flex-shrink-0 text-[13px] font-semibold text-accent"
              >
                Annuler
              </button>
            </>
          ) : (
            <>
              <button
                onClick={() => setIsMobileSearchOpen(true)}
                aria-label="Rechercher une recette"
                className="flex h-[38px] w-[38px] flex-shrink-0 items-center justify-center rounded-xl border border-border bg-surface text-ink hover:bg-background"
              >
                <SearchIcon className="h-4 w-4" />
              </button>

              <button
                onClick={() => setShowFilters((v) => !v)}
                className={`flex items-center gap-1.5 rounded-xl border px-3 py-2 text-[13px] font-semibold transition-colors ${
                  hasActiveFilters || favoritesOnly || showFilters
                    ? "border-accent bg-accent/10 text-accent"
                    : "border-border bg-surface text-ink hover:bg-background"
                }`}
              >
                <FilterIcon className="h-4 w-4" />
                Filtres
                {(hasActiveFilters || favoritesOnly) && (
                  <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[11px] text-white">
                    {typeDePlatIds.size +
                      regimeIds.size +
                      Object.values(characteristics).filter(Boolean).length +
                      (favoritesOnly ? 1 : 0)}
                  </span>
                )}
              </button>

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
                    <DisplayOptionsIcon className="h-4 w-4" />
                    Trier
                  </button>
                )}
                panelClassName="right-0 top-[calc(100%+6px)] w-[220px] p-3"
              >
                {() => (
                  <div className="flex flex-col gap-0.5">
                    {(Object.keys(SORT_LABELS) as SortOrder[]).map((key) => (
                      <button
                        key={key}
                        onClick={() => updateSortOrder(key)}
                        className={`flex items-center justify-between rounded-md px-2 py-1.5 text-left text-[13px] ${
                          sortOrder === key
                            ? "bg-accent/10 font-semibold text-accent"
                            : "text-ink hover:bg-background"
                        }`}
                      >
                        {SORT_LABELS[key]}
                        {sortOrder === key && <CheckIcon className="h-3.5 w-3.5" />}
                      </button>
                    ))}
                  </div>
                )}
              </Dropdown>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => setShowCreateModal(true)}
          aria-label="Nouvelle recette"
          className="fixed bottom-20 right-4 z-30 flex h-12 w-12 items-center justify-center rounded-full bg-accent text-white shadow-[0_4px_16px_rgba(44,44,42,0.2)] md:hidden"
        >
          <AddIcon className="h-5 w-5" />
        </button>

        {showFilters && (
          <RecipeFilterPanel
            tags={tags}
            categories={tagCategories}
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
            favoritesOnly={favoritesOnly}
            onToggleFavoritesOnly={() => setFavoritesOnly((v) => !v)}
          />
        )}
      </div>

      {loading ? (
        <p className="text-sm text-ink-muted">Chargement...</p>
      ) : filteredRecipes.length === 0 ? (
        recipes.length === 0 && !search.trim() && !favoritesOnly && !hasActiveFilters ? (
          <EmptyState
            illustration="/illustrations/empty-recipes.svg"
            title="Rien à cuisiner pour l'instant"
            description="Ajoute ta première recette pour commencer."
            action={{
              label: "Créer ma première recette",
              onClick: () => setShowCreateModal(true),
            }}
          />
        ) : (
          <EmptyState
            illustration="/illustrations/no-results.svg"
            title="Aucune recette ne correspond"
            description="Essayez d'autres mots-clés ou ajustez vos filtres."
            action={{
              label: "Réinitialiser les filtres",
              onClick: () => {
                setSearch("");
                setFavoritesOnly(false);
                setTypeDePlatIds(new Set());
                setRegimeIds(new Set());
                setCharacteristics(emptyCharacteristicFilters);
              },
            }}
          />
        )
      ) : (
        <div className="grid grid-cols-2 gap-3 pb-20 sm:grid-cols-3">
          {filteredRecipes.map((recipe) => {
            return (
              <Link
                key={recipe.id}
                href={`/recipes/${recipe.id}`}
                className="group flex flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-[0_1px_2px_rgba(44,44,42,0.04)] transition-all duration-150 hover:-translate-y-0.5 hover:border-transparent hover:shadow-[0_8px_20px_rgba(44,44,42,0.1)]"
              >
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-accent/10">
                  {recipe.photo_url ? (
                    <FocusedImage
                      src={recipe.photo_url}
                      focusX={recipe.photo_focus_x}
                      focusY={recipe.photo_focus_y}
                      zoomScale={recipe.photo_zoom_scale}
                      className="h-full w-full transition-transform duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center">
                      <PlaceholderIcon className="h-8 w-8 text-accent/70" />
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={(e) => toggleFavorite(e, recipe)}
                    aria-label={recipe.is_favorite ? "Retirer des favoris" : "Ajouter aux favoris"}
                    className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-white/90 shadow-sm transition-transform hover:scale-110"
                  >
                    <HeartIcon
                      className={`h-4 w-4 ${
                        recipe.is_favorite ? "fill-accent text-accent" : "text-ink-muted"
                      }`}
                    />
                  </button>
                  <div className="absolute bottom-2 left-2 flex items-center gap-1.5">
                    <span className="flex items-center gap-1 rounded-full bg-black/50 px-2 py-1 text-[11px] font-semibold text-white backdrop-blur-[2px]">
                      <ClockIcon className="h-3 w-3" />
                      {recipe.prep_time_minutes + recipe.cook_time_minutes} min
                    </span>
                    <span className="flex items-center gap-1 rounded-full bg-black/50 px-2 py-1 text-[11px] font-semibold text-white backdrop-blur-[2px]">
                      <CaloriesIcon className="h-3 w-3" />
                      {caloriesPerServingLabel(recipe)}
                    </span>
                  </div>
                </div>

                <div className="flex flex-col gap-1.5 p-3">
                  <p className="line-clamp-2 min-h-[2.6em] text-[15px] font-semibold leading-snug text-ink">
                    {recipe.name}
                  </p>
                </div>
              </Link>
            );
          })}
        </div>
      )}

      {showCreateModal && <CreateRecipeModal onClose={() => setShowCreateModal(false)} />}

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

export default function Home() {
  return (
    <Suspense fallback={null}>
      <RecipesList />
    </Suspense>
  );
}
