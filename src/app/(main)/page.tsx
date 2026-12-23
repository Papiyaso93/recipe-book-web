"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { FocusedImage } from "@/components/FocusedImage";
import { CreateRecipeModal } from "@/components/CreateRecipeModal";
import { Toast } from "@/components/Toast";
import { supabase } from "@/lib/supabase/client";
import { useTags } from "@/components/TagPicker";
import { useClickOutside } from "@/lib/useClickOutside";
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
  ComfortableViewIcon,
  CompactViewIcon,
  DisplayOptionsIcon,
  EmptyLibraryIcon,
  FilterIcon,
  CaloriesIcon,
  HeartIcon,
  LargeViewIcon,
  NoResultsIcon,
  PlaceholderIcon,
  SearchIcon,
  ServingsIcon,
} from "@/components/icons";
import { gramsFor, macrosForGrams, sumMacros, divideMacros } from "@/lib/nutrition";
import type { Ingredient, Recipe, RecipeIngredient, Unit } from "@/lib/supabase/types";

type SortOrder = "recentFirst" | "oldestFirst" | "alphabetical";

const SORT_LABELS: Record<SortOrder, string> = {
  recentFirst: "Plus récent",
  oldestFirst: "Plus ancien",
  alphabetical: "Alphabétique",
};

const SORT_STORAGE_KEY = "recipesSortOrder";

type Density = "compact" | "comfortable" | "large";

const DENSITY_OPTIONS: { value: Density; label: string; icon: typeof CompactViewIcon }[] = [
  { value: "compact", label: "Compact", icon: CompactViewIcon },
  { value: "comfortable", label: "Confortable", icon: ComfortableViewIcon },
  { value: "large", label: "Large", icon: LargeViewIcon },
];

const DENSITY_STORAGE_KEY = "recipesDensity";

function EmptyState({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon: typeof NoResultsIcon;
  title: string;
  description: string;
  action?: { label: string; onClick: () => void };
}) {
  return (
    <div className="flex flex-col items-center gap-3 py-16 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-full bg-accent/10">
        <Icon className="h-7 w-7 text-accent" />
      </div>
      <div className="flex flex-col gap-1">
        <p className="text-[15px] font-bold text-ink">{title}</p>
        <p className="text-sm text-ink-muted">{description}</p>
      </div>
      {action && (
        <button
          onClick={action.onClick}
          className="mt-1 rounded-[9px] border border-border bg-surface px-3.5 py-2 text-[13px] font-semibold text-ink hover:bg-background"
        >
          {action.label}
        </button>
      )}
    </div>
  );
}

function RecipesList() {
  const router = useRouter();
  const searchParams = useSearchParams();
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
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [sortOrder, setSortOrder] = useState<SortOrder>("recentFirst");
  const [density, setDensity] = useState<Density>("comfortable");
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showDisplayOptions, setShowDisplayOptions] = useState(false);
  const displayOptionsRef = useRef<HTMLDivElement>(null);

  useClickOutside(displayOptionsRef, () => setShowDisplayOptions(false), showDisplayOptions);
  const [typeDePlatIds, setTypeDePlatIds] = useState<Set<string>>(new Set());
  const [regimeIds, setRegimeIds] = useState<Set<string>>(new Set());
  const [characteristics, setCharacteristics] = useState<CharacteristicFilters>(
    emptyCharacteristicFilters
  );
  const tags = useTags();

  useEffect(() => {
    if (searchParams.get("deleted")) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setToastMessage("Recette supprimée");
      router.replace("/");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  useEffect(() => {
    const stored = localStorage.getItem(SORT_STORAGE_KEY) as SortOrder | null;
    if (stored) setSortOrder(stored);
    const storedDensity = localStorage.getItem(DENSITY_STORAGE_KEY) as Density | null;
    if (storedDensity) setDensity(storedDensity);
  }, []);

  function updateSortOrder(order: SortOrder) {
    setSortOrder(order);
    localStorage.setItem(SORT_STORAGE_KEY, order);
  }

  function updateDensity(value: Density) {
    setDensity(value);
    localStorage.setItem(DENSITY_STORAGE_KEY, value);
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
  const tagById = useMemo(() => new Map(tags.map((t) => [t.id, t])), [tags]);

  function caloriesPerServingLabel(recipe: Recipe): string {
    const rows = recipeIngredientsById[recipe.id] ?? [];
    const macros = rows.flatMap((row) => {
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
    <main className="relative mx-auto min-h-screen max-w-4xl px-8 py-10">
      <div className="mb-5">
        <h1 className="text-[26px] font-bold text-ink">Recettes</h1>
      </div>

      <div className="mb-5 flex flex-col gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[220px] flex-1">
            <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher une recette"
              className="w-full rounded-[11px] border border-border bg-surface py-2.5 pl-9 pr-3.5 text-sm text-ink outline-none placeholder:text-ink-muted focus:border-accent"
            />
          </div>

          <button
            onClick={() => setShowFilters((v) => !v)}
            className={`flex items-center gap-1.5 rounded-[9px] border px-3 py-2 text-[13px] font-semibold transition-colors ${
              hasActiveFilters
                ? "border-transparent bg-accent text-white"
                : showFilters
                  ? "border-accent bg-accent/10 text-accent"
                  : "border-border bg-surface text-ink hover:bg-background"
            }`}
          >
            <FilterIcon className="h-[15px] w-[15px]" />
            Filtrer
            {hasActiveFilters && (
              <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-white/25 px-1 text-[11px]">
                {typeDePlatIds.size + regimeIds.size + Object.values(characteristics).filter(Boolean).length}
              </span>
            )}
          </button>

          <button
            onClick={() => setFavoritesOnly((v) => !v)}
            aria-label="Favoris"
            aria-pressed={favoritesOnly}
            className={`flex h-[38px] w-[38px] flex-shrink-0 items-center justify-center rounded-[9px] border transition-colors ${
              favoritesOnly
                ? "border-transparent bg-accent text-white"
                : "border-border bg-surface text-ink hover:bg-background"
            }`}
          >
            <HeartIcon className={`h-4 w-4 ${favoritesOnly ? "fill-current" : ""}`} />
          </button>

          <div className="relative" ref={displayOptionsRef}>
            <button
              onClick={() => setShowDisplayOptions((v) => !v)}
              className={`flex items-center gap-1.5 rounded-[9px] border px-3 py-2 text-[13px] font-semibold transition-colors ${
                showDisplayOptions
                  ? "border-accent bg-accent/10 text-accent"
                  : "border-border bg-surface text-ink hover:bg-background"
              }`}
            >
              <DisplayOptionsIcon className="h-[15px] w-[15px]" />
              Affichage
            </button>

            {showDisplayOptions && (
              <div className="absolute right-0 top-[calc(100%+6px)] z-10 w-[220px] rounded-xl border border-border bg-surface p-3 shadow-[0_8px_24px_rgba(44,44,42,0.12)]">
                <p className="mb-1 text-xs font-semibold text-ink">Trier par</p>
                <div className="mb-3 flex flex-col gap-0.5">
                  {(Object.keys(SORT_LABELS) as SortOrder[]).map((key) => (
                    <button
                      key={key}
                      onClick={() => updateSortOrder(key)}
                      className={`flex items-center justify-between rounded-[7px] px-2 py-1.5 text-left text-[13px] ${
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

                <div className="mb-3 h-px bg-border" />

                <p className="mb-1.5 text-xs font-semibold text-ink">Densité</p>
                <div className="flex items-center gap-1">
                  {DENSITY_OPTIONS.map(({ value, label, icon: Icon }) => (
                    <button
                      key={value}
                      onClick={() => updateDensity(value)}
                      aria-label={label}
                      aria-pressed={density === value}
                      className={`flex h-8 flex-1 items-center justify-center rounded-[7px] transition-colors ${
                        density === value
                          ? "bg-accent text-white"
                          : "border border-border text-ink-muted hover:bg-background"
                      }`}
                    >
                      <Icon className="h-[15px] w-[15px]" />
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <button
            onClick={() => setShowCreateModal(true)}
            className="flex items-center gap-1.5 rounded-[9px] bg-accent px-3.5 py-2 text-[13px] font-semibold text-white hover:bg-accent/90"
          >
            <AddIcon className="h-[15px] w-[15px]" />
            Nouvelle recette
          </button>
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
        <p className="text-sm text-ink-muted">Chargement...</p>
      ) : filteredRecipes.length === 0 ? (
        recipes.length === 0 ? (
          <EmptyState
            icon={EmptyLibraryIcon}
            title="Aucune recette pour l'instant"
            description="Ajoutez votre première recette pour commencer votre livre de cuisine."
          />
        ) : (
          <EmptyState
            icon={NoResultsIcon}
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
        <div
          className={`grid gap-3 pb-20 ${
            density === "compact"
              ? "grid-cols-3 sm:grid-cols-4"
              : density === "large"
                ? "grid-cols-1 sm:grid-cols-2"
                : "grid-cols-2 sm:grid-cols-3"
          }`}
        >
          {filteredRecipes.map((recipe) => {
            const recipeTagNames = (recipeTagIdsById[recipe.id] ?? [])
              .map((id) => tagById.get(id)?.name)
              .filter((name): name is string => Boolean(name));

            return (
              <Link
                key={recipe.id}
                href={`/recipes/${recipe.id}`}
                className={`group flex flex-col rounded-2xl border border-border bg-surface shadow-[0_1px_2px_rgba(44,44,42,0.04)] transition-all duration-150 hover:-translate-y-0.5 hover:border-transparent hover:shadow-[0_8px_20px_rgba(44,44,42,0.1)] ${
                  density === "compact" ? "gap-1.5 p-2" : density === "large" ? "gap-3 p-4" : "gap-2.5 p-3"
                }`}
              >
                <div
                  className={`relative w-full overflow-hidden rounded-xl bg-accent/10 ${
                    density === "compact" ? "aspect-square" : density === "large" ? "aspect-video" : "aspect-[4/3]"
                  }`}
                >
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
                      <PlaceholderIcon
                        className={`text-accent/70 ${density === "compact" ? "h-6 w-6" : "h-8 w-8"}`}
                      />
                    </div>
                  )}
                  {recipe.is_favorite && (
                    <span className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-white/90 shadow-sm">
                      <HeartIcon className="h-[15px] w-[15px] fill-accent text-accent" />
                    </span>
                  )}
                </div>

                <p
                  className={`leading-snug text-ink ${
                    density === "compact"
                      ? "line-clamp-2 min-h-[2.2em] text-[13px] font-semibold"
                      : density === "large"
                        ? "text-[17px] font-semibold"
                        : "line-clamp-2 min-h-[2.6em] text-[15px] font-semibold"
                  }`}
                >
                  {recipe.name}
                </p>

                {density !== "compact" && (
                  <div className="flex items-center gap-3 text-xs text-ink-muted">
                    <span className="flex items-center gap-1">
                      <ClockIcon className="h-3.5 w-3.5" />
                      {recipe.prep_time_minutes + recipe.cook_time_minutes} min
                    </span>
                    <span className="flex items-center gap-1">
                      <CaloriesIcon className="h-3.5 w-3.5 text-[color:var(--color-calorie)]" />
                      {caloriesPerServingLabel(recipe)}
                    </span>
                    {density === "large" && (
                      <span className="flex items-center gap-1">
                        <ServingsIcon className="h-3.5 w-3.5" />
                        {recipe.servings} pers.
                      </span>
                    )}
                  </div>
                )}

                {density === "large" && recipeTagNames.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {recipeTagNames.slice(0, 2).map((name) => (
                      <span
                        key={name}
                        className="rounded-full bg-background px-2.5 py-1 text-[11px] font-medium text-ink-muted"
                      >
                        {name}
                      </span>
                    ))}
                  </div>
                )}
              </Link>
            );
          })}
        </div>
      )}

      {showCreateModal && <CreateRecipeModal onClose={() => setShowCreateModal(false)} />}

      <Toast message={toastMessage} onHide={() => setToastMessage(null)} />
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
