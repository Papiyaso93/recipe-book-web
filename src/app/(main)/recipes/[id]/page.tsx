"use client";

import { Suspense, useEffect, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { FocusedImage } from "@/components/FocusedImage";
import { ShareRecipeButton } from "@/components/ShareRecipeButton";
import { Toast } from "@/components/Toast";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { CHARACTERISTICS } from "@/components/RecipeFilterPanel";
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
import { UrlCreationIcon, SourceReferenceIcon, ChevronRightIcon } from "@/components/icons";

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

  return (
    <main className="mx-auto max-w-4xl px-8 py-10">
      {recipe.photo_url && (
        <FocusedImage
          src={recipe.photo_url}
          focusX={recipe.photo_focus_x}
          focusY={recipe.photo_focus_y}
          zoomScale={recipe.photo_zoom_scale}
          className="mt-4 aspect-video w-full rounded-xl"
        />
      )}

      <div className="mt-4 flex items-start justify-between">
        <div className="flex items-center gap-2">
          <h1 className="text-2xl font-bold">{recipe.name}</h1>
          <button
            onClick={toggleFavorite}
            aria-label="Basculer favori"
            className="text-xl"
          >
            {recipe.is_favorite ? "★" : "☆"}
          </button>
        </div>
        <div className="flex items-center gap-3">
          <Link href={`/recipes/${id}/edit`} className="text-sm text-green-700 underline">
            Modifier
          </Link>
          <button onClick={() => setShowDeleteConfirm(true)} className="text-sm text-red-600 underline">
            Supprimer
          </button>
        </div>
      </div>

      <p className="mt-2 text-sm text-neutral-500">
        {recipe.servings} portion{recipe.servings > 1 ? "s" : ""} ·{" "}
        {recipe.prep_time_minutes} min prépa · {recipe.cook_time_minutes} min
        cuisson
      </p>

      <Link
        href={`/recipes/${id}/cook`}
        className="mt-4 block w-full rounded-xl bg-green-700 py-3 text-center text-sm font-semibold text-white"
      >
        👨‍🍳 Mode cuisine
      </Link>

      <div className="mt-2">
        <ShareRecipeButton
          recipe={recipe}
          tags={recipeTags}
          materials={recipeMaterials}
          ingredientLines={recipeIngredients.map((row) => {
            const ingredient = row.ingredient_id ? ingredientById.get(row.ingredient_id) : undefined;
            const unit = row.unit_id ? unitById.get(row.unit_id) : undefined;
            return {
              name: ingredient?.name ?? row.raw_name ?? "Ingrédient supprimé",
              quantity: row.quantity,
              unitLabel: unit?.short_label ?? "",
            };
          })}
          totalsPerServing={knownMacros.length > 0 ? perServing : null}
        />
      </div>

      {(recipeTags.length > 0 || activeCharacteristics.length > 0) && (
        <div className="mt-3 flex flex-wrap gap-2">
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

      {recipeMaterials.length > 0 && (
        <div className="mt-6">
          <h2 className="mb-2 font-semibold">Matériel</h2>
          <ul className="flex flex-wrap gap-2">
            {recipeMaterials.map((material) => (
              <li
                key={material.id}
                className="rounded-full border border-neutral-200 px-3 py-1 text-xs text-neutral-600"
              >
                {material.name}
              </li>
            ))}
          </ul>
        </div>
      )}

      {recipeIngredients.length > 0 && (
        <div className="mt-6">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="font-semibold">Ingrédients</h2>
            <button
              onClick={handleAddToShoppingList}
              disabled={addedToList}
              className="text-sm text-green-700 underline disabled:text-neutral-400"
            >
              {addedToList ? "Ajouté ✓" : "Ajouter à la liste de courses"}
            </button>
          </div>
          <ul className="flex flex-col gap-1">
            {recipeIngredients.map((row) => {
              const ingredient = row.ingredient_id
                ? ingredientById.get(row.ingredient_id)
                : null;
              const unit = row.unit_id ? unitById.get(row.unit_id) : null;
              return (
                <li key={row.id} className="text-sm">
                  {row.quantity} {unit?.short_label ?? ""}{" "}
                  {ingredient?.name ?? row.raw_name}
                </li>
              );
            })}
          </ul>

          {knownMacros.length > 0 && (
            <div className="mt-3 rounded-lg bg-neutral-50 px-3 py-2 text-sm text-neutral-600">
              <p>
                Total : {total.calories} kcal · {total.proteins}g prot · {total.carbs}g gluc ·{" "}
                {total.fat}g lip
              </p>
              <p>
                Par portion : {perServing.calories} kcal · {perServing.proteins}g prot ·{" "}
                {perServing.carbs}g gluc · {perServing.fat}g lip
              </p>
            </div>
          )}
        </div>
      )}

      {recipe.steps.length > 0 && (
        <div className="mt-6">
          <h2 className="mb-2 font-semibold">Étapes</h2>
          <ol className="flex flex-col gap-2">
            {recipe.steps.map((step, index) => (
              <li key={index} className="text-sm">
                <span className="font-medium">{index + 1}.</span> {step}
              </li>
            ))}
          </ol>
        </div>
      )}

      {recipe.source_url && (
        <div className="mt-6">
          <h2 className="mb-2 font-semibold">Source</h2>
          {(() => {
            const link = validSourceLink(recipe.source_url);
            if (link) {
              return (
                <a
                  href={link.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 text-sm font-medium text-green-700"
                >
                  <UrlCreationIcon className="h-4 w-4" />
                  {link.host.replace(/^www\./, "")}
                  <ChevronRightIcon className="h-4 w-4" />
                </a>
              );
            }
            return (
              <p className="flex items-center gap-2 text-sm text-neutral-600">
                <SourceReferenceIcon className="h-4 w-4" />
                {recipe.source_url}
              </p>
            );
          })()}
        </div>
      )}

      <div className="mt-6">
        <h2 className="mb-2 font-semibold">Notes</h2>
        <form onSubmit={handleAddNote} className="mb-3 flex gap-2">
          <input
            value={newNote}
            onChange={(e) => setNewNote(e.target.value)}
            placeholder="Ajouter une note..."
            className="flex-1 rounded-lg border border-neutral-300 px-3 py-2 text-sm"
          />
          <button
            type="submit"
            className="rounded-lg bg-green-700 px-3 py-2 text-sm font-medium text-white"
          >
            Ajouter
          </button>
        </form>
        {notes.length === 0 ? (
          <p className="text-sm text-neutral-500">Aucune note.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {notes.map((note) => (
              <li
                key={note.id}
                className="flex items-start justify-between gap-2 rounded-lg bg-neutral-50 px-3 py-2 text-sm"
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
