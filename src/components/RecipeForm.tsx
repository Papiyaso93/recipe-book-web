"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  RecipeIngredientsEditor,
  type useIngredientOptions,
} from "@/components/RecipeIngredientsEditor";
import { IngredientDialog } from "@/components/IngredientDialog";
import { TagPicker, type useTagCategories, type useTags } from "@/components/TagPicker";
import { TagDialog } from "@/components/TagDialog";
import { MaterialPicker, type useMaterials } from "@/components/MaterialPicker";
import { MaterialDialog } from "@/components/MaterialDialog";
import { PhotoPicker } from "@/components/PhotoPicker";
import { resolvePhotoFields, type PhotoDraft } from "@/lib/supabase/photos";
import type { Ingredient, Material, RecipeIngredientDraft, Tag } from "@/lib/supabase/types";
import { DeleteIcon, AddIcon, WarningIcon, BackIcon } from "@/components/icons";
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

export interface RecipeFormValues {
  name: string;
  servings: number;
  prepTimeMinutes: number;
  cookTimeMinutes: number;
  steps: string[];
  ingredientRows: RecipeIngredientDraft[];
  tagIds: string[];
  materialIds: string[];
  source: string;
  photo: PhotoDraft;
}

export function emptyRecipeFormValues(photo: PhotoDraft): RecipeFormValues {
  return {
    name: "",
    servings: 2,
    prepTimeMinutes: 0,
    cookTimeMinutes: 0,
    steps: [""],
    ingredientRows: [],
    tagIds: [],
    materialIds: [],
    source: "",
    photo,
  };
}

interface RecipeFormProps {
  heading: string;
  backLink?: { href: string; label: string };
  submitLabel: string;
  savingLabel: string;
  leaveDescription: string;
  initialValues: RecipeFormValues;
  initialUnmatchedMaterials?: string[];
  ownerId: string;
  ingredients: ReturnType<typeof useIngredientOptions>["ingredients"];
  units: ReturnType<typeof useIngredientOptions>["units"];
  ingredientGroups: ReturnType<typeof useIngredientOptions>["groups"];
  addIngredient: ReturnType<typeof useIngredientOptions>["addIngredient"];
  tags: ReturnType<typeof useTags>[0];
  addTag: ReturnType<typeof useTags>[1];
  tagCategories: ReturnType<typeof useTagCategories>[0];
  addTagCategory: ReturnType<typeof useTagCategories>[1];
  materials: ReturnType<typeof useMaterials>[0];
  addMaterial: ReturnType<typeof useMaterials>[1];
  onSave: (payload: {
    name: string;
    servings: number;
    prepTimeMinutes: number;
    cookTimeMinutes: number;
    steps: string[];
    photoFields: Awaited<ReturnType<typeof resolvePhotoFields>>;
    ingredientRows: RecipeIngredientDraft[];
    tagIds: string[];
    materialIds: string[];
    source: string;
  }) => Promise<string>;
}

export function RecipeForm({
  heading,
  backLink,
  submitLabel,
  savingLabel,
  leaveDescription,
  initialValues,
  initialUnmatchedMaterials = [],
  ownerId,
  ingredients,
  units,
  ingredientGroups,
  addIngredient,
  tags,
  addTag,
  tagCategories,
  addTagCategory,
  materials,
  addMaterial,
  onSave,
}: RecipeFormProps) {
  const router = useRouter();
  const [showTagDialog, setShowTagDialog] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [showMaterialDialog, setShowMaterialDialog] = useState(false);
  const [showIngredientDialog, setShowIngredientDialog] = useState(false);
  const [photo, setPhoto] = useState<PhotoDraft>(initialValues.photo);
  const [name, setName] = useState(initialValues.name);
  const [servings, setServings] = useState(initialValues.servings);
  const [prepTimeMinutes, setPrepTimeMinutes] = useState(initialValues.prepTimeMinutes);
  const [cookTimeMinutes, setCookTimeMinutes] = useState(initialValues.cookTimeMinutes);
  const [steps, setSteps] = useState<string[]>(initialValues.steps);
  const [ingredientRows, setIngredientRows] = useState<RecipeIngredientDraft[]>(
    initialValues.ingredientRows
  );
  const [tagIds, setTagIds] = useState<string[]>(initialValues.tagIds);
  const [materialIds, setMaterialIds] = useState<string[]>(initialValues.materialIds);
  const [source, setSource] = useState(initialValues.source);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [unmatchedMaterials, setUnmatchedMaterials] = useState<string[]>(
    initialUnmatchedMaterials
  );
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
    name !== initialValues.name ||
    servings !== initialValues.servings ||
    prepTimeMinutes !== initialValues.prepTimeMinutes ||
    cookTimeMinutes !== initialValues.cookTimeMinutes ||
    JSON.stringify(steps) !== JSON.stringify(initialValues.steps) ||
    JSON.stringify(ingredientRows) !== JSON.stringify(initialValues.ingredientRows) ||
    JSON.stringify(tagIds) !== JSON.stringify(initialValues.tagIds) ||
    JSON.stringify(materialIds) !== JSON.stringify(initialValues.materialIds) ||
    source !== initialValues.source ||
    photo.file != null ||
    photo.removed ||
    photo.focusX !== initialValues.photo.focusX ||
    photo.focusY !== initialValues.photo.focusY ||
    photo.zoomScale !== initialValues.photo.zoomScale;

  const { pendingHref, clearPending } = useConfirmLeave(isDirty && !saving);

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

    try {
      const href = await onSave({
        name,
        servings,
        prepTimeMinutes,
        cookTimeMinutes,
        steps: cleanedSteps,
        photoFields,
        ingredientRows,
        tagIds,
        materialIds,
        source,
      });
      router.push(href);
    } catch (saveError) {
      setSaving(false);
      setError("Une erreur est survenue, réessaie.");
      console.error(saveError);
    }
  }

  return (
    <main className="mx-auto max-w-2xl px-4 py-10 md:px-8">
      {backLink && (
        <a
          href={backLink.href}
          className="inline-flex items-center gap-1 text-[13px] font-semibold text-accent"
        >
          <BackIcon className="h-4 w-4" />
          {backLink.label}
        </a>
      )}

      <h1 className={`${backLink ? "mt-4" : ""} mb-6 text-display`}>{heading}</h1>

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
                <div className="mb-1.5 text-xs font-semibold text-ink">
                  <span className="md:hidden">Préparation</span>
                  <span className="hidden md:inline">Préparation (min)</span>
                </div>
                <div className="relative">
                  <NumberField
                    value={prepTimeMinutes}
                    onChange={setPrepTimeMinutes}
                    className="w-full rounded-xl border border-border bg-surface py-2.5 pl-3.5 pr-10 text-[15px] text-ink outline-none focus:border-accent md:pr-3.5"
                  />
                  <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-[13px] text-ink-muted md:hidden">
                    min
                  </span>
                </div>
              </div>
              <div className="flex-1">
                <div className="mb-1.5 text-xs font-semibold text-ink">
                  <span className="md:hidden">Cuisson</span>
                  <span className="hidden md:inline">Cuisson (min)</span>
                </div>
                <div className="relative">
                  <NumberField
                    value={cookTimeMinutes}
                    onChange={setCookTimeMinutes}
                    className="w-full rounded-xl border border-border bg-surface py-2.5 pl-3.5 pr-10 text-[15px] text-ink outline-none focus:border-accent md:pr-3.5"
                  />
                  <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-[13px] text-ink-muted md:hidden">
                    min
                  </span>
                </div>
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
            ownerId={ownerId}
            servings={servings}
            onIngredientCreated={handleIngredientCreated}
          />
        </FormCard>

        {showIngredientDialog && (
          <IngredientDialog
            editing={null}
            ownerId={ownerId}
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
          <AutoGrowTextarea
            value={source}
            onChange={setSource}
            placeholder="Lien ou référence (livre, page...)"
            className="w-full resize-none overflow-hidden rounded-xl border border-border bg-surface px-3.5 py-2.5 text-[13px] text-ink outline-none focus:border-accent"
          />
        </FormCard>

        {error && <p className="text-sm text-danger">{error}</p>}

        <Button type="submit" variant="primary" disabled={saving} className="w-full">
          {saving ? savingLabel : submitLabel}
        </Button>
      </form>

      {pendingHref && (
        <ConfirmDialog
          title="Quitter le formulaire ?"
          description={leaveDescription}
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
