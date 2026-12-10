"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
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
import { DeleteIcon, AddIcon } from "@/components/icons";
import { NumberField } from "@/components/NumberField";
import { AutoGrowTextarea } from "@/components/AutoGrowTextarea";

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

function NewRecipeForm({ startInPhotoImport }: { startInPhotoImport: boolean }) {
  const router = useRouter();
  const { ingredients, units } = useIngredientOptions();
  const tags = useTags();
  const materials = useMaterials();
  const [step, setStep] = useState<"import" | "form">(startInPhotoImport ? "import" : "form");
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

  function handleImported(draft: ExtractedRecipeDraft, files: File[]) {
    if (files[0]) {
      setPhoto({ file: files[0], previewUrl: URL.createObjectURL(files[0]), removed: false, focusX: 0.5, focusY: 0.5, zoomScale: 1 });
    }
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

  function updateStep(index: number, value: string) {
    setSteps((prev) => prev.map((s, i) => (i === index ? value : s)));
  }

  function removeStep(index: number) {
    setSteps((prev) => prev.filter((_, i) => i !== index));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);

    const cleanedSteps = steps.map((s) => s.trim()).filter((s) => s.length > 0);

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
        steps: cleanedSteps,
        source_url: source.trim() || null,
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

  if (step === "import") {
    return (
      <main className="mx-auto max-w-md px-8 py-10">
        <h1 className="mb-6 text-2xl font-bold text-ink">Nouvelle recette</h1>
        <ImportFromPhoto
          knownIngredientNames={ingredients.map((i) => i.name)}
          onImported={handleImported}
        />
        <button
          type="button"
          onClick={() => setStep("form")}
          className="mt-4 w-full text-center text-[13px] font-medium text-ink-muted hover:underline"
        >
          Remplir manuellement à la place
        </button>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-2xl px-8 py-10">
      <h1 className="mb-6 text-2xl font-bold text-ink">Nouvelle recette</h1>

      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
        <PhotoPicker draft={photo} onChange={setPhoto} />

        <FormCard title="Informations générales">
          <div className="flex flex-col gap-3">
            <div>
              <div className="mb-1.5 text-xs font-semibold text-ink">Nom</div>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex. Poulet frit coréen"
                className="w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-[15px] text-ink outline-none focus:border-accent"
              />
            </div>

            <div className="flex gap-3">
              <div className="flex-1">
                <div className="mb-1.5 text-xs font-semibold text-ink">Portions</div>
                <NumberField value={servings} onChange={setServings} />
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
            <Link href="/tags" className="text-xs text-accent underline">
              Gérer les tags
            </Link>
          }
        >
          <TagPicker tags={tags} selectedIds={tagIds} onChange={setTagIds} />
        </FormCard>

        <FormCard
          title="Ingrédients"
          action={
            <Link href="/ingredients" className="text-xs text-accent underline">
              Gérer les ingrédients
            </Link>
          }
        >
          <RecipeIngredientsEditor
            rows={ingredientRows}
            onChange={setIngredientRows}
            ingredients={ingredients}
            units={units}
            servings={servings}
          />
        </FormCard>

        <FormCard
          title="Matériel"
          action={
            <Link href="/materials" className="text-xs text-accent underline">
              Gérer le matériel
            </Link>
          }
        >
          <MaterialPicker
            materials={materials}
            selectedIds={materialIds}
            onChange={setMaterialIds}
          />
          {unmatchedMaterials.length > 0 && (
            <p className="mt-2 text-xs text-amber-600">
              Matériel détecté non reconnu : {unmatchedMaterials.join(", ")}. Ajoute-le via
              &quot;Gérer le matériel&quot; si besoin.
            </p>
          )}
        </FormCard>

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

        <FormCard title="Source (optionnel)">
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
          className="rounded-xl bg-accent px-3 py-3 font-semibold text-white disabled:opacity-50"
        >
          {saving ? "Enregistrement..." : "Créer la recette"}
        </button>
      </form>
    </main>
  );
}

function NewRecipePageInner() {
  const searchParams = useSearchParams();
  return <NewRecipeForm startInPhotoImport={searchParams.get("mode") === "photo"} />;
}

export default function NewRecipePage() {
  return (
    <Suspense fallback={null}>
      <NewRecipePageInner />
    </Suspense>
  );
}
