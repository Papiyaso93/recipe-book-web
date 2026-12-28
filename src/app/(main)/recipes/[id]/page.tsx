"use client";

import { Suspense, useEffect, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { FocusedImage } from "@/components/FocusedImage";
import { ShareRecipeButton } from "@/components/ShareRecipeButton";
import { Button } from "@/components/Button";
import { Toast } from "@/components/Toast";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { CHARACTERISTICS } from "@/components/RecipeFilterPanel";
import { Dropdown } from "@/components/Dropdown";
import { ModalBackdrop } from "@/components/ModalBackdrop";
import { useSession } from "@/lib/supabase/useSession";
import styles from "./recipe-detail.module.css";
import { supabase } from "@/lib/supabase/client";
import type {
  DeletedRecipeSnapshot,
  Ingredient,
  IngredientGroup,
  Material,
  Note,
  Profile,
  Recipe,
  RecipeIngredient,
  Tag,
  Unit,
} from "@/lib/supabase/types";
import {
  gramsFor,
  macrosForGrams,
  resolveIngredientsNutrition,
  sumMacros,
  divideMacros,
  roundMacros,
} from "@/lib/nutrition";
import { computeCharacteristics } from "@/lib/characteristics";
import {
  BackIcon,
  UrlCreationIcon,
  PlaceholderIcon,
  SourceReferenceIcon,
  ChevronRightIcon,
  HeartIcon,
  MoreIcon,
  EditIcon,
  DeleteIcon,
  IngredientsSectionIcon,
  MaterialsIcon,
  StepsSectionIcon,
  NotesSectionIcon,
  CaloriesIcon,
  CartToggleIcon,
  ServingsIcon,
  ClockIcon,
  CookTimeIcon,
  ExpandIcon,
  DuplicateIcon,
} from "@/components/icons";

// Le champ "source" accepte aussi bien un lien qu'une référence libre (livre, page...) — on ne
// le traite comme lien cliquable que si c'est une URL http/https avec un domaine (même logique
// que validLink(_:) dans RecipeDetailView.swift côté iOS).
function validSourceLink(source: string): URL | null {
  try {
    const url = new URL(source);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    if (!url.host) return null;
    return url;
  } catch {
    return null;
  }
}

function RecipeDetail() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { session } = useSession();
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [undoAction, setUndoAction] = useState<(() => void) | null>(null);
  const [shareStatus, setShareStatus] = useState<"generating" | "error" | null>(null);
  const [recipe, setRecipe] = useState<Recipe | null>(null);
  const [ownerProfile, setOwnerProfile] = useState<Profile | null>(null);
  const [recipeIngredients, setRecipeIngredients] = useState<RecipeIngredient[]>([]);
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [ingredientGroups, setIngredientGroups] = useState<IngredientGroup[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);
  const [recipeTags, setRecipeTags] = useState<Tag[]>([]);
  const [recipeMaterials, setRecipeMaterials] = useState<Material[]>([]);
  const [notes, setNotes] = useState<Note[]>([]);
  const [newNote, setNewNote] = useState("");
  const [loading, setLoading] = useState(true);
  const [shoppingListedIds, setShoppingListedIds] = useState<Set<string>>(new Set());
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showActionsSheet, setShowActionsSheet] = useState(false);
  const [showNutritionTotal, setShowNutritionTotal] = useState(false);
  const [showPhotoLightbox, setShowPhotoLightbox] = useState(false);
  const [duplicating, setDuplicating] = useState(false);

  async function loadNotes() {
    const { data } = await supabase
      .from("notes")
      .select("*")
      .eq("recipe_id", id)
      .order("created_at", { ascending: false });
    setNotes(data ?? []);
  }

  useEffect(() => {
    const created = searchParams.get("created");
    const updated = searchParams.get("updated");
    const duplicated = searchParams.get("duplicated");
    if (created || updated || duplicated) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setToastMessage(
        duplicated ? "Ajoutée à ta collection" : created ? "Recette créée" : "Recette modifiée"
      );
      router.replace(`/recipes/${id}`);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  useEffect(() => {
    if (shareStatus !== "error") return;
    const timer = setTimeout(() => setShareStatus(null), 4000);
    return () => clearTimeout(timer);
  }, [shareStatus]);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      const [
        { data: recipeData },
        { data: riData },
        { data: ingredientsData },
        { data: ingredientGroupsData },
        { data: unitsData },
        { data: tagLinks },
        { data: notesData },
        { data: materialLinks },
        { data: shoppingListData },
      ] = await Promise.all([
        supabase.from("recipes").select("*").eq("id", id).single(),
        supabase
          .from("recipe_ingredients")
          .select("*")
          .eq("recipe_id", id)
          .order("position", { ascending: true }),
        supabase.from("ingredients").select("*"),
        supabase.from("ingredient_groups").select("*"),
        supabase.from("units").select("*"),
        supabase.from("recipe_tags").select("tags(id, name)").eq("recipe_id", id),
        supabase
          .from("notes")
          .select("*")
          .eq("recipe_id", id)
          .order("created_at", { ascending: false }),
        supabase.from("recipe_materials").select("materials(id, name)").eq("recipe_id", id),
        supabase
          .from("shopping_list_items")
          .select("recipe_ingredient_id")
          .not("recipe_ingredient_id", "is", null),
      ]);

      if (cancelled) return;

      setRecipe(recipeData);
      setRecipeIngredients(riData ?? []);
      setIngredients(resolveIngredientsNutrition(ingredientsData ?? []));
      setIngredientGroups(ingredientGroupsData ?? []);
      setUnits(unitsData ?? []);
      setRecipeTags(
        (tagLinks ?? []).flatMap((link) => (link.tags ? [link.tags as unknown as Tag] : []))
      );
      setNotes(notesData ?? []);
      setRecipeMaterials(
        (materialLinks ?? []).flatMap((link) =>
          link.materials ? [link.materials as unknown as Material] : []
        )
      );
      setShoppingListedIds(
        new Set((shoppingListData ?? []).map((row) => row.recipe_ingredient_id as string))
      );

      if (recipeData && session && recipeData.owner_id !== session.user.id) {
        const { data: ownerData } = await supabase
          .from("profiles")
          .select("*")
          .eq("id", recipeData.owner_id)
          .single();
        if (!cancelled) setOwnerProfile(ownerData);
      }

      setLoading(false);
    }
    load();

    return () => {
      cancelled = true;
    };
  }, [id, session]);

  async function handleDelete() {
    if (!recipe) return;
    const snapshot: DeletedRecipeSnapshot = {
      recipe,
      ingredients: recipeIngredients,
      tags: recipeTags.map((tag) => ({ recipe_id: id, tag_id: tag.id })),
      materials: recipeMaterials.map((material) => ({ recipe_id: id, material_id: material.id })),
      notes,
    };
    const { error } = await supabase.from("recipes").delete().eq("id", id);
    if (error) {
      setShowDeleteConfirm(false);
      setToastMessage("Échec de la suppression");
      return;
    }
    sessionStorage.setItem(`deletedRecipe:${id}`, JSON.stringify(snapshot));
    router.push(`/?deleted=${id}`);
  }

  async function toggleFavorite() {
    if (!recipe) return;
    const nextFavorite = !recipe.is_favorite;
    await supabase
      .from("recipes")
      .update({
        is_favorite: nextFavorite,
        favorited_at: nextFavorite ? new Date().toISOString() : null,
      })
      .eq("id", id);
    setRecipe({ ...recipe, is_favorite: nextFavorite });
    setToastMessage(nextFavorite ? "Ajouté aux favoris" : "Retiré des favoris");
  }

  async function duplicateRecipe() {
    setDuplicating(true);
    const { data: newRecipeId, error } = await supabase.rpc("duplicate_recipe_for_user", {
      p_recipe_id: id,
    });
    if (error || !newRecipeId) {
      setDuplicating(false);
      setToastMessage("Impossible d'ajouter la recette");
      return;
    }
    router.push(`/recipes/${newRecipeId}?duplicated=1`);
  }

  async function handleAddNote(e: React.FormEvent) {
    e.preventDefault();
    if (!newNote.trim()) return;
    const { error } = await supabase.from("notes").insert({ recipe_id: id, body: newNote.trim() });
    if (error) {
      setToastMessage("Échec de l'ajout de la note");
      return;
    }
    setNewNote("");
    loadNotes();
  }

  async function handleDeleteNote(noteId: string) {
    const note = notes.find((n) => n.id === noteId);
    if (!note) return;
    const { error } = await supabase.from("notes").delete().eq("id", noteId);
    if (error) {
      setToastMessage("Échec de la suppression");
      return;
    }
    loadNotes();
    setToastMessage("Note supprimée");
    setUndoAction(() => () => restoreNote(note));
  }

  async function restoreNote(note: Note) {
    const { error } = await supabase.from("notes").insert(note);
    if (error) {
      setToastMessage("Échec de la restauration");
      return;
    }
    loadNotes();
    setToastMessage("Note restaurée");
  }

  async function toggleIngredientInShoppingList(row: RecipeIngredient) {
    const isListed = shoppingListedIds.has(row.id);
    const { error } = isListed
      ? await supabase.from("shopping_list_items").delete().eq("recipe_ingredient_id", row.id)
      : await supabase.from("shopping_list_items").insert({
          ingredient_id: row.ingredient_id,
          raw_name: row.raw_name,
          quantity: row.quantity,
          unit_id: row.unit_id,
          recipe_ingredient_id: row.id,
          recipe_id: id,
        });
    if (error) {
      setToastMessage("Échec de la mise à jour de la liste de courses");
      return;
    }
    setShoppingListedIds((prev) => {
      const next = new Set(prev);
      if (isListed) next.delete(row.id);
      else next.add(row.id);
      return next;
    });
    setToastMessage(isListed ? "Retiré de la liste de courses" : "Ajouté à la liste de courses");
  }

  async function handleToggleAllInShoppingList(rows: RecipeIngredient[], add: boolean) {
    if (rows.length === 0) return;
    if (add) {
      const rowsToAdd = rows.filter((row) => !shoppingListedIds.has(row.id));
      if (rowsToAdd.length > 0) {
        const { error } = await supabase.from("shopping_list_items").insert(
          rowsToAdd.map((row) => ({
            ingredient_id: row.ingredient_id,
            raw_name: row.raw_name,
            quantity: row.quantity,
            unit_id: row.unit_id,
            recipe_ingredient_id: row.id,
            recipe_id: id,
          }))
        );
        if (error) {
          setToastMessage("Échec de la mise à jour de la liste de courses");
          return;
        }
      }
    } else {
      const { error } = await supabase
        .from("shopping_list_items")
        .delete()
        .in(
          "recipe_ingredient_id",
          rows.map((row) => row.id)
        );
      if (error) {
        setToastMessage("Échec de la mise à jour de la liste de courses");
        return;
      }
    }
    setShoppingListedIds((prev) => {
      const next = new Set(prev);
      for (const row of rows) {
        if (add) next.add(row.id);
        else next.delete(row.id);
      }
      return next;
    });
    setToastMessage(add ? "Tout ajouté à la liste de courses" : "Tout retiré de la liste de courses");
  }

  if (loading) {
    return (
      <main className="mx-auto max-w-4xl px-4 py-10 md:px-8">
        <p className="text-caption">Chargement...</p>
      </main>
    );
  }

  if (!recipe) {
    return (
      <main className="mx-auto max-w-4xl px-4 py-10 md:px-8">
        <p className="text-caption">Recette introuvable.</p>
      </main>
    );
  }

  const isOwner = !!session && recipe.owner_id === session.user.id;
  const ingredientById = new Map(ingredients.map((i) => [i.id, i]));
  const ingredientGroupById = new Map(ingredientGroups.map((g) => [g.id, g]));
  const unitById = new Map(units.map((u) => [u.id, u]));
  const characteristics = computeCharacteristics(recipe, recipeIngredients, ingredientById, unitById);
  const activeCharacteristics = CHARACTERISTICS.filter((c) => c.isActive(characteristics));

  const macrosByRow = recipeIngredients.map((row) => {
    if (row.excluded_from_calories) return null;
    const ingredient = row.ingredient_id ? ingredientById.get(row.ingredient_id) ?? null : null;
    const unit = row.unit_id ? unitById.get(row.unit_id) ?? null : null;
    const grams = ingredient ? gramsFor(row.quantity, unit, ingredient) : null;
    return ingredient && grams != null ? macrosForGrams(ingredient, grams) : null;
  });
  const knownMacros = macrosByRow.filter((m): m is NonNullable<typeof m> => m != null);
  const total = roundMacros(sumMacros(knownMacros));
  const perServing = roundMacros(divideMacros(sumMacros(knownMacros), recipe.servings || 1));
  const hasExcludedRows = recipeIngredients.some((row) => row.excluded_from_calories);

  const nutritionTotals = showNutritionTotal ? total : perServing;

  const sortedRecipeIngredients = [...recipeIngredients].sort((a, b) => {
    const nameA = (a.ingredient_id ? ingredientById.get(a.ingredient_id)?.name : null) ?? a.raw_name ?? "";
    const nameB = (b.ingredient_id ? ingredientById.get(b.ingredient_id)?.name : null) ?? b.raw_name ?? "";
    return nameA.localeCompare(nameB, "fr");
  });

  const OTHER_INGREDIENT_GROUP_LABEL = "Autres ingrédients";
  const ingredientGroupSections = (() => {
    const buckets = new Map<string, RecipeIngredient[]>();
    for (const row of sortedRecipeIngredients) {
      const ingredient = row.ingredient_id ? ingredientById.get(row.ingredient_id) : undefined;
      const groupName = ingredient?.group_id
        ? ingredientGroupById.get(ingredient.group_id)?.name ?? OTHER_INGREDIENT_GROUP_LABEL
        : OTHER_INGREDIENT_GROUP_LABEL;
      const bucket = buckets.get(groupName);
      if (bucket) bucket.push(row);
      else buckets.set(groupName, [row]);
    }
    return [...buckets.entries()]
      .map(([category, rows]) => ({ category, rows }))
      .sort((a, b) => a.category.localeCompare(b.category, "fr"));
  })();

  return (
    <main className="mx-auto max-w-5xl px-4 py-10 md:px-8">
      <div className="mb-4 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => router.back()}
          className="inline-flex items-center gap-1 text-[13px] font-semibold text-accent"
        >
          <BackIcon className="h-4 w-4" />
          Retour
        </button>

        <div className="flex shrink-0 items-center gap-2">
          {isOwner && (
            <button
              onClick={toggleFavorite}
              aria-label="Basculer favori"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border bg-surface"
            >
              <HeartIcon
                className={`h-5 w-5 ${recipe.is_favorite ? "fill-accent text-accent" : "text-ink-muted"}`}
              />
            </button>
          )}
          {isOwner && (
            <>
              <button
                onClick={() => setShowActionsSheet(true)}
                aria-label="Actions"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-surface md:hidden"
              >
                <MoreIcon className="h-5 w-5 text-ink" />
              </button>

              <div className="hidden md:block">
                <Dropdown
                  containerClassName="relative shrink-0"
                  trigger={({ toggle }) => (
                    <button
                      onClick={toggle}
                      aria-label="Actions"
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-surface"
                    >
                      <MoreIcon className="h-5 w-5 text-ink" />
                    </button>
                  )}
                  panelClassName="right-0 top-9 w-44 p-1"
                >
                  {(close) => (
                    <>
                      <Link
                        href={`/recipes/${id}/edit`}
                        onClick={close}
                        className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm text-ink hover:bg-background"
                      >
                        <EditIcon className="h-4 w-4" />
                        Modifier
                      </Link>
                      <ShareRecipeButton
                        recipeId={id}
                        recipeName={recipe.name}
                        variant="menuItem"
                        onTriggered={close}
                        onStatusChange={(status) => setShareStatus(status === "idle" ? null : status)}
                      />
                      <button
                        onClick={() => {
                          close();
                          setShowDeleteConfirm(true);
                        }}
                        className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm text-danger hover:bg-background"
                      >
                        <DeleteIcon className="h-4 w-4" />
                        Supprimer
                      </button>
                    </>
                  )}
                </Dropdown>
              </div>

              {showActionsSheet && (
                <ModalBackdrop onClose={() => setShowActionsSheet(false)} maxWidth="max-w-sm">
                  <p className="mb-3 text-h2">Actions</p>
                  <div className="flex flex-col gap-0.5">
                    <Link
                      href={`/recipes/${id}/edit`}
                      onClick={() => setShowActionsSheet(false)}
                      className="flex items-center gap-2 rounded-xl px-3 py-2.5 text-left text-sm text-ink"
                    >
                      <EditIcon className="h-4 w-4" />
                      Modifier
                    </Link>
                    <ShareRecipeButton
                      recipeId={id}
                      recipeName={recipe.name}
                      variant="menuItem"
                      onTriggered={() => setShowActionsSheet(false)}
                      onStatusChange={(status) => setShareStatus(status === "idle" ? null : status)}
                    />
                  </div>
                  <div className="my-2 h-px bg-border" />
                  <button
                    onClick={() => {
                      setShowActionsSheet(false);
                      setShowDeleteConfirm(true);
                    }}
                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-left text-sm text-danger"
                  >
                    <DeleteIcon className="h-4 w-4" />
                    Supprimer
                  </button>
                </ModalBackdrop>
              )}
            </>
          )}
          {!isOwner && (
            <button
              onClick={duplicateRecipe}
              disabled={duplicating}
              aria-label="Ajouter à ma collection"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border bg-surface disabled:opacity-50"
            >
              <DuplicateIcon className="h-4 w-4 text-ink" />
            </button>
          )}
        </div>
      </div>

      <div className="mb-6 flex items-start gap-4">
          {recipe.photo_url ? (
            <button
              onClick={() => setShowPhotoLightbox(true)}
              aria-label="Agrandir la photo"
              className="relative shrink-0"
            >
              <FocusedImage
                src={recipe.photo_url}
                focusX={recipe.photo_focus_x}
                focusY={recipe.photo_focus_y}
                zoomScale={recipe.photo_zoom_scale}
                className="h-[72px] w-[72px] rounded-xl"
              />
              <span className="absolute bottom-1 right-1 flex h-5 w-5 items-center justify-center rounded-full bg-black/55">
                <ExpandIcon className="h-3 w-3 text-white" />
              </span>
            </button>
          ) : (
            <div className="flex h-[72px] w-[72px] shrink-0 items-center justify-center rounded-xl bg-accent/10">
              <PlaceholderIcon className="h-7 w-7 text-accent/70" />
            </div>
          )}
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <h1 className="min-w-0 text-display">{recipe.name}</h1>
              {!isOwner && ownerProfile && (
                <span className="flex shrink-0 items-center gap-1.5 rounded-full bg-secondary/10 px-3 py-1 text-xs font-semibold text-secondary-tint">
                  <span className="flex h-3.5 w-3.5 items-center justify-center rounded-full bg-secondary text-[9px] font-bold text-white">
                    {ownerProfile.pseudo.charAt(0).toUpperCase()}
                  </span>
                  {ownerProfile.pseudo}
                </span>
              )}
            </div>

            {recipeTags.length > 0 || activeCharacteristics.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {recipeTags.map((tag) => (
                  <span
                    key={tag.id}
                    className="rounded-full border border-secondary/25 bg-secondary/10 px-3 py-1 text-xs font-medium text-secondary-tint"
                  >
                    {tag.name}
                  </span>
                ))}
                {activeCharacteristics.map(({ key, label, icon: Icon }) => (
                  <span
                    key={key}
                    className="flex items-center gap-1.5 rounded-full border border-dashed border-border bg-surface px-3 py-1 text-xs font-medium text-ink"
                  >
                    <Icon className="h-3 w-3" />
                    {label}
                  </span>
                ))}
              </div>
            ) : null}
          </div>
      </div>

      {showPhotoLightbox && recipe.photo_url && (
        <div
          onClick={() => setShowPhotoLightbox(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-6"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={recipe.photo_url}
            alt={recipe.name}
            className="max-h-[85vh] max-w-[90vw] rounded-2xl object-contain"
          />
          <button
            onClick={() => setShowPhotoLightbox(false)}
            aria-label="Fermer"
            className="absolute right-6 top-6 flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-white"
          >
            ×
          </button>
        </div>
      )}

      <div className={styles.layout}>
        <div className={styles.sidebar}>
          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-xl border border-border bg-surface p-2 text-center">
              <ServingsIcon className="mx-auto h-4 w-4 text-ink-muted" />
              <p className="mt-1 text-sm font-bold text-ink">{recipe.servings}</p>
              <p className="text-[11px] text-ink">Portion{recipe.servings > 1 ? "s" : ""}</p>
            </div>
            <div className="rounded-xl border border-border bg-surface p-2 text-center">
              <ClockIcon className="mx-auto h-4 w-4 text-ink-muted" />
              <p className="mt-1 text-sm font-bold text-ink">{recipe.prep_time_minutes} min</p>
              <p className="text-[11px] text-ink">Préparation</p>
            </div>
            <div className="rounded-xl border border-border bg-surface p-2 text-center">
              <CookTimeIcon className="mx-auto h-4 w-4 text-ink-muted" />
              <p className="mt-1 text-sm font-bold text-ink">{recipe.cook_time_minutes} min</p>
              <p className="text-[11px] text-ink">Cuisson</p>
            </div>
          </div>

          <Link
            href={`/recipes/${id}/cook`}
            className="block w-full rounded-xl bg-accent py-3 text-center text-sm font-semibold text-white"
          >
            Démarrer la recette
          </Link>

          {knownMacros.length > 0 && (
            <div className="rounded-2xl border border-border bg-surface p-5">
              <p className="mb-3 flex items-center gap-2 text-h2">
                <CaloriesIcon className="h-4 w-4 text-secondary" />
                Valeurs nutritionnelles
              </p>
              <div className="mb-3 flex rounded-lg border border-border p-0.5 text-xs font-medium">
                <button
                  onClick={() => setShowNutritionTotal(false)}
                  className={`flex-1 rounded-md py-1.5 ${!showNutritionTotal ? "bg-secondary font-semibold text-white" : "text-ink"}`}
                >
                  Par portion
                </button>
                <button
                  onClick={() => setShowNutritionTotal(true)}
                  className={`flex-1 rounded-md py-1.5 ${showNutritionTotal ? "bg-secondary font-semibold text-white" : "text-ink"}`}
                >
                  Recette entière
                </button>
              </div>
              <div className="rounded-lg bg-secondary/10 py-3 text-center">
                <span className="text-2xl font-bold text-secondary-tint">
                  {hasExcludedRows && "~"}
                  {nutritionTotals.calories}
                </span>
                <span className="text-xs text-secondary"> kcal</span>
              </div>
              {hasExcludedRows && (
                <p className="mt-2 text-[11px] text-ink-muted">
                  ~ Un ou plusieurs ingrédients sont exclus du calcul.
                </p>
              )}
              <div className="mt-2 grid grid-cols-3 gap-2">
                <div className="rounded-lg bg-secondary/10 py-2 text-center">
                  <p className="text-xs font-semibold text-ink">{nutritionTotals.proteins}g</p>
                  <p className="text-[10px] text-ink-muted">Protéines</p>
                </div>
                <div className="rounded-lg bg-secondary/10 py-2 text-center">
                  <p className="text-xs font-semibold text-ink">{nutritionTotals.carbs}g</p>
                  <p className="text-[10px] text-ink-muted">Glucides</p>
                </div>
                <div className="rounded-lg bg-secondary/10 py-2 text-center">
                  <p className="text-xs font-semibold text-ink">{nutritionTotals.fat}g</p>
                  <p className="text-[10px] text-ink-muted">Lipides</p>
                </div>
              </div>
            </div>
          )}

          {recipe.source_url && (
            <div className="rounded-2xl border border-border bg-surface p-5">
              <h2 className="mb-3 flex items-center gap-2 text-h2">
                <SourceReferenceIcon className="h-4 w-4 text-ink-muted" />
                Source
              </h2>
              {(() => {
                const link = validSourceLink(recipe.source_url);
                if (link) {
                  return (
                    <a
                      href={link.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-2 text-sm font-medium text-accent"
                    >
                      <UrlCreationIcon className="h-4 w-4" />
                      {link.host.replace(/^www\./, "")}
                      <ChevronRightIcon className="h-4 w-4" />
                    </a>
                  );
                }
                return <p className="text-sm text-ink">{recipe.source_url}</p>;
              })()}
            </div>
          )}
        </div>

        <div className={styles.main}>
          {recipeIngredients.length > 0 &&
            (() => {
              const allListed =
                recipeIngredients.length > 0 &&
                recipeIngredients.every((row) => shoppingListedIds.has(row.id));
              return (
                <div className="rounded-2xl border border-border bg-surface p-5">
                  <div className="mb-3 flex items-center justify-between">
                    <h2 className="flex items-center gap-2 text-h2">
                      <IngredientsSectionIcon className="h-4 w-4 text-ink-muted" />
                      Ingrédients{" "}
                      <span className="font-normal text-ink-muted">
                        ({recipeIngredients.length})
                      </span>
                    </h2>
                    <button
                      onClick={() => handleToggleAllInShoppingList(sortedRecipeIngredients, !allListed)}
                      className="flex items-center gap-1.5 text-sm font-medium text-accent"
                    >
                      <CartToggleIcon className="h-3.5 w-3.5" />
                      {allListed ? "Tout retirer" : "Tout ajouter"}
                    </button>
                  </div>
                  <div className="flex flex-col gap-2.5">
                    {ingredientGroupSections.map((section) => (
                      <div key={section.category}>
                        <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
                          {section.category}
                        </p>
                        <ul className="flex flex-col gap-1.5 pl-3">
                          {section.rows.map((row) => {
                            const ingredient = row.ingredient_id
                              ? ingredientById.get(row.ingredient_id)
                              : null;
                            const unit = row.unit_id ? unitById.get(row.unit_id) : null;
                            const isListed = shoppingListedIds.has(row.id);
                            return (
                              <li
                                key={row.id}
                                className="flex items-center justify-between text-sm text-ink"
                              >
                                <span className="flex items-center gap-2">
                                  <span className="h-1 w-1 shrink-0 rounded-full bg-ink-muted" />
                                  {ingredient?.name ?? row.raw_name}
                                </span>
                                <span className="flex items-center gap-3">
                                  <span className="text-ink">
                                    {row.quantity} {unit?.short_label ?? ""}
                                  </span>
                                  <button
                                    onClick={() => toggleIngredientInShoppingList(row)}
                                    aria-label={
                                      isListed
                                        ? "Retirer de la liste de courses"
                                        : "Ajouter à la liste de courses"
                                    }
                                    className={`flex h-[26px] w-[26px] shrink-0 items-center justify-center rounded-full ${
                                      isListed ? "bg-accent" : "bg-border/50"
                                    }`}
                                  >
                                    <CartToggleIcon
                                      className={`h-3.5 w-3.5 ${isListed ? "text-white" : "text-ink-muted"}`}
                                    />
                                  </button>
                                </span>
                              </li>
                            );
                          })}
                        </ul>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })()}

          {recipeMaterials.length > 0 && (
            <div className="rounded-2xl border border-border bg-surface p-5">
              <h2 className="mb-3 flex items-center gap-2 text-h2">
                <MaterialsIcon className="h-4 w-4 text-ink-muted" />
                Matériels
              </h2>
              <ul className="flex flex-wrap gap-2">
                {recipeMaterials.map((material) => (
                  <li
                    key={material.id}
                    className="rounded-full border border-border px-3 py-1 text-xs font-medium text-ink"
                  >
                    {material.name}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {recipe.steps.length > 0 && (
            <div className="rounded-2xl border border-border bg-surface p-5">
              <h2 className="mb-3 flex items-center gap-2 text-h2">
                <StepsSectionIcon className="h-4 w-4 text-ink-muted" />
                Étapes
              </h2>
              <ol className="flex flex-col gap-3">
                {recipe.steps.map((step, index) => (
                  <li key={index} className="flex items-start gap-3 text-sm text-ink">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-background text-xs font-semibold text-ink-muted">
                      {index + 1}
                    </span>
                    <span className="pt-0.5">{step}</span>
                  </li>
                ))}
              </ol>
            </div>
          )}

          {isOwner && (
            <div className="rounded-2xl border border-border bg-surface p-5">
              <h2 className="mb-3 flex items-center gap-2 text-h2">
                <NotesSectionIcon className="h-4 w-4 text-ink-muted" />
                Notes
              </h2>
              <form onSubmit={handleAddNote} className="mb-3 flex gap-2">
                <input
                  value={newNote}
                  onChange={(e) => setNewNote(e.target.value)}
                  placeholder="Ajouter une note..."
                  className="flex-1 rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm text-ink outline-none focus:border-accent"
                />
                <Button type="submit" variant="primary">
                  Ajouter
                </Button>
              </form>
              {notes.length === 0 ? (
                <p className="text-sm text-ink-muted">Aucune note.</p>
              ) : (
                <ul className="flex flex-col gap-2">
                  {notes.map((note) => (
                    <li
                      key={note.id}
                      className="flex items-start justify-between gap-2 rounded-lg bg-background px-3 py-2 text-sm text-ink"
                    >
                      <span>{note.body}</span>
                      <button
                        onClick={() => handleDeleteNote(note.id)}
                        className="text-danger"
                        aria-label="Supprimer la note"
                      >
                        ×
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      </div>

      {shareStatus && (
        <div className="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center">
          <div
            className={`pointer-events-auto flex items-center gap-2 rounded-full px-5 py-3 text-sm font-medium shadow-lg ${
              shareStatus === "error" ? "bg-danger text-white" : "bg-accent text-white"
            }`}
          >
            {shareStatus === "generating" && (
              <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/40 border-t-white" />
            )}
            {shareStatus === "generating" ? "Génération de l'image en cours…" : "Échec de la génération de l'image"}
          </div>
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

      {showDeleteConfirm && (
        <ConfirmDialog
          title="Supprimer cette recette ?"
          description="Cette action est irréversible."
          confirmLabel="Supprimer"
          cancelLabel="Annuler"
          onConfirm={handleDelete}
          onCancel={() => setShowDeleteConfirm(false)}
        />
      )}
    </main>
  );
}

export default function RecipePage() {
  return (
    <Suspense fallback={null}>
      <RecipeDetail />
    </Suspense>
  );
}
