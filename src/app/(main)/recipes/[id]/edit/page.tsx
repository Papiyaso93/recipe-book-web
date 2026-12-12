"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/lib/supabase/client";
import {
  RecipeIngredientsEditor,
  useIngredientOptions,
} from "@/components/RecipeIngredientsEditor";
import { TagPicker, useTags } from "@/components/TagPicker";
import { MaterialPicker, useMaterials } from "@/components/MaterialPicker";
import { PhotoPicker } from "@/components/PhotoPicker";
import { emptyPhotoDraft, photoDraftFromRecipe, resolvePhotoFields, type PhotoDraft } from "@/lib/supabase/photos";
import type { RecipeIngredientDraft } from "@/lib/supabase/types";

function EditRecipeForm() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { ingredients, units } = useIngredientOptions();
  const tags = useTags();
  const materials = useMaterials();
  const [photo, setPhoto] = useState<PhotoDraft>(emptyPhotoDraft());

  const [loading, setLoading] = useState(true);
  const [name, setName] = useState("");
  const [servings, setServings] = useState(2);
  const [prepTimeMinutes, setPrepTimeMinutes] = useState(0);
  const [cookTimeMinutes, setCookTimeMinutes] = useState(0);
  const [stepsText, setStepsText] = useState("");
  const [source, setSource] = useState("");
  const [ingredientRows, setIngredientRows] = useState<RecipeIngredientDraft[]>([]);
  const [tagIds, setTagIds] = useState<string[]>([]);
  const [materialIds, setMaterialIds] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      const [{ data: recipe }, { data: recipeIngredients }, { data: recipeTags }, { data: recipeMaterials }] =
        await Promise.all([
          supabase.from("recipes").select("*").eq("id", id).single(),
          supabase
            .from("recipe_ingredients")
            .select("*")
            .eq("recipe_id", id)
            .order("position", { ascending: true }),
          supabase.from("recipe_tags").select("tag_id").eq("recipe_id", id),
          supabase.from("recipe_materials").select("material_id").eq("recipe_id", id),
        ]);

      if (cancelled) return;

      if (recipe) {
        setName(recipe.name);
        setServings(recipe.servings);
        setPrepTimeMinutes(recipe.prep_time_minutes);
        setCookTimeMinutes(recipe.cook_time_minutes);
        setStepsText(recipe.steps.join("\n"));
        setSource(recipe.source_url ?? "");
        setPhoto(photoDraftFromRecipe(recipe));
      }

      setIngredientRows(
        (recipeIngredients ?? []).map((row) => ({
          ingredient_id: row.ingredient_id,
          raw_name: row.raw_name ?? "",
          quantity: row.quantity,
          unit_id: row.unit_id,
        }))
      );

      setTagIds((recipeTags ?? []).map((row) => row.tag_id));
      setMaterialIds((recipeMaterials ?? []).map((row) => row.material_id));

      setLoading(false);
    }
    load();

    return () => {
      cancelled = true;
    };
  }, [id]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);

    const steps = stepsText
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line.length > 0);

    let photoFields;
    try {
      photoFields = await resolvePhotoFields(photo);
    } catch (photoError) {
      setSaving(false);
      setError(photoError instanceof Error ? photoError.message : "Échec de l'upload de la photo");
      return;
    }

    const { error: updateError } = await supabase
      .from("recipes")
      .update({
        name,
        servings,
        prep_time_minutes: prepTimeMinutes,
        cook_time_minutes: cookTimeMinutes,
        steps,
        source_url: source.trim() || null,
        ...photoFields,
      })
      .eq("id", id);

    if (updateError) {
      setSaving(false);
      setError(updateError.message);
      return;
    }

    const { error: deleteError } = await supabase
      .from("recipe_ingredients")
      .delete()
      .eq("recipe_id", id);

    if (deleteError) {
      setSaving(false);
      setError(deleteError.message);
      return;
    }

    const validRows = ingredientRows.filter(
      (row) => row.ingredient_id || row.raw_name.trim().length > 0
    );

    if (validRows.length > 0) {
      const { error: insertError } = await supabase
        .from("recipe_ingredients")
        .insert(
          validRows.map((row, index) => ({
            recipe_id: id,
            ingredient_id: row.ingredient_id,
            raw_name: row.ingredient_id ? null : row.raw_name.trim(),
            quantity: row.quantity,
            unit_id: row.unit_id,
            position: index,
          }))
        );

      if (insertError) {
        setSaving(false);
        setError(insertError.message);
        return;
      }
    }

    const { error: deleteTagsError } = await supabase
      .from("recipe_tags")
      .delete()
      .eq("recipe_id", id);

    if (deleteTagsError) {
      setSaving(false);
      setError(deleteTagsError.message);
      return;
    }

    if (tagIds.length > 0) {
      const { error: tagsError } = await supabase
        .from("recipe_tags")
        .insert(tagIds.map((tagId) => ({ recipe_id: id, tag_id: tagId })));

      if (tagsError) {
        setSaving(false);
        setError(tagsError.message);
        return;
      }
    }

    const { error: deleteMaterialsError } = await supabase
      .from("recipe_materials")
      .delete()
      .eq("recipe_id", id);

    if (deleteMaterialsError) {
      setSaving(false);
      setError(deleteMaterialsError.message);
      return;
    }

    if (materialIds.length > 0) {
      const { error: materialsError } = await supabase
        .from("recipe_materials")
        .insert(materialIds.map((materialId) => ({ recipe_id: id, material_id: materialId })));

      if (materialsError) {
        setSaving(false);
        setError(materialsError.message);
        return;
      }
    }

    router.push(`/recipes/${id}`);
  }

  if (loading) {
    return (
      <main className="mx-auto max-w-4xl px-8 py-10">
        <p className="text-sm text-neutral-500">Chargement...</p>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-4xl px-8 py-10">
      <Link href={`/recipes/${id}`} className="text-sm text-neutral-500 underline">
        ← Retour à la recette
      </Link>

      <h1 className="mt-4 mb-6 text-2xl font-bold">Modifier la recette</h1>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <label className="flex flex-col gap-1">
          <span className="text-sm font-medium">Nom</span>
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="rounded-lg border border-neutral-300 px-3 py-2"
          />
        </label>

        <div className="flex gap-4">
          <label className="flex flex-1 flex-col gap-1">
            <span className="text-sm font-medium">Portions</span>
            <input
              type="number"
              min={1}
              value={servings}
              onChange={(e) => setServings(Number(e.target.value))}
              className="rounded-lg border border-neutral-300 px-3 py-2"
            />
          </label>
          <label className="flex flex-1 flex-col gap-1">
            <span className="text-sm font-medium">Prépa (min)</span>
            <input
              type="number"
              min={0}
              value={prepTimeMinutes}
              onChange={(e) => setPrepTimeMinutes(Number(e.target.value))}
              className="rounded-lg border border-neutral-300 px-3 py-2"
            />
          </label>
          <label className="flex flex-1 flex-col gap-1">
            <span className="text-sm font-medium">Cuisson (min)</span>
            <input
              type="number"
              min={0}
              value={cookTimeMinutes}
              onChange={(e) => setCookTimeMinutes(Number(e.target.value))}
              className="rounded-lg border border-neutral-300 px-3 py-2"
            />
          </label>
        </div>

        <div className="flex flex-col gap-1">
          <span className="text-sm font-medium">Photo</span>
          <PhotoPicker draft={photo} onChange={setPhoto} />
        </div>

        <div className="flex flex-col gap-1">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium">Ingrédients</span>
            <Link href="/ingredients" className="text-xs text-green-700 underline">
              Gérer la bibliothèque
            </Link>
          </div>
          <RecipeIngredientsEditor
            rows={ingredientRows}
            onChange={setIngredientRows}
            ingredients={ingredients}
            units={units}
            servings={servings}
          />
        </div>

        <div className="flex flex-col gap-1">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium">Tags</span>
            <Link href="/tags" className="text-xs text-green-700 underline">
              Gérer les tags
            </Link>
          </div>
          <TagPicker tags={tags} selectedIds={tagIds} onChange={setTagIds} />
        </div>

        <div className="flex flex-col gap-1">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium">Matériel</span>
            <Link href="/materials" className="text-xs text-green-700 underline">
              Gérer le matériel
            </Link>
          </div>
          <MaterialPicker
            materials={materials}
            selectedIds={materialIds}
            onChange={setMaterialIds}
          />
        </div>

        <label className="flex flex-col gap-1">
          <span className="text-sm font-medium">Étapes (une par ligne)</span>
          <textarea
            rows={6}
            value={stepsText}
            onChange={(e) => setStepsText(e.target.value)}
            className="rounded-lg border border-neutral-300 px-3 py-2"
          />
        </label>

        <label className="flex flex-col gap-1">
          <span className="text-sm font-medium">Source (optionnel)</span>
          <input
            value={source}
            onChange={(e) => setSource(e.target.value)}
            placeholder="Lien ou référence (livre, page...)"
            className="rounded-lg border border-neutral-300 px-3 py-2"
          />
        </label>

        {error && <p className="text-sm text-red-600">{error}</p>}

        <button
          type="submit"
          disabled={saving}
          className="rounded-lg bg-green-700 px-3 py-2 font-medium text-white disabled:opacity-50"
        >
          {saving ? "Enregistrement..." : "Enregistrer"}
        </button>
      </form>
    </main>
  );
}

export default function EditRecipePage() {
  return <EditRecipeForm />;
}
