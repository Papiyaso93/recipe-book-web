"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { FocusedImage } from "@/components/FocusedImage";
import { ShareRecipeButton } from "@/components/ShareRecipeButton";
import { Toast } from "@/components/Toast";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { CHARACTERISTICS } from "@/components/RecipeFilterPanel";
import { useClickOutside } from "@/lib/useClickOutside";
import styles from "./recipe-detail.module.css";
import { supabase } from "@/lib/supabase/client";
import type {
  Ingredient,
  Material,
  Note,
  Recipe,
  RecipeIngredient,
  Tag,
  Unit,
} from "@/lib/supabase/types";
import {
  gramsFor,
  macrosForGrams,
  sumMacros,
  divideMacros,
  roundMacros,
} from "@/lib/nutrition";
import { computeCharacteristics } from "@/lib/characteristics";
import {
  UrlCreationIcon,
  SourceReferenceIcon,
  ChevronRightIcon,
  HeartIcon,
  MoreIcon,
  EditIcon,
  DeleteIcon,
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
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [recipe, setRecipe] = useState<Recipe | null>(null);
  const [recipeIngredients, setRecipeIngredients] = useState<RecipeIngredient[]>([]);
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);
  const [recipeTags, setRecipeTags] = useState<Tag[]>([]);
  const [recipeMaterials, setRecipeMaterials] = useState<Material[]>([]);
  const [notes, setNotes] = useState<Note[]>([]);
  const [newNote, setNewNote] = useState("");
  const [loading, setLoading] = useState(true);
  const [addedToList, setAddedToList] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showNutritionTotal, setShowNutritionTotal] = useState(false);
  const [showActionsMenu, setShowActionsMenu] = useState(false);
  const actionsMenuRef = useRef<HTMLDivElement>(null);
  useClickOutside(actionsMenuRef, () => setShowActionsMenu(false), showActionsMenu);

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
    if (created || updated) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setToastMessage(created ? "Recette créée" : "Recette modifiée");
      router.replace(`/recipes/${id}`);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      const [
        { data: recipeData },
        { data: riData },
        { data: ingredientsData },
        { data: unitsData },
        { data: tagLinks },
        { data: notesData },
        { data: materialLinks },
      ] = await Promise.all([
        supabase.from("recipes").select("*").eq("id", id).single(),
        supabase
          .from("recipe_ingredients")
          .select("*")
          .eq("recipe_id", id)
          .order("position", { ascending: true }),
        supabase.from("ingredients").select("*"),
        supabase.from("units").select("*"),
        supabase.from("recipe_tags").select("tags(id, name)").eq("recipe_id", id),
        supabase
          .from("notes")
          .select("*")
          .eq("recipe_id", id)
          .order("created_at", { ascending: false }),
        supabase.from("recipe_materials").select("materials(id, name)").eq("recipe_id", id),
      ]);

      if (cancelled) return;

      setRecipe(recipeData);
      setRecipeIngredients(riData ?? []);
      setIngredients(ingredientsData ?? []);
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
      setLoading(false);
    }
    load();

    return () => {
      cancelled = true;
    };
  }, [id]);

  async function handleDelete() {
    await supabase.from("recipes").delete().eq("id", id);
    router.push("/");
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
  }

  async function handleAddNote(e: React.FormEvent) {
    e.preventDefault();
    if (!newNote.trim()) return;
    await supabase.from("notes").insert({ recipe_id: id, body: newNote.trim() });
    setNewNote("");
    loadNotes();
  }

  async function handleDeleteNote(noteId: string) {
    await supabase.from("notes").delete().eq("id", noteId);
    loadNotes();
  }

  async function handleAddToShoppingList() {
    const rowsToAdd = recipeIngredients.map((row) => ({
      ingredient_id: row.ingredient_id,
      raw_name: row.raw_name,
      quantity: row.quantity,
      unit_id: row.unit_id,
    }));
    if (rowsToAdd.length === 0) return;
    await supabase.from("shopping_list_items").insert(rowsToAdd);
    setAddedToList(true);
  }

  if (loading) {
    return (
      <main className="mx-auto max-w-4xl px-8 py-10">
        <p className="text-sm text-neutral-500">Chargement...</p>
      </main>
    );
  }

  if (!recipe) {
    return (
      <main className="mx-auto max-w-4xl px-8 py-10">
        <p className="text-sm text-neutral-500">Recette introuvable.</p>
      </main>
    );
  }

  const ingredientById = new Map(ingredients.map((i) => [i.id, i]));
  const unitById = new Map(units.map((u) => [u.id, u]));
  const characteristics = computeCharacteristics(recipe, recipeIngredients, ingredientById, unitById);
  const activeCharacteristics = CHARACTERISTICS.filter((c) => c.isActive(characteristics));

  const macrosByRow = recipeIngredients.map((row) => {
    const ingredient = row.ingredient_id ? ingredientById.get(row.ingredient_id) ?? null : null;
    const unit = row.unit_id ? unitById.get(row.unit_id) ?? null : null;
    const grams = ingredient ? gramsFor(row.quantity, unit, ingredient) : null;
    return ingredient && grams != null ? macrosForGrams(ingredient, grams) : null;
  });
  const knownMacros = macrosByRow.filter((m): m is NonNullable<typeof m> => m != null);
  const total = roundMacros(sumMacros(knownMacros));
  const perServing = roundMacros(divideMacros(sumMacros(knownMacros), recipe.servings || 1));

  const nutritionTotals = showNutritionTotal ? total : perServing;

  return (
    <main className="mx-auto max-w-5xl px-8 py-10">
      <div className="sticky top-4 z-10 mb-6 rounded-2xl border border-border bg-surface p-4 shadow-[0_4px_16px_rgba(44,44,42,0.06)]">
          {recipe.photo_url ? (
            <FocusedImage
              src={recipe.photo_url}
              focusX={recipe.photo_focus_x}
              focusY={recipe.photo_focus_y}
              zoomScale={recipe.photo_zoom_scale}
              className="h-[72px] w-[72px] rounded-xl"
            />
          ) : (
            <div className="flex h-[72px] w-[72px] items-center justify-center rounded-xl bg-accent/10">
              <UrlCreationIcon className="h-7 w-7 text-accent" />
            </div>
          )}
          <div className="mt-3 flex items-center gap-3">
            <h1 className="text-2xl font-bold text-ink">{recipe.name}</h1>
            <button
              onClick={toggleFavorite}
              aria-label="Basculer favori"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border bg-surface"
            >
              <HeartIcon
                className={`h-[18px] w-[18px] ${recipe.is_favorite ? "fill-accent text-accent" : "text-ink-muted"}`}
              />
            </button>
            <div ref={actionsMenuRef} className="relative shrink-0">
              <button
                onClick={() => setShowActionsMenu((v) => !v)}
                aria-label="Actions"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-surface"
              >
                <MoreIcon className="h-[18px] w-[18px] text-ink" />
              </button>
              {showActionsMenu && (
                <div className="absolute right-0 top-9 z-10 w-44 rounded-lg border border-border bg-surface p-1 shadow-[0_8px_24px_rgba(44,44,42,0.12)]">
                  <Link
                    href={`/recipes/${id}/edit`}
                    className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm text-ink hover:bg-background"
                  >
                    <EditIcon className="h-4 w-4" />
                    Modifier
                  </Link>
                  <ShareRecipeButton
                    recipe={recipe}
                    tags={recipeTags}
                    materials={recipeMaterials}
                    ingredientLines={recipeIngredients.map((row) => {
                      const ingredient = row.ingredient_id
                        ? ingredientById.get(row.ingredient_id)
                        : undefined;
                      const unit = row.unit_id ? unitById.get(row.unit_id) : undefined;
                      return {
                        name: ingredient?.name ?? row.raw_name ?? "Ingrédient supprimé",
                        quantity: row.quantity,
                        unitLabel: unit?.short_label ?? "",
                      };
                    })}
                    totalsPerServing={knownMacros.length > 0 ? perServing : null}
                    variant="menuItem"
                    onTriggered={() => setShowActionsMenu(false)}
                  />
                  <button
                    onClick={() => {
                      setShowActionsMenu(false);
                      setShowDeleteConfirm(true);
                    }}
                    className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm text-red-600 hover:bg-background"
                  >
                    <DeleteIcon className="h-4 w-4" />
                    Supprimer
                  </button>
                </div>
              )}
            </div>
          </div>
      </div>

      <div className={styles.layout}>
        {(recipeTags.length > 0 || activeCharacteristics.length > 0) && (
          <div className={`${styles.tags} flex flex-wrap gap-2`}>
            {recipeTags.map((tag) => (
              <span
                key={tag.id}
                className="rounded-full border border-border px-3 py-1 text-xs font-medium text-ink"
              >
                {tag.name}
              </span>
            ))}
            {activeCharacteristics.map(({ key, label, icon: Icon }) => (
              <span
                key={key}
                className="flex items-center gap-1.5 rounded-full border border-dashed border-border px-3 py-1 text-xs font-medium text-ink-muted"
              >
                <Icon className="h-3 w-3" />
                {label}
              </span>
            ))}
          </div>
        )}

        <div className={styles.sidebar}>
          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-xl border border-border bg-surface p-2 text-center">
              <p className="text-sm font-bold text-ink">{recipe.servings}</p>
              <p className="text-[11px] text-ink-muted">
                Portion{recipe.servings > 1 ? "s" : ""}
              </p>
            </div>
            <div className="rounded-xl border border-border bg-surface p-2 text-center">
              <p className="text-sm font-bold text-ink">{recipe.prep_time_minutes} min</p>
              <p className="text-[11px] text-ink-muted">Préparation</p>
            </div>
            <div className="rounded-xl border border-border bg-surface p-2 text-center">
              <p className="text-sm font-bold text-ink">{recipe.cook_time_minutes} min</p>
              <p className="text-[11px] text-ink-muted">Cuisson</p>
            </div>
          </div>

          <Link
            href={`/recipes/${id}/cook`}
            className="block w-full rounded-xl bg-accent py-3 text-center text-sm font-semibold text-white"
          >
            Mode cuisine
          </Link>

          {knownMacros.length > 0 && (
            <div className="rounded-2xl border border-border bg-surface p-5">
              <p className="mb-3 text-[15px] font-bold text-ink">Valeurs nutritionnelles</p>
              <div className="mb-3 flex rounded-lg border border-border p-0.5 text-xs font-medium">
                <button
                  onClick={() => setShowNutritionTotal(false)}
                  className={`flex-1 rounded-md py-1.5 ${!showNutritionTotal ? "bg-accent/10 text-accent" : "text-ink-muted"}`}
                >
                  Par portion
                </button>
                <button
                  onClick={() => setShowNutritionTotal(true)}
                  className={`flex-1 rounded-md py-1.5 ${showNutritionTotal ? "bg-accent/10 text-accent" : "text-ink-muted"}`}
                >
                  Recette entière
                </button>
              </div>
              <div className="rounded-lg bg-accent/10 py-3 text-center">
                <span className="text-2xl font-bold text-ink">{nutritionTotals.calories}</span>
                <span className="text-xs text-ink-muted"> kcal</span>
              </div>
              <div className="mt-2 grid grid-cols-3 gap-2">
                <div className="rounded-lg bg-accent/10 py-2 text-center">
                  <p className="text-xs font-semibold text-ink">{nutritionTotals.proteins}g</p>
                  <p className="text-[10px] text-ink-muted">Protéines</p>
                </div>
                <div className="rounded-lg bg-accent/10 py-2 text-center">
                  <p className="text-xs font-semibold text-ink">{nutritionTotals.carbs}g</p>
                  <p className="text-[10px] text-ink-muted">Glucides</p>
                </div>
                <div className="rounded-lg bg-accent/10 py-2 text-center">
                  <p className="text-xs font-semibold text-ink">{nutritionTotals.fat}g</p>
                  <p className="text-[10px] text-ink-muted">Lipides</p>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className={styles.main}>
          {recipeIngredients.length > 0 && (
            <div className="rounded-2xl border border-border bg-surface p-5">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-[15px] font-bold text-ink">Ingrédients</h2>
                <button
                  onClick={handleAddToShoppingList}
                  disabled={addedToList}
                  className="text-sm text-accent underline disabled:text-ink-muted"
                >
                  {addedToList ? "Ajouté ✓" : "Ajouter à la liste de courses"}
                </button>
              </div>
              <ul className="flex flex-col gap-1.5">
                {recipeIngredients.map((row) => {
                  const ingredient = row.ingredient_id
                    ? ingredientById.get(row.ingredient_id)
                    : null;
                  const unit = row.unit_id ? unitById.get(row.unit_id) : null;
                  return (
                    <li key={row.id} className="flex justify-between text-sm text-ink">
                      <span>{ingredient?.name ?? row.raw_name}</span>
                      <span className="text-ink-muted">
                        {row.quantity} {unit?.short_label ?? ""}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {recipeMaterials.length > 0 && (
            <div className="rounded-2xl border border-border bg-surface p-5">
              <h2 className="mb-3 text-[15px] font-bold text-ink">Matériel</h2>
              <ul className="flex flex-wrap gap-2">
                {recipeMaterials.map((material) => (
                  <li
                    key={material.id}
                    className="rounded-full border border-border px-3 py-1 text-xs text-ink-muted"
                  >
                    {material.name}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {recipe.steps.length > 0 && (
            <div className="rounded-2xl border border-border bg-surface p-5">
              <h2 className="mb-3 text-[15px] font-bold text-ink">Étapes</h2>
              <ol className="flex flex-col gap-3">
                {recipe.steps.map((step, index) => (
                  <li key={index} className="flex items-start gap-3 text-sm text-ink">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent/10 text-xs font-semibold text-accent">
                      {index + 1}
                    </span>
                    <span className="pt-0.5">{step}</span>
                  </li>
                ))}
              </ol>
            </div>
          )}

          {recipe.source_url && (
            <div className="rounded-2xl border border-border bg-surface p-5">
              <h2 className="mb-3 text-[15px] font-bold text-ink">Source</h2>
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
                return (
                  <p className="flex items-center gap-2 text-sm text-ink-muted">
                    <SourceReferenceIcon className="h-4 w-4" />
                    {recipe.source_url}
                  </p>
                );
              })()}
            </div>
          )}

          <div className="rounded-2xl border border-border bg-surface p-5">
            <h2 className="mb-3 text-[15px] font-bold text-ink">Notes</h2>
            <form onSubmit={handleAddNote} className="mb-3 flex gap-2">
              <input
                value={newNote}
                onChange={(e) => setNewNote(e.target.value)}
                placeholder="Ajouter une note..."
                className="flex-1 rounded-lg border border-border px-3 py-2 text-sm"
              />
              <button
                type="submit"
                className="rounded-lg bg-accent px-3 py-2 text-sm font-medium text-white"
              >
                Ajouter
              </button>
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
                      className="text-red-600"
                      aria-label="Supprimer la note"
                    >
                      ×
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>

      <Toast message={toastMessage} onHide={() => setToastMessage(null)} />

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
