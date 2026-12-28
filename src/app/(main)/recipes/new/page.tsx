"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { BackIcon } from "@/components/icons";
import { useSearchParams } from "next/navigation";
import { supabase } from "@/lib/supabase/client";
import { useSession } from "@/lib/supabase/useSession";
import { useIngredientOptions } from "@/components/RecipeIngredientsEditor";
import { useTagCategories, useTags } from "@/components/TagPicker";
import { useMaterials } from "@/components/MaterialPicker";
import { ImportFromPhoto } from "@/components/ImportFromPhoto";
import { ImportFromUrl } from "@/components/ImportFromUrl";
import { emptyPhotoDraft, type PhotoDraft } from "@/lib/supabase/photos";
import { ensureDisplayableImageFile } from "@/lib/heic";
import type { ExtractedRecipeDraft } from "@/lib/recipeImport";
import { RecipeForm, emptyRecipeFormValues, type RecipeFormValues } from "@/components/RecipeForm";

function NewRecipeForm({ importMode }: { importMode: "photo" | "url" | null }) {
  const { session } = useSession();
  const { ingredients, units, groups: ingredientGroups, addIngredient } = useIngredientOptions();
  const [tags, addTag] = useTags();
  const [tagCategories, addTagCategory] = useTagCategories();
  const [materials, addMaterial] = useMaterials();
  const [step, setStep] = useState<"import" | "form">(importMode ? "import" : "form");
  const [draftValues, setDraftValues] = useState<RecipeFormValues>(() =>
    emptyRecipeFormValues(emptyPhotoDraft())
  );
  const [unmatchedMaterials, setUnmatchedMaterials] = useState<string[]>([]);

  function applyDraft(draft: ExtractedRecipeDraft, photo: PhotoDraft, source: string) {
    const ingredientRows = draft.ingredients.map((line) => {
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
    });

    const matchedMaterialIds: string[] = [];
    const unmatched: string[] = [];
    for (const materialName of draft.materials) {
      const matched = materials.find((m) => m.name.toLowerCase() === materialName.toLowerCase());
      if (matched) matchedMaterialIds.push(matched.id);
      else unmatched.push(materialName);
    }

    setDraftValues({
      name: draft.name,
      servings: draft.servings ?? 2,
      prepTimeMinutes: draft.prepTimeMinutes ?? 0,
      cookTimeMinutes: draft.cookTimeMinutes ?? 0,
      steps: draft.steps.length > 0 ? draft.steps : [""],
      ingredientRows,
      tagIds: [],
      materialIds: matchedMaterialIds,
      source,
      photo,
    });
    setUnmatchedMaterials(unmatched);
    setStep("form");
  }

  async function handlePhotoImported(draft: ExtractedRecipeDraft, files: File[]) {
    let photo = emptyPhotoDraft();
    if (files[0]) {
      const displayable = await ensureDisplayableImageFile(files[0]);
      photo = {
        file: displayable,
        previewUrl: URL.createObjectURL(displayable),
        removed: false,
        focusX: 0.5,
        focusY: 0.5,
        zoomScale: 1,
      };
    }
    applyDraft(draft, photo, "");
  }

  function handleUrlImported(draft: ExtractedRecipeDraft, imageUrl: string | null, sourceUrl: string) {
    const photo: PhotoDraft = imageUrl
      ? { file: null, previewUrl: imageUrl, removed: false, focusX: 0.5, focusY: 0.5, zoomScale: 1 }
      : emptyPhotoDraft();
    applyDraft(draft, photo, sourceUrl);
  }

  if (step === "import") {
    return (
      <main className="mx-auto max-w-md px-4 py-10 md:px-8">
        <Link href="/" className="inline-flex items-center gap-1 text-[13px] font-semibold text-accent">
          <BackIcon className="h-4 w-4" />
          Retour
        </Link>
        <h1 className="mb-6 mt-4 text-display">Nouvelle recette</h1>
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
    <RecipeForm
      heading="Nouvelle recette"
      backLink={{ href: "/", label: "Retour" }}
      submitLabel="Créer la recette"
      savingLabel="Enregistrement..."
      leaveDescription="Les informations saisies seront perdues."
      initialValues={draftValues}
      initialUnmatchedMaterials={unmatchedMaterials}
      ownerId={session?.user.id ?? ""}
      ingredients={ingredients}
      units={units}
      ingredientGroups={ingredientGroups}
      addIngredient={addIngredient}
      tags={tags}
      addTag={addTag}
      tagCategories={tagCategories}
      addTagCategory={addTagCategory}
      materials={materials}
      addMaterial={addMaterial}
      onSave={async ({
        name,
        servings,
        prepTimeMinutes,
        cookTimeMinutes,
        steps,
        photoFields,
        ingredientRows,
        tagIds,
        materialIds,
        source,
      }) => {
        const { data, error } = await supabase
          .from("recipes")
          .insert({
            name,
            servings,
            prep_time_minutes: prepTimeMinutes,
            cook_time_minutes: cookTimeMinutes,
            steps,
            source_url: source.trim() || null,
            ...photoFields,
          })
          .select("id")
          .single();

        if (error) throw error;

        const validRows = ingredientRows.filter(
          (row) => row.ingredient_id || row.raw_name.trim().length > 0
        );

        if (validRows.length > 0) {
          const { error: ingredientsError } = await supabase.from("recipe_ingredients").insert(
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
          if (ingredientsError) throw ingredientsError;
        }

        if (tagIds.length > 0) {
          const { error: tagsError } = await supabase
            .from("recipe_tags")
            .insert(tagIds.map((tagId) => ({ recipe_id: data.id, tag_id: tagId })));
          if (tagsError) throw tagsError;
        }

        if (materialIds.length > 0) {
          const { error: materialsError } = await supabase
            .from("recipe_materials")
            .insert(materialIds.map((materialId) => ({ recipe_id: data.id, material_id: materialId })));
          if (materialsError) throw materialsError;
        }

        return `/recipes/${data.id}?created=1`;
      }}
    />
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
