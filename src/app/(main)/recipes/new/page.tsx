"use client";

import { Suspense, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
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
import { ImportFromPhoto } from "@/components/ImportFromPhoto";
import { ImportFromUrl } from "@/components/ImportFromUrl";
import { emptyPhotoDraft, resolvePhotoFields, type PhotoDraft } from "@/lib/supabase/photos";
import type { ExtractedRecipeDraft } from "@/lib/recipeImport";
import type { Ingredient, Material, RecipeIngredientDraft, Tag } from "@/lib/supabase/types";
import { DeleteIcon, AddIcon, WarningIcon } from "@/components/icons";
import { NumberField } from "@/components/NumberField";
import { AutoGrowTextarea } from "@/components/AutoGrowTextarea";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { Toast } from "@/components/Toast";
import { useConfirmLeave } from "@/lib/useConfirmLeave";
import { Button } from "@/components/Button";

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
        <span className="text-h2">{title}</span>
        {action}
      </div>
      {children}
    </div>
  );
}

function NewRecipeForm({ importMode }: { importMode: "photo" | "url" | null }) {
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
  const [step, setStep] = useState<"import" | "form">(importMode ? "import" : "form");
  const [photo, setPhoto] = useState<PhotoDraft>(emptyPhotoDraft());
  const [name, setName] = useState("");
  const [servings, setServings] = useState(2);
  const [prepTimeMinutes, setPrepTimeMinutes] = useState(0);
  const [cookTimeMinutes, setCookTimeMinutes] = useState(0);
  const [steps, setSteps] = useState<string[]>([""]);
  const [ingredientRows, setIngredientRows] = useState<RecipeIngredientDraft[]>([]);
  const [tagIds, setTagIds] = useState<string[]>([]);
  const [materialIds, setMaterialIds] = useState<string[]>([]);
  const [source, setSource] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [unmatchedMaterials, setUnmatchedMaterials] = useState<string[]>([]);
  const [creatingMaterialName, setCreatingMaterialName] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{ name?: string; servings?: string }>({});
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
    name.trim() !== "" ||
    servings !== 2 ||
    prepTimeMinutes !== 0 ||
    cookTimeMinutes !== 0 ||
    steps.some((s) => s.trim() !== "") ||
    ingredientRows.length > 0 ||
    tagIds.length > 0 ||
    materialIds.length > 0 ||
    source.trim() !== "" ||
    photo.file != null;

  const { pendingHref, clearPending } = useConfirmLeave(step === "form" && isDirty && !saving);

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

  function applyDraft(draft: ExtractedRecipeDraft) {
    setName(draft.name);
    if (draft.servings != null) setServings(draft.servings);
    if (draft.prepTimeMinutes != null) setPrepTimeMinutes(draft.prepTimeMinutes);
    if (draft.cookTimeMinutes != null) setCookTimeMinutes(draft.cookTimeMinutes);
    setSteps(draft.steps.length > 0 ? draft.steps : [""]);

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
          excluded_from_calories: false,
        };
      })
    );

    const matchedMaterialIds: string[] = [];
    const unmatched: string[] = [];
    for (const materialName of draft.materials) {
      const matched = materials.find((m) => m.name.toLowerCase() === materialName.toLowerCase());
      if (matched) matchedMaterialIds.push(matched.id);
      else unmatched.push(materialName);
    }
    setMaterialIds(matchedMaterialIds);
    setUnmatchedMaterials(unmatched);
    setStep("form");
  }

  function handlePhotoImported(draft: ExtractedRecipeDraft, files: File[]) {
    if (files[0]) {
      setPhoto({
        file: files[0],
        previewUrl: URL.createObjectURL(files[0]),
        removed: false,
        focusX: 0.5,
        focusY: 0.5,
        zoomScale: 1,
      });
    }
    applyDraft(draft);
  }

  function handleUrlImported(draft: ExtractedRecipeDraft, imageUrl: string | null, sourceUrl: string) {
    if (imageUrl) {
      setPhoto({ file: null, previewUrl: imageUrl, removed: false, focusX: 0.5, focusY: 0.5, zoomScale: 1 });
    }
    setSource(sourceUrl);
    applyDraft(draft);
  }

  function updateStep(index: number, value: string) {
    setSteps((prev) => prev.map((s, i) => (i === index ? value : s)));
  }

  function removeStep(index: number) {
    setSteps((prev) => prev.filter((_, i) => i !== index));
  }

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

    const { data, error } = await supabase
      .from("recipes")
      .insert({
        name,
        servings,
        prep_time_minutes: prepTimeMinutes,
        cook_time_minutes: cookTimeMinutes,
        steps: cleanedSteps,
        source_url: source.trim() || null,
        ...photoFields,
      })
      .select("id")
      .single();

    if (error) {
      setSaving(false);
      setError("Une erreur est survenue, réessaie.");
      console.error(error);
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
            excluded_from_calories: row.excluded_from_calories,
          }))
        );

      if (ingredientsError) {
        setSaving(false);
        setError("Une erreur est survenue, réessaie.");
        console.error(ingredientsError);
        return;
      }
    }

    if (tagIds.length > 0) {
      const { error: tagsError } = await supabase
        .from("recipe_tags")
        .insert(tagIds.map((tagId) => ({ recipe_id: data.id, tag_id: tagId })));

      if (tagsError) {
        setSaving(false);
        setError("Une erreur est survenue, réessaie.");
        console.error(tagsError);
        return;
      }
    }

    if (materialIds.length > 0) {
      const { error: materialsError } = await supabase
        .from("recipe_materials")
        .insert(materialIds.map((materialId) => ({ recipe_id: data.id, material_id: materialId })));

      if (materialsError) {
        setSaving(false);
        setError("Une erreur est survenue, réessaie.");
        console.error(materialsError);
        return;
      }
    }

    setSaving(false);
    router.push(`/recipes/${data.id}?created=1`);
  }

  if (step === "import") {
    return (
      <main className="mx-auto max-w-md px-8 py-10">
        <h1 className="mb-6 text-display">Nouvelle recette</h1>
        {importMode === "url" ? (
          <ImportFromUrl
            knownIngredientNames={ingredients.map((i) => i.name)}
            onImported={handleUrlImported}
          />
        ) : (
          <ImportFromPhoto
            knownIngredientNames={ingredients.map((i) => i.name)}
            onImported={handlePhotoImported}
          />
        )}
        <button
          type="button"
          onClick={() => setStep("form")}
          className="mt-4 w-full text-center text-[13px] font-medium text-ink-muted hover:underline"
        >
          Je préfère remplir manuellement
        </button>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-2xl px-8 py-10">
      <h1 className="mb-6 text-display">Nouvelle recette</h1>

      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
        <PhotoPicker draft={photo} onChange={setPhoto} />

        <FormCard title="Informations générales">
          <div className="flex flex-col gap-3">
            <div>
              <div className="mb-1.5 text-xs font-semibold text-ink">
                Nom <span className="text-danger">*</span>
              </div>
              <input
                ref={nameRef}
                value={name}
                onChange={(e) => handleNameChange(e.target.value)}
                placeholder="Ex. Poulet frit coréen"
                className={`w-full rounded-xl border bg-surface px-3.5 py-2.5 text-[15px] text-ink outline-none focus:border-accent ${
                  fieldErrors.name ? "border-danger" : "border-border"
                }`}
              />
              {fieldErrors.name && (
                <p className="mt-1 text-xs text-danger">{fieldErrors.name}</p>
              )}
            </div>

            <div className="flex gap-3">
              <div ref={servingsRef} className="flex-1">
                <div className="mb-1.5 text-xs font-semibold text-ink">
                  Portions <span className="text-danger">*</span>
                </div>
                <NumberField
                  value={servings}
                  onChange={handleServingsChange}
                  className={`w-full rounded-xl border bg-surface px-3.5 py-2.5 text-[15px] text-ink outline-none focus:border-accent ${
                    fieldErrors.servings ? "border-danger" : "border-border"
                  }`}
                />
                {fieldErrors.servings && (
                  <p className="mt-1 text-xs text-danger">{fieldErrors.servings}</p>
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
          {unmatchedMaterials.length > 0 && (
            <ul className="mt-2 flex flex-col gap-1">
              {unmatchedMaterials.map((materialName) => (
                <li
                  key={materialName}
                  className="flex items-center gap-1.5 text-xs text-warning-tint"
                >
                  <WarningIcon className="h-3 w-3 flex-shrink-0" />
                  Matériel détecté non reconnu : « {materialName} ».
                  <button
                    type="button"
                    onClick={() => setCreatingMaterialName(materialName)}
                    className="font-medium text-accent underline-offset-2 hover:underline"
                  >
                    Créer « {materialName} »
                  </button>
                </li>
              ))}
            </ul>
          )}
        </FormCard>

        {(showMaterialDialog || creatingMaterialName) && (
          <MaterialDialog
            editing={null}
            prefillName={creatingMaterialName ?? undefined}
            onClose={() => {
              setShowMaterialDialog(false);
              setCreatingMaterialName(null);
            }}
            onSaved={(_message, material) => {
              handleMaterialCreated(material);
              if (creatingMaterialName) {
                setUnmatchedMaterials((prev) => prev.filter((name) => name !== creatingMaterialName));
                setCreatingMaterialName(null);
              }
            }}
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
                    className="mt-2.5 text-ink-muted hover:text-danger"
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

        {error && <p className="text-sm text-danger">{error}</p>}

        <Button type="submit" variant="primary" disabled={saving} className="w-full">
          {saving ? "Enregistrement..." : "Créer la recette"}
        </Button>
      </form>

      {pendingHref && (
        <ConfirmDialog
          title="Quitter le formulaire ?"
          description="Les informations saisies seront perdues."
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

function NewRecipePageInner() {
  const searchParams = useSearchParams();
  const mode = searchParams.get("mode");
  const importMode = mode === "photo" || mode === "url" ? mode : null;
  return <NewRecipeForm importMode={importMode} />;
}

export default function NewRecipePage() {
  return (
    <Suspense fallback={null}>
      <NewRecipePageInner />
    </Suspense>
  );
}
