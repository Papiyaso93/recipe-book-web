"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import type { Ingredient, IngredientGroup } from "@/lib/supabase/types";
import { ModalBackdrop } from "@/components/ModalBackdrop";
import { InlineSelect } from "@/components/InlineSelect";
import { NumberField } from "@/components/NumberField";
import { DeleteIcon } from "@/components/icons";

function escapeLike(value: string): string {
  return value.replace(/[%_\\]/g, (m) => `\\${m}`);
}

type NameStatus = "idle" | "checking" | "available" | "taken";

type ConversionType = "unit" | "teaspoon" | "tablespoon";

const CONVERSION_UNIT_LABELS: Record<ConversionType, string> = {
  unit: "unité",
  teaspoon: "cuillère à café",
  tablespoon: "cuillère à soupe",
};

interface ConversionEntry {
  type: ConversionType;
  value: number;
}

interface IngredientFormValues {
  name: string;
  groupId: string;
  calories: number;
  proteins: number;
  carbs: number;
  fat: number;
  conversions: ConversionEntry[];
}

function toFormValues(
  ingredient: Ingredient | null,
  defaultGroupId: string,
  prefillName: string
): IngredientFormValues {
  const conversions: ConversionEntry[] = [];
  if (ingredient?.grams_per_unit != null) conversions.push({ type: "unit", value: ingredient.grams_per_unit });
  if (ingredient?.grams_per_teaspoon != null)
    conversions.push({ type: "teaspoon", value: ingredient.grams_per_teaspoon });
  if (ingredient?.grams_per_tablespoon != null)
    conversions.push({ type: "tablespoon", value: ingredient.grams_per_tablespoon });

  return {
    name: ingredient?.name ?? prefillName,
    groupId: ingredient?.group_id ?? defaultGroupId,
    calories: ingredient?.calories_per_100g ?? 0,
    proteins: ingredient?.proteins_per_100g ?? 0,
    carbs: ingredient?.carbs_per_100g ?? 0,
    fat: ingredient?.fat_per_100g ?? 0,
    conversions,
  };
}

type NutritionMode = "own" | "source";

export function IngredientDialog({
  editing,
  ownerId,
  groups,
  ingredients,
  defaultGroupId,
  prefillName = "",
  onClose,
  onSaved,
}: {
  editing: Ingredient | null;
  ownerId: string;
  groups: IngredientGroup[];
  ingredients: Ingredient[];
  defaultGroupId: string;
  prefillName?: string;
  onClose: () => void;
  onSaved: (message: string, ingredient: Ingredient) => void;
}) {
  const baseIngredients = ingredients.filter(
    (i) => i.nutrition_source_id == null && i.id !== editing?.id
  );

  const [values, setValues] = useState<IngredientFormValues>(() =>
    toFormValues(editing, defaultGroupId, prefillName)
  );
  const [nutritionMode, setNutritionMode] = useState<NutritionMode>(
    editing?.nutrition_source_id ? "source" : "own"
  );
  const [sourceId, setSourceId] = useState<string>(
    editing?.nutrition_source_id ?? baseIngredients[0]?.id ?? ""
  );
  const [nameStatus, setNameStatus] = useState<NameStatus>("idle");
  const [nameError, setNameError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const source = baseIngredients.find((i) => i.id === sourceId) ?? null;

  useEffect(() => {
    setNameError(null);
    const trimmed = values.name.trim();
    if (!trimmed || trimmed.toLowerCase() === (editing?.name ?? "").toLowerCase()) {
      setNameStatus("idle");
      return;
    }
    setNameStatus("checking");
    const timeout = setTimeout(async () => {
      let query = supabase
        .from("ingredients")
        .select("id")
        .ilike("name", escapeLike(trimmed))
        .or(`owner_id.is.null,owner_id.eq.${ownerId}`);
      if (editing) query = query.neq("id", editing.id);
      const { data } = await query.maybeSingle();
      setNameStatus(data ? "taken" : "available");
    }, 400);
    return () => clearTimeout(timeout);
  }, [values.name, ownerId, editing]);

  function update<K extends keyof IngredientFormValues>(key: K, value: IngredientFormValues[K]) {
    setValues((v) => ({ ...v, [key]: value }));
  }

  async function handleSave() {
    const trimmed = values.name.trim();
    if (!trimmed) {
      setNameError("Entre un nom.");
      return;
    }
    if (nameStatus === "checking") {
      setNameError("Vérification en cours, réessaie dans un instant.");
      return;
    }
    if (nameStatus === "taken") {
      return;
    }
    if (nutritionMode === "source" && !sourceId) {
      setError("Choisis un ingrédient de référence.");
      return;
    }

    setSaving(true);
    setNameError(null);
    setError(null);

    const conversionValue = (type: ConversionType) => {
      const entry = values.conversions.find((c) => c.type === type);
      return entry ? entry.value : null;
    };

    const payload: {
      name: string;
      group_id: string | null;
      nutrition_source_id: string | null;
      calories_per_100g: number;
      proteins_per_100g: number;
      carbs_per_100g: number;
      fat_per_100g: number;
      grams_per_unit: number | null;
      grams_per_teaspoon: number | null;
      grams_per_tablespoon: number | null;
    } =
      nutritionMode === "source"
        ? {
            name: trimmed,
            group_id: values.groupId || null,
            nutrition_source_id: sourceId,
            calories_per_100g: 0,
            proteins_per_100g: 0,
            carbs_per_100g: 0,
            fat_per_100g: 0,
            grams_per_unit: null,
            grams_per_teaspoon: null,
            grams_per_tablespoon: null,
          }
        : {
            name: trimmed,
            group_id: values.groupId || null,
            nutrition_source_id: null,
            calories_per_100g: values.calories,
            proteins_per_100g: values.proteins,
            carbs_per_100g: values.carbs,
            fat_per_100g: values.fat,
            grams_per_unit: conversionValue("unit"),
            grams_per_teaspoon: conversionValue("teaspoon"),
            grams_per_tablespoon: conversionValue("tablespoon"),
          };

    const { data, error: saveError } = editing
      ? await supabase.from("ingredients").update(payload).eq("id", editing.id).select().single()
      : await supabase.from("ingredients").insert(payload).select().single();

    setSaving(false);

    if (saveError) {
      if (saveError.code === "23505") {
        setNameStatus("taken");
      } else {
        setError("Impossible d'enregistrer l'ingrédient.");
      }
      return;
    }

    onSaved(editing ? "Ingrédient modifié" : "Ingrédient ajouté", data);
    onClose();
  }

  return (
    <ModalBackdrop onClose={onClose} maxWidth="max-w-lg">
      <p className="text-[16px] font-semibold text-ink">
        {editing ? "Modifier l'ingrédient" : "Ajouter un ingrédient"}
      </p>

      <div className="mt-4 flex flex-col gap-3">
        <label className="flex flex-col gap-1">
          <span className="text-xs font-semibold text-ink">
            Nom <span className="text-red-500">*</span>
          </span>
          <input
            value={values.name}
            onChange={(e) => update("name", e.target.value)}
            className="rounded-lg border border-border px-3 py-2 text-sm text-ink outline-none"
            autoFocus
          />
          {nameError && <p className="text-xs text-red-600">{nameError}</p>}
          {!nameError && nameStatus === "checking" && <p className="text-xs text-ink-muted">Vérification...</p>}
          {!nameError && nameStatus === "taken" && (
            <p className="text-xs text-red-600">Un ingrédient porte déjà ce nom.</p>
          )}
          {!nameError && nameStatus === "available" && <p className="text-xs text-accent">Nom disponible</p>}
        </label>

        <label className="flex flex-col gap-1">
          <span className="text-xs font-semibold text-ink">Catégorie</span>
          <InlineSelect
            value={values.groupId}
            options={groups.map((g) => ({ value: g.id, label: g.name }))}
            onChange={(groupId) => update("groupId", groupId)}
          />
        </label>

        <div>
          <p className="mb-1.5 text-xs font-semibold text-ink">
            Comment calculer les valeurs nutritionnelles ?
          </p>

          {baseIngredients.length > 0 && (
            <div className="mb-3 flex gap-1 rounded-lg bg-background p-[3px]">
              <button
                type="button"
                onClick={() => setNutritionMode("own")}
                className={`flex-1 rounded-md px-2 py-1.5 text-[13px] ${
                  nutritionMode === "own"
                    ? "bg-surface font-medium text-ink shadow-[0_1px_3px_rgba(44,44,42,0.12)]"
                    : "text-ink-muted"
                }`}
              >
                Valeurs propres
              </button>
              <button
                type="button"
                onClick={() => setNutritionMode("source")}
                className={`flex-1 rounded-md px-2 py-1.5 text-[13px] ${
                  nutritionMode === "source"
                    ? "bg-surface font-medium text-ink shadow-[0_1px_3px_rgba(44,44,42,0.12)]"
                    : "text-ink-muted"
                }`}
              >
                Depuis un ingrédient existant
              </button>
            </div>
          )}

          {nutritionMode === "source" ? (
            <div>
              <label className="flex flex-col gap-1">
                <span className="text-[11px] text-ink-muted">Ingrédient de référence</span>
                <InlineSelect
                  value={sourceId}
                  options={baseIngredients.map((i) => ({ value: i.id, label: i.name }))}
                  onChange={setSourceId}
                />
              </label>

              {source && (
                <>
                  <p className="mb-1.5 mt-3 text-xs font-semibold text-ink">
                    Valeurs nutritionnelles (pour 100g)
                  </p>
                  <div className="grid grid-cols-4 gap-2">
                    {(
                      [
                        [source.calories_per_100g, "kcal"],
                        [`${source.proteins_per_100g}g`, "protéines"],
                        [`${source.carbs_per_100g}g`, "glucides"],
                        [`${source.fat_per_100g}g`, "lipides"],
                      ] as const
                    ).map(([value, label]) => (
                      <div key={label} className="rounded-lg bg-background px-1 py-2 text-center">
                        <p className="text-[15px] font-medium text-ink">{value}</p>
                        <p className="mt-0.5 text-[10px] text-ink-muted">{label}</p>
                      </div>
                    ))}
                  </div>

                  <p className="mb-1.5 mt-3 text-xs font-semibold text-ink">Conversions</p>
                  {source.grams_per_unit == null &&
                  source.grams_per_teaspoon == null &&
                  source.grams_per_tablespoon == null ? (
                    <p className="text-[13px] text-ink-muted">
                      Aucune conversion renseignée pour cet ingrédient.
                    </p>
                  ) : (
                    <div className="flex flex-col gap-0.5">
                      {source.grams_per_unit != null && (
                        <p className="text-[13px] text-ink">1 unité = {source.grams_per_unit}g</p>
                      )}
                      {source.grams_per_teaspoon != null && (
                        <p className="text-[13px] text-ink">
                          1 cuillère à café = {source.grams_per_teaspoon}g
                        </p>
                      )}
                      {source.grams_per_tablespoon != null && (
                        <p className="text-[13px] text-ink">
                          1 cuillère à soupe = {source.grams_per_tablespoon}g
                        </p>
                      )}
                    </div>
                  )}
                </>
              )}

              <p className="mt-3 text-xs text-ink-muted">
                Le nom reste précis pour la recette ; les macros et conversions suivent
                l&apos;ingrédient choisi.
              </p>
            </div>
          ) : (
            <>
              <p className="mb-1.5 text-xs font-semibold text-ink">Valeurs nutritionnelles (pour 100g)</p>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {(
                  [
                    ["calories", "Calories (kcal)"],
                    ["proteins", "Protéines (g)"],
                    ["carbs", "Glucides (g)"],
                    ["fat", "Lipides (g)"],
                  ] as const
                ).map(([key, label]) => (
                  <label key={key} className="flex flex-col gap-1">
                    <span className="text-[11px] text-ink-muted">{label}</span>
                    <NumberField
                      value={values[key]}
                      onChange={(n) => update(key, n)}
                      step="0.1"
                      className="rounded-lg border border-border bg-surface px-2.5 py-1.5 text-sm text-ink outline-none focus:border-accent"
                    />
                  </label>
                ))}
              </div>

              <div className="mt-3">
                <p className="mb-1.5 text-xs font-semibold text-ink">Conversions</p>
                <div className="flex flex-col gap-2">
                  {values.conversions.map((entry, index) => {
                    const usedTypes = values.conversions.map((c) => c.type);
                    const availableForThisRow = (Object.keys(CONVERSION_UNIT_LABELS) as ConversionType[]).filter(
                      (t) => t === entry.type || !usedTypes.includes(t),
                    );
                    return (
                      <div key={index} className="flex flex-wrap items-center gap-2">
                        <span className="text-sm text-ink">1</span>
                        <InlineSelect
                          className="w-44"
                          value={entry.type}
                          options={availableForThisRow.map((t) => ({ value: t, label: CONVERSION_UNIT_LABELS[t] }))}
                          onChange={(type) => {
                            const next = [...values.conversions];
                            next[index] = { ...entry, type };
                            update("conversions", next);
                          }}
                        />
                        <span className="text-sm text-ink">pèse</span>
                        <NumberField
                          value={entry.value}
                          onChange={(n) => {
                            const next = [...values.conversions];
                            next[index] = { ...entry, value: n };
                            update("conversions", next);
                          }}
                          step="0.1"
                          className="w-20 rounded-lg border border-border bg-surface px-2.5 py-2 text-sm text-ink outline-none focus:border-accent"
                        />
                        <span className="text-sm text-ink">grammes</span>
                        <button
                          type="button"
                          onClick={() => update("conversions", values.conversions.filter((_, i) => i !== index))}
                          aria-label="Retirer cette conversion"
                          className="ml-auto flex h-7 w-7 flex-shrink-0 items-center justify-center text-ink-muted hover:text-red-600"
                        >
                          <DeleteIcon className="h-4 w-4" />
                        </button>
                      </div>
                    );
                  })}

                  {values.conversions.length < 3 && (
                    <button
                      type="button"
                      onClick={() => {
                        const usedTypes = values.conversions.map((c) => c.type);
                        const nextType = (Object.keys(CONVERSION_UNIT_LABELS) as ConversionType[]).find(
                          (t) => !usedTypes.includes(t),
                        );
                        if (nextType) update("conversions", [...values.conversions, { type: nextType, value: 0 }]);
                      }}
                      className="self-start text-[13px] font-medium text-accent hover:underline"
                    >
                      + Ajouter une conversion
                    </button>
                  )}
                </div>
              </div>
            </>
          )}
        </div>

        {error && <p className="text-xs text-red-600">⚠️ {error}</p>}
      </div>

      <div className="mt-5 flex justify-end gap-2">
        <button
          type="button"
          onClick={onClose}
          className="rounded-xl border border-border px-4 py-2 text-[13px] font-medium text-ink hover:bg-background"
        >
          Annuler
        </button>
        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="rounded-xl bg-accent px-4 py-2 text-[13px] font-semibold text-white disabled:bg-border/50 disabled:text-ink-muted"
        >
          {saving ? "..." : "Enregistrer"}
        </button>
      </div>
    </ModalBackdrop>
  );
}
