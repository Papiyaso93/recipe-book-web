"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { supabase } from "@/lib/supabase/client";
import { useSession } from "@/lib/supabase/useSession";
import { useIngredientOptions } from "@/components/RecipeIngredientsEditor";
import { useTagCategories, useTags } from "@/components/TagPicker";
import { useMaterials } from "@/components/MaterialPicker";
import { emptyPhotoDraft, photoDraftFromRecipe } from "@/lib/supabase/photos";
import type { RecipeIngredientDraft } from "@/lib/supabase/types";
import { RecipeForm, type RecipeFormValues } from "@/components/RecipeForm";

function EditRecipeForm() {
  const { id } = useParams<{ id: string }>();
  const { session } = useSession();
  const { ingredients, units, groups: ingredientGroups, addIngredient } = useIngredientOptions();
  const [tags, addTag] = useTags();
  const [tagCategories, addTagCategory] = useTagCategories();
  const [materials, addMaterial] = useMaterials();
  const [initialValues, setInitialValues] = useState<RecipeFormValues | null>(null);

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

      setInitialValues({
        name: recipe?.name ?? "",
        servings: recipe?.servings ?? 2,
        prepTimeMinutes: recipe?.prep_time_minutes ?? 0,
        cookTimeMinutes: recipe?.cook_time_minutes ?? 0,
        steps: loadedSteps,
        ingredientRows: loadedRows,
        tagIds: (recipeTags ?? []).map((row) => row.tag_id),
        materialIds: (recipeMaterials ?? []).map((row) => row.material_id),
        source: recipe?.source_url ?? "",
        photo: recipe ? photoDraftFromRecipe(recipe) : emptyPhotoDraft(),
      });
    }
    load();

    return () => {
      cancelled = true;
    };
  }, [id]);

  if (!initialValues) {
    return (
      <main className="mx-auto max-w-2xl px-4 py-10 md:px-8">
        <p className="text-sm text-ink-muted">Chargement...</p>
      </main>
    );
  }

  return (
    <RecipeForm
      heading="Modifier la recette"
      backLink={{ href: `/recipes/${id}`, label: "← Retour à la recette" }}
      submitLabel="Modifier la recette"
      savingLabel="Enregistrement..."
      leaveDescription="Les modifications non enregistrées seront perdues."
      initialValues={initialValues}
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
        if (updateError) throw updateError;

        const { error: deleteError } = await supabase
          .from("recipe_ingredients")
          .delete()
          .eq("recipe_id", id);
        if (deleteError) throw deleteError;

        const validRows = ingredientRows.filter(
          (row) => row.ingredient_id || row.raw_name.trim().length > 0
        );

        if (validRows.length > 0) {
          const { error: insertError } = await supabase.from("recipe_ingredients").insert(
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
          if (insertError) throw insertError;
        }

        const { error: deleteTagsError } = await supabase
          .from("recipe_tags")
          .delete()
          .eq("recipe_id", id);
        if (deleteTagsError) throw deleteTagsError;

        if (tagIds.length > 0) {
          const { error: tagsError } = await supabase
            .from("recipe_tags")
            .insert(tagIds.map((tagId) => ({ recipe_id: id, tag_id: tagId })));
          if (tagsError) throw tagsError;
        }

        const { error: deleteMaterialsError } = await supabase
          .from("recipe_materials")
          .delete()
          .eq("recipe_id", id);
        if (deleteMaterialsError) throw deleteMaterialsError;

        if (materialIds.length > 0) {
          const { error: materialsError } = await supabase
            .from("recipe_materials")
            .insert(materialIds.map((materialId) => ({ recipe_id: id, material_id: materialId })));
          if (materialsError) throw materialsError;
        }

        return `/recipes/${id}?updated=1`;
      }}
    />
  );
}

export default function EditRecipePage() {
  return <EditRecipeForm />;
}
