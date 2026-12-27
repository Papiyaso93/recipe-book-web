"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useParams } from "next/navigation";
import { FocusedImage } from "@/components/FocusedImage";
import { EmptyState } from "@/components/EmptyState";
import { supabase } from "@/lib/supabase/client";
import { useSession } from "@/lib/supabase/useSession";
import { useClickOutside } from "@/lib/useClickOutside";
import { gramsFor, macrosForGrams, resolveIngredientsNutrition, sumMacros, divideMacros } from "@/lib/nutrition";
import { computeCharacteristics } from "@/lib/characteristics";
import {
  RecipeFilterPanel,
  emptyCharacteristicFilters,
  type CharacteristicFilters,
} from "@/components/RecipeFilterPanel";
import { useTagCategories, useTags } from "@/components/TagPicker";
import {
  BackIcon,
  CaloriesIcon,
  CheckIcon,
  ClockIcon,
  DisplayOptionsIcon,
  EmptyLibraryIcon,
  FilterIcon,
  PlaceholderIcon,
  SearchIcon,
} from "@/components/icons";
import type { Ingredient, Profile, Recipe, RecipeIngredient, Unit } from "@/lib/supabase/types";

type SortOrder = "recentFirst" | "oldestFirst" | "alphabetical";

const SORT_LABELS: Record<SortOrder, string> = {
  recentFirst: "Plus récentes",
  oldestFirst: "Plus anciennes",
  alphabetical: "Ordre alphabétique",
};

function FriendRecipes() {
  const { id: friendId } = useParams<{ id: string }>();
  const { session } = useSession();
  const myId = session?.user.id;

  const [isFriend, setIsFriend] = useState<boolean | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [recipeTagIdsById, setRecipeTagIdsById] = useState<Record<string, string[]>>({});
  const [recipeIngredientsById, setRecipeIngredientsById] = useState<Record<string, RecipeIngredient[]>>({});
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [showFilters, setShowFilters] = useState(false);
  const [showDisplayOptions, setShowDisplayOptions] = useState(false);
  const [sortOrder, setSortOrder] = useState<SortOrder>("recentFirst");
  const [typeDePlatIds, setTypeDePlatIds] = useState<Set<string>>(new Set());
  const [regimeIds, setRegimeIds] = useState<Set<string>>(new Set());
  const [characteristics, setCharacteristics] = useState<CharacteristicFilters>(
    emptyCharacteristicFilters
  );
  const [tags] = useTags();
  const [tagCategories] = useTagCategories();
  const displayOptionsRef = useRef<HTMLDivElement>(null);
  useClickOutside(displayOptionsRef, () => setShowDisplayOptions(false), showDisplayOptions);

  useEffect(() => {
    if (!myId || !friendId) return;

    async function load() {
      const { data: friendship } = await supabase
        .from("friendships")
        .select("*")
        .eq("status", "accepted")
        .or(
          `and(requester_id.eq.${myId},addressee_id.eq.${friendId}),and(requester_id.eq.${friendId},addressee_id.eq.${myId})`
        )
        .maybeSingle();

      if (!friendship) {
        setIsFriend(false);
        setLoading(false);
        return;
      }
      setIsFriend(true);

      const [{ data: profileData }, { data: recipesData }, { data: unitsData }] = await Promise.all([
        supabase.from("profiles").select("*").eq("id", friendId).single(),
        supabase.from("recipes").select("*").eq("owner_id", friendId),
        supabase.from("units").select("*"),
      ]);

      setProfile(profileData);
      setRecipes(recipesData ?? []);
      setUnits(unitsData ?? []);

      const recipeIds = (recipesData ?? []).map((r) => r.id);
      if (recipeIds.length > 0) {
        const [{ data: ingredientLinks }, { data: ingredientsData }, { data: tagLinks }] =
          await Promise.all([
            supabase.from("recipe_ingredients").select("*").in("recipe_id", recipeIds),
            supabase.from("ingredients").select("*"),
            supabase.from("recipe_tags").select("recipe_id, tag_id").in("recipe_id", recipeIds),
          ]);
        const map: Record<string, RecipeIngredient[]> = {};
        for (const row of ingredientLinks ?? []) {
          if (!map[row.recipe_id]) map[row.recipe_id] = [];
          map[row.recipe_id].push(row);
        }
        setRecipeIngredientsById(map);
        setIngredients(resolveIngredientsNutrition(ingredientsData ?? []));

        const tagMap: Record<string, string[]> = {};
        for (const link of tagLinks ?? []) {
          if (!tagMap[link.recipe_id]) tagMap[link.recipe_id] = [];
          tagMap[link.recipe_id].push(link.tag_id);
        }
        setRecipeTagIdsById(tagMap);
      }

      setLoading(false);
    }
    load();
  }, [myId, friendId]);

  const ingredientById = useMemo(() => new Map(ingredients.map((i) => [i.id, i])), [ingredients]);
  const unitById = useMemo(() => new Map(units.map((u) => [u.id, u])), [units]);

  const hasActiveFilters =
    typeDePlatIds.size > 0 || regimeIds.size > 0 || Object.values(characteristics).some(Boolean);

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
    const query = search.trim().toLowerCase();
    return sortedRecipes.filter((recipe) => {
      if (query && !recipe.name.toLowerCase().includes(query)) return false;

      const recipeTagIds = recipeTagIdsById[recipe.id] ?? [];
      if (typeDePlatIds.size > 0 && ![...typeDePlatIds].some((id) => recipeTagIds.includes(id))) {
        return false;
      }
      if (regimeIds.size > 0 && ![...regimeIds].some((id) => recipeTagIds.includes(id))) {
        return false;
      }

      if (Object.values(characteristics).some(Boolean)) {
        const recipeIngredients = recipeIngredientsById[recipe.id] ?? [];
        const computed = computeCharacteristics(recipe, recipeIngredients, ingredientById, unitById);
        if (characteristics.sansCuisson && !computed.isSansCuisson) return false;
        if (characteristics.rapide && !computed.isRapide) return false;
        if (characteristics.peuDIngredients && !computed.hasPeuDIngredients) return false;
        if (characteristics.hyperproteine && !computed.isHyperproteine) return false;
      }

      return true;
    });
  }, [
    sortedRecipes,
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

  if (loading) {
    return (
      <main className="mx-auto max-w-4xl px-8 py-10">
        <p className="text-caption">Chargement...</p>
      </main>
    );
  }

  if (!isFriend) {
    return (
      <main className="mx-auto max-w-4xl px-8 py-10">
        <EmptyState
          icon={EmptyLibraryIcon}
          title="Introuvable"
          description="Cette personne n'est pas (ou plus) dans ta liste d'amis."
        />
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-4xl px-8 py-10">
      <Link
        href="/friends"
        className="mb-4 inline-flex items-center gap-1 text-[13px] font-semibold text-accent"
      >
        <BackIcon className="h-4 w-4" />
        Amis
      </Link>

      <div className="mb-5">
        <h1 className="text-display">Recettes de {profile?.pseudo}</h1>
      </div>

      {recipes.length > 0 && (
        <div className="mb-5 flex flex-col gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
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

            <div className="relative" ref={displayOptionsRef}>
              <button
                onClick={() => setShowDisplayOptions((v) => !v)}
                className={`flex items-center gap-1.5 rounded-xl border px-3 py-2 text-[13px] font-semibold transition-colors ${
                  showDisplayOptions
                    ? "border-accent bg-accent/10 text-accent"
                    : "border-border bg-surface text-ink hover:bg-background"
                }`}
              >
                <DisplayOptionsIcon className="h-4 w-4" />
                Trier
              </button>

              {showDisplayOptions && (
                <div className="absolute right-0 top-[calc(100%+6px)] z-10 w-[220px] rounded-xl border border-border bg-surface p-3 shadow-[0_8px_24px_rgba(44,44,42,0.12)] animate-dropdown-in">
                  <div className="flex flex-col gap-0.5">
                    {(Object.keys(SORT_LABELS) as SortOrder[]).map((key) => (
                      <button
                        key={key}
                        onClick={() => {
                          setSortOrder(key);
                          setShowDisplayOptions(false);
                        }}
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
                </div>
              )}
            </div>
          </div>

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
            />
          )}
        </div>
      )}

      {recipes.length === 0 ? (
        <EmptyState
          illustration="/illustrations/empty-recipes.svg"
          title="Aucune recette pour l'instant"
          description={`${profile?.pseudo} n'a pas encore ajouté de recette.`}
        />
      ) : filteredRecipes.length === 0 ? (
        <EmptyState
          illustration="/illustrations/no-results.svg"
          title="Aucun résultat"
          description="Aucune recette ne correspond à ta recherche."
          action={{
            label: "Réinitialiser les filtres",
            onClick: () => {
              setSearch("");
              setTypeDePlatIds(new Set());
              setRegimeIds(new Set());
              setCharacteristics(emptyCharacteristicFilters);
            },
          }}
        />
      ) : (
        <div className="grid grid-cols-2 gap-3 pb-20 sm:grid-cols-3">
          {filteredRecipes.map((recipe) => (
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
          ))}
        </div>
      )}
    </main>
  );
}

export default function Page() {
  return <FriendRecipes />;
}
