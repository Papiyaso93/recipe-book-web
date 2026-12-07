"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { AuthGate } from "@/components/AuthGate";
import { supabase } from "@/lib/supabase/client";
import {
  RecipeIngredientsEditor,
  useIngredientOptions,
} from "@/components/RecipeIngredientsEditor";
import { TagPicker, useTags } from "@/components/TagPicker";
import { MaterialPicker, useMaterials } from "@/components/MaterialPicker";
import { PhotoPicker } from "@/components/PhotoPicker";
import { ImportFromPhoto } from "@/components/ImportFromPhoto";
import { emptyPhotoDraft, resolvePhotoFields, type PhotoDraft } from "@/lib/supabase/photos";
import type { ExtractedRecipeDraft } from "@/lib/recipeImport";
import type { RecipeIngredientDraft } from "@/lib/supabase/types";

function NewRecipeForm() {
  const router = useRouter();
  const { ingredients, units } = useIngredientOptions();
  const tags = useTags();
  const materials = useMaterials();
  const [photo, setPhoto] = useState<PhotoDraft>(emptyPhotoDraft());
  const [name, setName] = useState("");
  const [servings, setServings] = useState(2);
  const [prepTimeMinutes, setPrepTimeMinutes] = useState(0);
  const [cookTimeMinutes, setCookTimeMinutes] = useState(0);
  const [stepsText, setStepsText] = useState("");
  const [ingredientRows, setIngredientRows] = useState<RecipeIngredientDraft[]>([]);
  const [tagIds, setTagIds] = useState<string[]>([]);
  const [materialIds, setMaterialIds] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [unmatchedMaterials, setUnmatchedMaterials] = useState<string[]>([]);

  function handleImported(draft: ExtractedRecipeDraft, files: File[]) {
    if (files[0]) {
      setPhoto({ file: files[0], previewUrl: URL.createObjectURL(files[0]), removed: false, focusX: 0.5, focusY: 0.5, zoomScale: 1 });
    }
    setName(draft.name);
    if (draft.servings != null) setServings(draft.servings);
    if (draft.prepTimeMinutes != null) setPrepTimeMinutes(draft.prepTimeMinutes);
    if (draft.cookTimeMinutes != null) setCookTimeMinutes(draft.cookTimeMinutes);
    setStepsText(draft.steps.join("\n"));

    setIngredientRows(
      draft.ingredients.map((line) => {
        const matched = line.matchedName
          ? ingredients.find((i) => i.name.toLowerCase() === line.matchedName!.toLowerCase())
          : undefined;
        const matchedUnit = line.unit
          ? units.find((u) => u.short_label.toLowerCase() === line.unit!.toLowerCase())
          : undefined;
        return {
          ingredient_id: matched?.id ?? null,
          raw_name: matched ? "" : line.name,
          quantity: line.quantity ?? 0,
          unit_id: matchedUnit?.id ?? null,
        };
      })
    );

    const matchedMaterialIds: string[] = [];
    const unmatched: string[] = [];
    for (const name of draft.materials) {
      const matched = materials.find((m) => m.name.toLowerCase() === name.toLowerCase());
      if (matched) matchedMaterialIds.push(matched.id);
      else unmatched.push(name);
    }
    setMaterialIds(matchedMaterialIds);
    setUnmatchedMaterials(unmatched);
  }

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

    const { data, error } = await supabase
      .from("recipes")
      .insert({
        name,
        servings,
        prep_time_minutes: prepTimeMinutes,
        cook_time_minutes: cookTimeMinutes,
        steps,
        ...photoFields,
      })
      .select("id")
      .single();

    if (error) {
      setSaving(false);
      setError(error.message);
      return;
    }

    const validRows = ingredientRows.filter(
      (row) => row.ingredient_id || row.raw_name.trim().length > 0
    );

    if (validRows.length > 0) {
      const { error: ingredientsError } = await supabase
        .from("recipe_ingredients")
        .insert(
          validRows.map((row, index) => ({
            recipe_id: data.id,
            ingredient_id: row.ingredient_id,
            raw_name: row.ingredient_id ? null : row.raw_name.trim(),
            quantity: row.quantity,
            unit_id: row.unit_id,
            position: index,
          }))
        );

      if (ingredientsError) {
        setSaving(false);
        setError(ingredientsError.message);
        return;
      }
    }

    if (tagIds.length > 0) {
      const { error: tagsError } = await supabase
        .from("recipe_tags")
        .insert(tagIds.map((tagId) => ({ recipe_id: data.id, tag_id: tagId })));

      if (tagsError) {
        setSaving(false);
        setError(tagsError.message);
        return;
      }
    }

    if (materialIds.length > 0) {
      const { error: materialsError } = await supabase
        .from("recipe_materials")
        .insert(materialIds.map((materialId) => ({ recipe_id: data.id, material_id: materialId })));

      if (materialsError) {
        setSaving(false);
        setError(materialsError.message);
        return;
      }
    }

    router.push(`/recipes/${data.id}`);
  }

  return (
    <main className="mx-auto max-w-xl px-6 py-10">
      <h1 className="mb-6 text-2xl font-bold">Nouvelle recette</h1>

      <div className="mb-6">
        <ImportFromPhoto
          knownIngredientNames={ingredients.map((i) => i.name)}
          onImported={handleImported}
        />
      </div>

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
          {unmatchedMaterials.length > 0 && (
            <p className="text-xs text-amber-600">
              Matériel détecté non reconnu : {unmatchedMaterials.join(", ")}. Ajoute-le via
              &quot;Gérer le matériel&quot; si besoin.
            </p>
          )}
        </div>

        <label className="flex flex-col gap-1">
          <span className="text-sm font-medium">
            Étapes (une par ligne)
          </span>
          <textarea
            rows={6}
            value={stepsText}
            onChange={(e) => setStepsText(e.target.value)}
            className="rounded-lg border border-neutral-300 px-3 py-2"
          />
        </label>

        {error && <p className="text-sm text-red-600">{error}</p>}

        <button
          type="submit"
          disabled={saving}
          className="rounded-lg bg-green-700 px-3 py-2 font-medium text-white disabled:opacity-50"
        >
          {saving ? "Enregistrement..." : "Créer la recette"}
        </button>
      </form>
    </main>
  );
}

export default function NewRecipePage() {
  return (
    <AuthGate>
      <NewRecipeForm />
    </AuthGate>
  );
}
