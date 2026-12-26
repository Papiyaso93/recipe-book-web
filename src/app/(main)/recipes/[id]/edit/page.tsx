"use client";

import { useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/lib/supabase/client";
import { useSession } from "@/lib/supabase/useSession";
import {
  RecipeIngredientsEditor,
  useIngredientOptions,
} from "@/components/RecipeIngredientsEditor";
import { IngredientDialog } from "@/components/IngredientDialog";
import { TagPicker, useTagCategories, useTags } from "@/components/TagPicker";
import { TagDialog } from "@/components/TagDialog";
import { MaterialPicker, useMaterials } from "@/components/MaterialPicker";
import { MaterialDialog } from "@/components/MaterialDialog";
import { PhotoPicker } from "@/components/PhotoPicker";
import { emptyPhotoDraft, photoDraftFromRecipe, resolvePhotoFields, type PhotoDraft } from "@/lib/supabase/photos";
import type { Ingredient, Material, RecipeIngredientDraft, Tag } from "@/lib/supabase/types";
import { DeleteIcon, AddIcon } from "@/components/icons";
import { NumberField } from "@/components/NumberField";
import { AutoGrowTextarea } from "@/components/AutoGrowTextarea";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { Toast } from "@/components/Toast";
import { useConfirmLeave } from "@/lib/useConfirmLeave";

function FormCard({
  title,
  action,
  children,
}: {
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-border bg-surface p-5">
      <div className="mb-4 flex items-center justify-between">
        <span className="text-[15px] font-bold text-ink">{title}</span>
        {action}
      </div>
      {children}
    </div>
  );
}

interface EditSnapshot {
  name: string;
  servings: number;
  prepTimeMinutes: number;
  cookTimeMinutes: number;
  steps: string[];
  ingredientRows: RecipeIngredientDraft[];
  tagIds: string[];
  materialIds: string[];
  source: string;
  photoFocusX: number;
  photoFocusY: number;
  photoZoomScale: number;
}

function EditRecipeForm() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { session } = useSession();
  const { ingredients, units, groups: ingredientGroups, addIngredient } = useIngredientOptions();
  const [tags, addTag] = useTags();
  const [tagCategories, addTagCategory] = useTagCategories();
  const [showTagDialog, setShowTagDialog] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [materials, addMaterial] = useMaterials();
  const [showMaterialDialog, setShowMaterialDialog] = useState(false);
  const [showIngredientDialog, setShowIngredientDialog] = useState(false);
  const [photo, setPhoto] = useState<PhotoDraft>(emptyPhotoDraft());

  const [loading, setLoading] = useState(true);
  const [name, setName] = useState("");
  const [servings, setServings] = useState(2);
  const [prepTimeMinutes, setPrepTimeMinutes] = useState(0);
  const [cookTimeMinutes, setCookTimeMinutes] = useState(0);
  const [steps, setSteps] = useState<string[]>([""]);
  const [source, setSource] = useState("");
  const [ingredientRows, setIngredientRows] = useState<RecipeIngredientDraft[]>([]);
  const [tagIds, setTagIds] = useState<string[]>([]);
  const [materialIds, setMaterialIds] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{ name?: string; servings?: string }>({});
  const [initial, setInitial] = useState<EditSnapshot | null>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const servingsRef = useRef<HTMLDivElement>(null);

  const defaultTagCategoryId =
    tagCategories.find((c) => c.owner_id === null && c.name === "Autre")?.id ??
    tagCategories[0]?.id ??
    "";

  function handleTagCreated(tag: Tag) {
    addTag(tag);
    setTagIds((prev) => [...prev, tag.id]);
    setToastMessage("Tag ajouté");
  }

  function handleMaterialCreated(material: Material) {
    addMaterial(material);
    setMaterialIds((prev) => [...prev, material.id]);
    setToastMessage("Matériel ajouté");
  }

  const defaultIngredientGroupId =
    ingredientGroups.find((g) => g.name === "Autres ingrédients")?.id ?? ingredientGroups[0]?.id ?? "";

  function handleIngredientCreated(ingredient: Ingredient) {
    addIngredient(ingredient);
    setToastMessage("Ingrédient ajouté");
  }

  const isDirty =
    initial != null &&
    (name !== initial.name ||
      servings !== initial.servings ||
      prepTimeMinutes !== initial.prepTimeMinutes ||
      cookTimeMinutes !== initial.cookTimeMinutes ||
      JSON.stringify(steps) !== JSON.stringify(initial.steps) ||
      JSON.stringify(ingredientRows) !== JSON.stringify(initial.ingredientRows) ||
      JSON.stringify(tagIds) !== JSON.stringify(initial.tagIds) ||
      JSON.stringify(materialIds) !== JSON.stringify(initial.materialIds) ||
      source !== initial.source ||
      photo.file != null ||
      photo.removed ||
      photo.focusX !== initial.photoFocusX ||
      photo.focusY !== initial.photoFocusY ||
      photo.zoomScale !== initial.photoZoomScale);

  const { pendingHref, clearPending } = useConfirmLeave(!loading && isDirty && !saving);

  function validate(): { name?: string; servings?: string } {
    const errors: { name?: string; servings?: string } = {};
    if (!name.trim()) errors.name = "Le nom est obligatoire.";
    if (servings < 1) errors.servings = "Il faut au moins 1 portion.";
    return errors;
  }

  function handleNameChange(value: string) {
    setName(value);
    if (fieldErrors.name) {
      setFieldErrors((prev) => ({ ...prev, name: value.trim() ? undefined : prev.name }));
    }
  }

  function handleServingsChange(value: number) {
    setServings(value);
    if (fieldErrors.servings) {
      setFieldErrors((prev) => ({ ...prev, servings: value >= 1 ? undefined : prev.servings }));
    }
  }

  function updateStep(index: number, value: string) {
    setSteps((prev) => prev.map((s, i) => (i === index ? value : s)));
  }

  function removeStep(index: number) {
    setSteps((prev) => prev.filter((_, i) => i !== index));
  }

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

      const loadedSteps = recipe && recipe.steps.length > 0 ? recipe.steps : [""];
      const loadedRows: RecipeIngredientDraft[] = (recipeIngredients ?? []).map((row) => ({
        ingredient_id: row.ingredient_id,
        raw_name: row.raw_name ?? "",
        quantity: row.quantity,
        unit_id: row.unit_id,
        excluded_from_calories: row.excluded_from_calories,
      }));
      const loadedTagIds = (recipeTags ?? []).map((row) => row.tag_id);
      const loadedMaterialIds = (recipeMaterials ?? []).map((row) => row.material_id);
      const loadedPhoto = recipe ? photoDraftFromRecipe(recipe) : emptyPhotoDraft();

      if (recipe) {
        setName(recipe.name);
        setServings(recipe.servings);
        setPrepTimeMinutes(recipe.prep_time_minutes);
        setCookTimeMinutes(recipe.cook_time_minutes);
        setSource(recipe.source_url ?? "");
      }
      setSteps(loadedSteps);
      setIngredientRows(loadedRows);
      setTagIds(loadedTagIds);
      setMaterialIds(loadedMaterialIds);
      setPhoto(loadedPhoto);

      setInitial({
        name: recipe?.name ?? "",
        servings: recipe?.servings ?? 2,
        prepTimeMinutes: recipe?.prep_time_minutes ?? 0,
        cookTimeMinutes: recipe?.cook_time_minutes ?? 0,
        steps: loadedSteps,
        ingredientRows: loadedRows,
        tagIds: loadedTagIds,
        materialIds: loadedMaterialIds,
        source: recipe?.source_url ?? "",
        photoFocusX: loadedPhoto.focusX,
        photoFocusY: loadedPhoto.focusY,
        photoZoomScale: loadedPhoto.zoomScale,
      });

      setLoading(false);
    }
    load();

    return () => {
      cancelled = true;
    };
  }, [id]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const errors = validate();
    if (errors.name || errors.servings) {
      setFieldErrors(errors);
      const target = errors.name ? nameRef.current : servingsRef.current;
      target?.scrollIntoView({ behavior: "smooth", block: "center" });
      if (errors.name) nameRef.current?.focus();
      return;
    }
    setFieldErrors({});
    setSaving(true);

    const cleanedSteps = steps.map((s) => s.trim()).filter((s) => s.length > 0);

    let photoFields;
    try {
      photoFields = await resolvePhotoFields(photo);
    } catch (photoError) {
      setSaving(false);
      setError("La photo n'a pas pu être envoyée. Réessaie.");
      console.error(photoError);
      return;
    }

    const { error: updateError } = await supabase
      .from("recipes")
      .update({
        name,
        servings,
        prep_time_minutes: prepTimeMinutes,
        cook_time_minutes: cookTimeMinutes,
        steps: cleanedSteps,
        source_url: source.trim() || null,
        ...photoFields,
      })
      .eq("id", id);

    if (updateError) {
      setSaving(false);
      setError("Une erreur est survenue, réessaie.");
      console.error(updateError);
      return;
    }

    const { error: deleteError } = await supabase
      .from("recipe_ingredients")
      .delete()
      .eq("recipe_id", id);

    if (deleteError) {
      setSaving(false);
      setError("Une erreur est survenue, réessaie.");
      console.error(deleteError);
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
            excluded_from_calories: row.excluded_from_calories,
          }))
        );

      if (insertError) {
        setSaving(false);
        setError("Une erreur est survenue, réessaie.");
        console.error(insertError);
        return;
      }
    }

    const { error: deleteTagsError } = await supabase
      .from("recipe_tags")
      .delete()
      .eq("recipe_id", id);

    if (deleteTagsError) {
      setSaving(false);
      setError("Une erreur est survenue, réessaie.");
      console.error(deleteTagsError);
      return;
    }

    if (tagIds.length > 0) {
      const { error: tagsError } = await supabase
        .from("recipe_tags")
        .insert(tagIds.map((tagId) => ({ recipe_id: id, tag_id: tagId })));

      if (tagsError) {
        setSaving(false);
        setError("Une erreur est survenue, réessaie.");
        console.error(tagsError);
        return;
      }
    }

    const { error: deleteMaterialsError } = await supabase
      .from("recipe_materials")
      .delete()
      .eq("recipe_id", id);

    if (deleteMaterialsError) {
      setSaving(false);
      setError("Une erreur est survenue, réessaie.");
      console.error(deleteMaterialsError);
      return;
    }

    if (materialIds.length > 0) {
      const { error: materialsError } = await supabase
        .from("recipe_materials")
        .insert(materialIds.map((materialId) => ({ recipe_id: id, material_id: materialId })));

      if (materialsError) {
        setSaving(false);
        setError("Une erreur est survenue, réessaie.");
        console.error(materialsError);
        return;
      }
    }

    setSaving(false);
    router.push(`/recipes/${id}?updated=1`);
  }

  if (loading) {
    return (
      <main className="mx-auto max-w-2xl px-8 py-10">
        <p className="text-sm text-ink-muted">Chargement...</p>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-2xl px-8 py-10">
      <Link href={`/recipes/${id}`} className="text-sm text-ink-muted underline">
        ← Retour à la recette
      </Link>

      <h1 className="mt-4 mb-6 text-2xl font-bold text-ink">Modifier la recette</h1>

      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
        <PhotoPicker draft={photo} onChange={setPhoto} />

        <FormCard title="Informations générales">
          <div className="flex flex-col gap-3">
            <div>
              <div className="mb-1.5 text-xs font-semibold text-ink">
                Nom <span className="text-red-500">*</span>
              </div>
              <input
                ref={nameRef}
                value={name}
                onChange={(e) => handleNameChange(e.target.value)}
                placeholder="Ex. Poulet frit coréen"
                className={`w-full rounded-xl border bg-surface px-3.5 py-2.5 text-[15px] text-ink outline-none focus:border-accent ${
                  fieldErrors.name ? "border-red-400" : "border-border"
                }`}
              />
              {fieldErrors.name && (
                <p className="mt-1 text-xs text-red-600">{fieldErrors.name}</p>
              )}
            </div>

            <div className="flex gap-3">
              <div ref={servingsRef} className="flex-1">
                <div className="mb-1.5 text-xs font-semibold text-ink">
                  Portions <span className="text-red-500">*</span>
                </div>
                <NumberField
                  value={servings}
                  onChange={handleServingsChange}
                  className={`w-full rounded-xl border bg-surface px-3.5 py-2.5 text-[15px] text-ink outline-none focus:border-accent ${
                    fieldErrors.servings ? "border-red-400" : "border-border"
                  }`}
                />
                {fieldErrors.servings && (
                  <p className="mt-1 text-xs text-red-600">{fieldErrors.servings}</p>
                )}
              </div>
              <div className="flex-1">
                <div className="mb-1.5 text-xs font-semibold text-ink">Préparation (min)</div>
                <NumberField value={prepTimeMinutes} onChange={setPrepTimeMinutes} />
              </div>
              <div className="flex-1">
                <div className="mb-1.5 text-xs font-semibold text-ink">Cuisson (min)</div>
                <NumberField value={cookTimeMinutes} onChange={setCookTimeMinutes} />
              </div>
            </div>
          </div>
        </FormCard>

        <FormCard
          title="Tags"
          action={
            <button
              type="button"
              onClick={() => setShowTagDialog(true)}
              className="flex items-center gap-1 text-xs font-semibold text-accent"
            >
              <AddIcon className="h-3.5 w-3.5" />
              Ajouter un tag
            </button>
          }
        >
          <TagPicker
            tags={tags}
            categories={tagCategories}
            selectedIds={tagIds}
            onChange={setTagIds}
          />
        </FormCard>

        {showTagDialog && (
          <TagDialog
            editing={null}
            categories={tagCategories}
            defaultCategoryId={defaultTagCategoryId}
            onClose={() => setShowTagDialog(false)}
            onSaved={(_message, tag) => handleTagCreated(tag)}
            onCategoryCreated={addTagCategory}
          />
        )}

        <FormCard
          title="Ingrédients"
          action={
            <button
              type="button"
              onClick={() => setShowIngredientDialog(true)}
              className="flex items-center gap-1 text-xs font-semibold text-accent"
            >
              <AddIcon className="h-3.5 w-3.5" />
              Ajouter un ingrédient
            </button>
          }
        >
          <RecipeIngredientsEditor
            rows={ingredientRows}
            onChange={setIngredientRows}
            ingredients={ingredients}
            units={units}
            groups={ingredientGroups}
            ownerId={session?.user.id ?? ""}
            servings={servings}
            onIngredientCreated={handleIngredientCreated}
          />
        </FormCard>

        {showIngredientDialog && (
          <IngredientDialog
            editing={null}
            ownerId={session?.user.id ?? ""}
            groups={ingredientGroups}
            ingredients={ingredients}
            defaultGroupId={defaultIngredientGroupId}
            onClose={() => setShowIngredientDialog(false)}
            onSaved={(_message, ingredient) => handleIngredientCreated(ingredient)}
          />
        )}

        <FormCard
          title="Matériels"
          action={
            <button
              type="button"
              onClick={() => setShowMaterialDialog(true)}
              className="flex items-center gap-1 text-xs font-semibold text-accent"
            >
              <AddIcon className="h-3.5 w-3.5" />
              Ajouter un matériel
            </button>
          }
        >
          <MaterialPicker
            materials={materials}
            selectedIds={materialIds}
            onChange={setMaterialIds}
          />
        </FormCard>

        {showMaterialDialog && (
          <MaterialDialog
            editing={null}
            onClose={() => setShowMaterialDialog(false)}
            onSaved={(_message, material) => handleMaterialCreated(material)}
          />
        )}

        <FormCard title="Étapes">
          <div className="flex flex-col gap-2.5">
            {steps.map((stepText, index) => (
              <div key={index} className="flex items-start gap-2">
                <span className="mt-2.5 flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full bg-background text-[11px] text-ink-muted">
                  {index + 1}
                </span>
                <AutoGrowTextarea
                  value={stepText}
                  onChange={(value) => updateStep(index, value)}
                  className="flex-1 resize-none overflow-hidden rounded-xl border border-border bg-surface px-3.5 py-2 text-[13px] text-ink outline-none focus:border-accent"
                />
                {steps.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeStep(index)}
                    className="mt-2.5 text-ink-muted hover:text-red-600"
                  >
                    <DeleteIcon className="h-4 w-4" />
                  </button>
                )}
              </div>
            ))}
            <button
              type="button"
              onClick={() => setSteps((prev) => [...prev, ""])}
              className="flex items-center gap-1.5 self-start text-[13px] font-medium text-accent hover:underline"
            >
              <AddIcon className="h-3.5 w-3.5" />
              Ajouter une étape
            </button>
          </div>
        </FormCard>

        <FormCard title="Source">
          <input
            value={source}
            onChange={(e) => setSource(e.target.value)}
            placeholder="Lien ou référence (livre, page...)"
            className="w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-[13px] text-ink outline-none focus:border-accent"
          />
        </FormCard>

        {error && <p className="text-sm text-red-600">{error}</p>}

        <button
          type="submit"
          disabled={saving}
          className="w-full rounded-xl bg-accent px-4 py-2 text-[13px] font-semibold text-white disabled:opacity-50"
        >
          {saving ? "Enregistrement..." : "Modifier la recette"}
        </button>
      </form>

      {pendingHref && (
        <ConfirmDialog
          title="Quitter le formulaire ?"
          description="Les modifications non enregistrées seront perdues."
          confirmLabel="Quitter"
          cancelLabel="Rester"
          onConfirm={() => {
            const href = pendingHref;
            clearPending();
            router.push(href);
          }}
          onCancel={clearPending}
        />
      )}

      <Toast message={toastMessage} onHide={() => setToastMessage(null)} />
    </main>
  );
}

export default function EditRecipePage() {
  return <EditRecipeForm />;
}
