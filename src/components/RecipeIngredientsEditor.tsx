"use client";

import { useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import type { Ingredient, IngredientGroup, Unit, RecipeIngredientDraft } from "@/lib/supabase/types";
import { IngredientDialog } from "@/components/IngredientDialog";
import {
  gramsFor,
  macrosForGrams,
  resolveIngredientsNutrition,
  sumMacros,
  divideMacros,
  roundMacros,
} from "@/lib/nutrition";
import {
  AddIcon,
  CheckIcon,
  ChevronDownIcon,
  CloseIcon,
  DeleteIcon,
  WarningIcon,
} from "@/components/icons";
import { NumberField } from "@/components/NumberField";
import { useClickOutside } from "@/lib/useClickOutside";

function IngredientCombobox({
  ingredients,
  value,
  onChange,
  onRequestCreate,
  fallbackLabel,
}: {
  ingredients: Ingredient[];
  value: string | null;
  onChange: (id: string) => void;
  onRequestCreate: (name: string) => void;
  fallbackLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);

  useClickOutside(
    containerRef,
    () => {
      setOpen(false);
      setQuery("");
    },
    open
  );

  const selected = ingredients.find((i) => i.id === value) ?? null;
  const filtered = query.trim()
    ? ingredients.filter((i) => i.name.toLowerCase().includes(query.trim().toLowerCase()))
    : ingredients;

  return (
    <div ref={containerRef} className="relative flex-1">
      <div className="relative">
        <input
          value={open ? query : selected?.name ?? fallbackLabel ?? ""}
          onChange={(e) => {
            setQuery(e.target.value);
            if (!open) setOpen(true);
          }}
          onFocus={(e) => {
            setOpen(true);
            setQuery(selected?.name ?? fallbackLabel ?? "");
            e.target.select();
          }}
          placeholder="Choisir un ingrédient"
          className="w-full rounded-xl border border-border bg-background px-3 py-1.5 pr-8 text-sm text-ink outline-none focus:border-accent"
        />
        <ChevronDownIcon className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted" />
      </div>

      {open && (
        <div className="absolute left-0 right-0 top-full z-20 mt-1.5 max-h-56 overflow-y-auto overflow-x-hidden rounded-xl border border-border bg-surface py-1 shadow-[0_8px_24px_rgba(44,44,42,0.12)] animate-dropdown-in">
          {filtered.length === 0 && (
            <>
              <p className="px-3 py-2 text-[13px] text-ink-muted">Aucun résultat.</p>
              {query.trim() && (
                <button
                  type="button"
                  onClick={() => {
                    onRequestCreate(query.trim());
                    setQuery("");
                    setOpen(false);
                  }}
                  className="flex w-full items-center gap-1.5 px-3 py-2 text-left text-[13px] font-medium text-accent hover:bg-background"
                >
                  <AddIcon className="h-3.5 w-3.5" />
                  Créer « {query.trim()} »
                </button>
              )}
            </>
          )}
          {filtered.map((ingredient) => (
            <button
              key={ingredient.id}
              type="button"
              onClick={() => {
                onChange(ingredient.id);
                setQuery("");
                setOpen(false);
              }}
              className={`flex w-full items-center justify-between px-3 py-2 text-left text-[13px] hover:bg-background ${
                ingredient.id === value ? "font-medium text-accent" : "text-ink"
              }`}
            >
              {ingredient.name}
              {ingredient.id === value && <CheckIcon className="h-3.5 w-3.5 flex-shrink-0" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function useIngredientOptions() {
  const [rawIngredients, setRawIngredients] = useState<Ingredient[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);
  const [groups, setGroups] = useState<IngredientGroup[]>([]);

  useEffect(() => {
    supabase
      .from("ingredients")
      .select("*")
      .order("name", { ascending: true })
      .then(({ data }) => setRawIngredients(data ?? []));
    supabase
      .from("units")
      .select("*")
      .order("name", { ascending: true })
      .then(({ data }) => setUnits(data ?? []));
    supabase
      .from("ingredient_groups")
      .select("*")
      .order("name", { ascending: true })
      .then(({ data }) => setGroups(data ?? []));
  }, []);

  function addIngredient(ingredient: Ingredient) {
    setRawIngredients((prev) => [...prev, ingredient].sort((a, b) => a.name.localeCompare(b.name)));
  }

  const ingredients = resolveIngredientsNutrition(rawIngredients);

  return { ingredients, units, groups, addIngredient };
}

function makeRowKey(): string {
  return Math.random().toString(36).slice(2);
}

function emptyRow(units: Unit[]): RecipeIngredientDraft {
  const gram = units.find((u) => u.short_label === "g");
  return {
    ingredient_id: null,
    raw_name: "",
    quantity: 100,
    unit_id: gram?.id ?? null,
    excluded_from_calories: false,
  };
}

function UnitDropdown({
  units,
  value,
  onChange,
}: {
  units: Unit[];
  value: string | null;
  onChange: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useClickOutside(containerRef, () => setOpen(false), open);

  const selected = units.find((u) => u.id === value) ?? null;

  return (
    <div ref={containerRef} className="relative w-24 flex-shrink-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between gap-1 rounded-lg border border-border bg-background px-2.5 py-1.5 text-left text-[13px]"
      >
        <span className={selected ? "text-ink" : "text-ink-muted"}>{selected ? selected.short_label : "—"}</span>
        <ChevronDownIcon className="h-3.5 w-3.5 flex-shrink-0 text-ink-muted" />
      </button>

      {open && (
        <div className="absolute left-0 right-0 top-full z-20 mt-1.5 max-h-56 overflow-y-auto overflow-x-hidden rounded-xl border border-border bg-surface py-1 shadow-[0_8px_24px_rgba(44,44,42,0.12)] animate-dropdown-in">
          {units.map((unit) => (
            <button
              key={unit.id}
              type="button"
              onClick={() => {
                onChange(unit.id);
                setOpen(false);
              }}
              className={`flex w-full items-center justify-between px-3 py-2 text-left text-[13px] hover:bg-background ${
                unit.id === value ? "font-medium text-accent" : "text-ink"
              }`}
            >
              {unit.short_label}
              {unit.id === value && <CheckIcon className="h-3.5 w-3.5 flex-shrink-0" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

const DEFAULT_GROUP_NAME = "Autres ingrédients";

export function RecipeIngredientsEditor({
  rows,
  onChange,
  ingredients,
  units,
  groups,
  ownerId,
  servings,
  onIngredientCreated,
}: {
  rows: RecipeIngredientDraft[];
  onChange: (rows: RecipeIngredientDraft[]) => void;
  ingredients: Ingredient[];
  units: Unit[];
  groups: IngredientGroup[];
  ownerId: string;
  servings: number;
  onIngredientCreated: (ingredient: Ingredient) => void;
}) {
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [creatingForRow, setCreatingForRow] = useState<{ rowIndex: number; name: string } | null>(null);
  const defaultGroupId = groups.find((g) => g.name === DEFAULT_GROUP_NAME)?.id ?? groups[0]?.id ?? "";

  const [rowKeys, setRowKeys] = useState<string[]>(() => rows.map(() => makeRowKey()));
  const [prevRows, setPrevRows] = useState(rows);
  if (rows !== prevRows && rows.length !== rowKeys.length) {
    setPrevRows(rows);
    setRowKeys(rows.map((_, i) => rowKeys[i] ?? makeRowKey()));
  }

  function updateRow(index: number, patch: Partial<RecipeIngredientDraft>) {
    const next = rows.slice();
    next[index] = { ...next[index], ...patch };
    onChange(next);
  }

  function addRow() {
    setRowKeys((keys) => [...keys, makeRowKey()]);
    onChange([...rows, emptyRow(units)]);
  }

  function removeRow(index: number) {
    setRowKeys((keys) => keys.filter((_, i) => i !== index));
    onChange(rows.filter((_, i) => i !== index));
  }

  const macrosByRow = rows.map((row) => {
    if (row.excluded_from_calories) return null;
    const ingredient = ingredients.find((i) => i.id === row.ingredient_id) ?? null;
    const unit = units.find((u) => u.id === row.unit_id) ?? null;
    const grams = ingredient ? gramsFor(row.quantity, unit, ingredient) : null;
    return ingredient && grams != null ? macrosForGrams(ingredient, grams) : null;
  });

  const knownMacros = macrosByRow.filter((m): m is NonNullable<typeof m> => m != null);
  const total = roundMacros(sumMacros(knownMacros));
  const perServing = roundMacros(divideMacros(sumMacros(knownMacros), servings || 1));
  const unknownIngredientNames = rows
    .map((row, i) =>
      row.ingredient_id != null && !row.excluded_from_calories && macrosByRow[i] == null
        ? ingredients.find((ing) => ing.id === row.ingredient_id)?.name
        : null
    )
    .filter((name): name is string => name != null);
  const hasExcludedRows = rows.some((row) => row.excluded_from_calories);

  return (
    <div className="flex flex-col gap-2.5">
      {rows.map((row, index) => {
        const isUnknown =
          row.ingredient_id != null && !row.excluded_from_calories && macrosByRow[index] == null;
        const isUnmatchedImport = row.ingredient_id == null && row.raw_name.trim().length > 0;
        return (
        <div
          key={rowKeys[index]}
          className={`flex flex-col gap-2 rounded-xl border p-3 ${
            isUnknown || isUnmatchedImport ? "border-warning/40 bg-warning/10" : "border-border bg-surface"
          }`}
        >
          <div className="flex items-center gap-2">
            <IngredientCombobox
              ingredients={ingredients}
              value={row.ingredient_id}
              onChange={(id) => updateRow(index, { ingredient_id: id, raw_name: "" })}
              onRequestCreate={(name) => setCreatingForRow({ rowIndex: index, name })}
              fallbackLabel={row.raw_name || undefined}
            />
            <button
              type="button"
              onClick={() => removeRow(index)}
              aria-label="Retirer l'ingrédient"
              className="flex h-7 w-7 flex-shrink-0 items-center justify-center text-ink-muted hover:text-danger"
            >
              <DeleteIcon className="h-4 w-4" />
            </button>
          </div>

          <div className="flex gap-2">
            <NumberField
              value={row.quantity}
              onChange={(quantity) => updateRow(index, { quantity })}
              step="0.1"
              className={`w-20 rounded-lg border bg-background px-3 py-1.5 text-[13px] text-ink outline-none focus:border-accent ${
                isUnknown ? "border-warning" : "border-border"
              }`}
            />

            <UnitDropdown
              units={units}
              value={row.unit_id}
              onChange={(unit_id) => updateRow(index, { unit_id })}
            />
          </div>

          {isUnknown && (
            <p className="flex items-center gap-1.5 text-[11px] text-warning-tint">
              <WarningIcon className="h-3 w-3 flex-shrink-0" />
              {row.unit_id == null
                ? "Unité non reconnue à l'import : choisis-en une dans la liste pour inclure cette ligne au calcul des calories."
                : "Pas d'équivalence en grammes pour cette unité avec cet ingrédient, exclue du calcul des calories."}
            </p>
          )}

          {isUnmatchedImport && (
            <p className="flex items-center gap-1.5 text-[11px] text-warning-tint">
              <WarningIcon className="h-3 w-3 flex-shrink-0" />
              Ingrédient détecté non reconnu : « {row.raw_name} ».
              <button
                type="button"
                onClick={() => setCreatingForRow({ rowIndex: index, name: row.raw_name })}
                className="font-medium text-accent underline-offset-2 hover:underline"
              >
                Créer « {row.raw_name} »
              </button>
            </p>
          )}

          {!isUnknown &&
            (row.excluded_from_calories ? (
              <button
                type="button"
                onClick={() => updateRow(index, { excluded_from_calories: false })}
                className="inline-flex items-center gap-1.5 self-start rounded-full border border-accent bg-accent/10 px-2.5 py-1 text-[12px] font-medium text-accent-tint"
              >
                Non compté dans les calories
                <CloseIcon className="h-3 w-3" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => updateRow(index, { excluded_from_calories: true })}
                className="self-start text-[12px] text-ink-muted underline-offset-2 hover:underline"
              >
                Exclure des calories
              </button>
            ))}
        </div>
        );
      })}

      <button
        type="button"
        onClick={addRow}
        className="flex items-center gap-1.5 self-start text-[13px] font-medium text-accent hover:underline"
      >
        <AddIcon className="h-3.5 w-3.5" />
        Ajouter un ingrédient
      </button>

      {rows.length > 0 && (
        <div className="mt-1 rounded-xl bg-accent/10 px-3.5 py-3">
          <button
            type="button"
            onClick={() => setDetailsOpen((v) => !v)}
            className="flex w-full items-center justify-between"
          >
            <div className="text-left">
              <p className="text-xs text-accent">Par portion</p>
              <p className="text-[15px] font-medium text-accent-tint">
                {hasExcludedRows && "~"}
                {perServing.calories} kcal
              </p>
            </div>
            <span className="flex items-center gap-1 text-xs text-accent">
              Détails
              <ChevronDownIcon
                className={`h-3.5 w-3.5 transition-transform ${detailsOpen ? "rotate-180" : ""}`}
              />
            </span>
          </button>

          {detailsOpen && (
            <div className="mt-3 border-t border-accent/15 pt-3">
              <div className="grid grid-cols-3 gap-2">
                <div className="rounded-lg bg-surface px-2 py-2 text-center">
                  <p className="text-[11px] text-ink-muted">Protéines</p>
                  <p className="text-[14px] font-medium text-ink">{perServing.proteins}g</p>
                </div>
                <div className="rounded-lg bg-surface px-2 py-2 text-center">
                  <p className="text-[11px] text-ink-muted">Glucides</p>
                  <p className="text-[14px] font-medium text-ink">{perServing.carbs}g</p>
                </div>
                <div className="rounded-lg bg-surface px-2 py-2 text-center">
                  <p className="text-[11px] text-ink-muted">Lipides</p>
                  <p className="text-[14px] font-medium text-ink">{perServing.fat}g</p>
                </div>
              </div>
              <p className="mt-2.5 text-xs text-ink">
                Total recette : {hasExcludedRows && "~"}
                {total.calories} kcal · {total.proteins}g protéines · {total.carbs}g glucides ·{" "}
                {total.fat}g lipides
              </p>
            </div>
          )}
        </div>
      )}

      {unknownIngredientNames.length > 0 && (
        <div className="flex items-start gap-2 rounded-xl border border-warning/40 bg-warning/10 px-3 py-2.5">
          <WarningIcon className="mt-0.5 h-3.5 w-3.5 flex-shrink-0 text-warning" />
          <div className="text-xs text-warning-tint">
            <p>Quantité non convertible en grammes, donc exclue du total :</p>
            <ul className="mt-1 list-disc pl-4">
              {unknownIngredientNames.map((name) => (
                <li key={name} className="font-medium">
                  {name}
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {creatingForRow && (
        <IngredientDialog
          editing={null}
          ownerId={ownerId}
          groups={groups}
          ingredients={ingredients}
          defaultGroupId={defaultGroupId}
          prefillName={creatingForRow.name}
          onClose={() => setCreatingForRow(null)}
          onSaved={(_message, ingredient) => {
            onIngredientCreated(ingredient);
            updateRow(creatingForRow.rowIndex, { ingredient_id: ingredient.id, raw_name: "" });
            setCreatingForRow(null);
          }}
        />
      )}
    </div>
  );
}

export { emptyRow };
