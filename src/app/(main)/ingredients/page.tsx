"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import { useSession } from "@/lib/supabase/useSession";
import { useProfile } from "@/lib/supabase/useProfile";
import type { Ingredient, IngredientGroup } from "@/lib/supabase/types";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { ModalBackdrop } from "@/components/ModalBackdrop";
import { NumberField } from "@/components/NumberField";
import { Toast } from "@/components/Toast";
import { useClickOutside } from "@/lib/useClickOutside";
import {
  AddIcon,
  CheckIcon,
  ChevronDownIcon,
  DeleteIcon,
  EditIcon,
  FilterIcon,
  SearchIcon,
} from "@/components/icons";

const SHARED_LABEL = "Partagé";
const DEFAULT_GROUP_NAME = "Autres ingrédients";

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

function toFormValues(ingredient: Ingredient | null, defaultGroupId: string): IngredientFormValues {
  const conversions: ConversionEntry[] = [];
  if (ingredient?.grams_per_unit != null) conversions.push({ type: "unit", value: ingredient.grams_per_unit });
  if (ingredient?.grams_per_teaspoon != null)
    conversions.push({ type: "teaspoon", value: ingredient.grams_per_teaspoon });
  if (ingredient?.grams_per_tablespoon != null)
    conversions.push({ type: "tablespoon", value: ingredient.grams_per_tablespoon });

  return {
    name: ingredient?.name ?? "",
    groupId: ingredient?.group_id ?? defaultGroupId,
    calories: ingredient?.calories_per_100g ?? 0,
    proteins: ingredient?.proteins_per_100g ?? 0,
    carbs: ingredient?.carbs_per_100g ?? 0,
    fat: ingredient?.fat_per_100g ?? 0,
    conversions,
  };
}

function InlineSelect<T extends string>({
  value,
  options,
  onChange,
  className,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  useClickOutside(containerRef, () => setOpen(false), open);

  const selected = options.find((o) => o.value === value) ?? null;

  return (
    <div ref={containerRef} className={`relative ${className ?? ""}`}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between gap-1 rounded-lg border border-border bg-surface px-3 py-2 text-left text-sm text-ink outline-none"
      >
        <span className="truncate">{selected?.label}</span>
        <ChevronDownIcon className="h-4 w-4 flex-shrink-0 text-ink-muted" />
      </button>

      {open && (
        <div className="absolute left-0 right-0 top-full z-20 mt-1.5 max-h-56 overflow-y-auto overflow-x-hidden rounded-xl border border-border bg-surface py-1 shadow-[0_8px_24px_rgba(44,44,42,0.12)]">
          {options.map((o) => (
            <button
              key={o.value}
              type="button"
              onClick={() => {
                onChange(o.value);
                setOpen(false);
              }}
              className={`flex w-full items-center justify-between px-3 py-2 text-left text-[13px] hover:bg-background ${
                o.value === value ? "font-medium text-accent" : "text-ink"
              }`}
            >
              {o.label}
              {o.value === value && <CheckIcon className="h-3.5 w-3.5 flex-shrink-0" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function IngredientDialog({
  editing,
  ownerId,
  groups,
  defaultGroupId,
  onClose,
  onSaved,
}: {
  editing: Ingredient | null;
  ownerId: string;
  groups: IngredientGroup[];
  defaultGroupId: string;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [values, setValues] = useState<IngredientFormValues>(() => toFormValues(editing, defaultGroupId));
  const [nameStatus, setNameStatus] = useState<NameStatus>("idle");
  const [nameError, setNameError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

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

    setSaving(true);
    setNameError(null);
    setError(null);

    const conversionValue = (type: ConversionType) => {
      const entry = values.conversions.find((c) => c.type === type);
      return entry ? entry.value : null;
    };

    const payload = {
      name: trimmed,
      group_id: values.groupId || null,
      calories_per_100g: values.calories,
      proteins_per_100g: values.proteins,
      carbs_per_100g: values.carbs,
      fat_per_100g: values.fat,
      grams_per_unit: conversionValue("unit"),
      grams_per_teaspoon: conversionValue("teaspoon"),
      grams_per_tablespoon: conversionValue("tablespoon"),
    };

    const { error: saveError } = editing
      ? await supabase.from("ingredients").update(payload).eq("id", editing.id)
      : await supabase.from("ingredients").insert(payload);

    setSaving(false);

    if (saveError) {
      if (saveError.code === "23505") {
        setNameStatus("taken");
      } else {
        setError("Impossible d'enregistrer l'ingrédient.");
      }
      return;
    }

    onSaved(editing ? "Ingrédient modifié" : "Ingrédient ajouté");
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
          <p className="mb-1.5 text-xs font-semibold text-ink">Valeurs pour 100g</p>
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
        </div>

        <div>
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

function IngredientsLibrary() {
  const { session } = useSession();
  const { profile } = useProfile(session);
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [groups, setGroups] = useState<IngredientGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [groupFilter, setGroupFilter] = useState("");
  const [showFilters, setShowFilters] = useState(false);
  const [showDialog, setShowDialog] = useState(false);
  const [editingIngredient, setEditingIngredient] = useState<Ingredient | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Ingredient | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  async function loadData() {
    const [{ data: ingredientsData }, { data: groupsData }] = await Promise.all([
      supabase.from("ingredients").select("*").order("name", { ascending: true }),
      supabase.from("ingredient_groups").select("*").order("name", { ascending: true }),
    ]);
    setIngredients(ingredientsData ?? []);
    setGroups(groupsData ?? []);
    setLoading(false);
  }

  useEffect(() => {
    loadData();
  }, []);

  const groupById = useMemo(() => new Map(groups.map((g) => [g.id, g])), [groups]);
  const defaultGroupId = groups.find((g) => g.name === DEFAULT_GROUP_NAME)?.id ?? "";

  const filteredIngredients = ingredients.filter((ingredient) => {
    if (groupFilter && ingredient.group_id !== groupFilter) return false;
    if (search.trim() && !ingredient.name.toLowerCase().includes(search.trim().toLowerCase())) return false;
    return true;
  });

  async function handleDelete(id: string) {
    await supabase.from("ingredients").delete().eq("id", id);
    setPendingDelete(null);
    loadData();
    setToastMessage("Ingrédient supprimé");
  }

  return (
    <main className="mx-auto max-w-4xl px-8 py-10">
      <div className="mb-5">
        <h1 className="text-[26px] font-bold text-ink">Ingrédients</h1>
      </div>

      <div className="mb-5 flex flex-col gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[220px] flex-1">
            <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher un ingrédient"
              className="w-full rounded-[11px] border border-border bg-surface py-2.5 pl-9 pr-3.5 text-sm text-ink outline-none placeholder:text-ink-muted focus:border-accent"
            />
          </div>

          <button
            onClick={() => setShowFilters((v) => !v)}
            className={`flex items-center gap-1.5 rounded-[9px] border px-3 py-2 text-[13px] font-semibold transition-colors ${
              groupFilter
                ? "border-transparent bg-accent text-white"
                : showFilters
                  ? "border-accent bg-accent/10 text-accent"
                  : "border-border bg-surface text-ink hover:bg-background"
            }`}
          >
            <FilterIcon className="h-[15px] w-[15px]" />
            Filtres
          </button>

          <button
            onClick={() => {
              setEditingIngredient(null);
              setShowDialog(true);
            }}
            className="flex items-center gap-1.5 rounded-[9px] bg-accent px-3.5 py-2 text-[13px] font-semibold text-white"
          >
            <AddIcon className="h-[15px] w-[15px]" />
            Ajouter un ingrédient
          </button>
        </div>

        {showFilters && (
          <div className="relative flex flex-col gap-2 rounded-2xl border border-border bg-surface p-4 shadow-[0_1px_2px_rgba(44,44,42,0.04)]">
            {groupFilter && (
              <button
                type="button"
                onClick={() => setGroupFilter("")}
                className="absolute right-4 top-4 text-[13px] font-medium text-red-600 hover:underline"
              >
                Réinitialiser
              </button>
            )}
            <p className="text-xs font-semibold text-ink">Catégorie</p>
            <div className="flex flex-wrap gap-2">
              {groups.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setGroupFilter(groupFilter === g.id ? "" : g.id)}
                  className={`rounded-full border px-3 py-1.5 text-[13px] font-medium transition-colors ${
                    groupFilter === g.id
                      ? "border-transparent bg-accent text-white"
                      : "border-border text-ink hover:bg-background"
                  }`}
                >
                  {g.name}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {loading ? (
        <p className="text-sm text-ink-muted">Chargement...</p>
      ) : filteredIngredients.length === 0 ? (
        <p className="text-sm text-ink-muted">Aucun ingrédient ne correspond.</p>
      ) : (
        <div className="rounded-2xl border border-border bg-surface px-4 py-1">
          {filteredIngredients.map((ingredient, index) => {
            const isMine = !!profile && ingredient.owner_id === profile.id;
            return (
              <div
                key={ingredient.id}
                className={`flex items-center justify-between gap-3 py-2.5 ${
                  index > 0 ? "border-t border-background" : ""
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p className="truncate text-sm font-medium text-ink">{ingredient.name}</p>
                    {!isMine && (
                      <span className="shrink-0 rounded-full bg-background px-2 py-0.5 text-[11px] font-medium text-ink-muted">
                        {SHARED_LABEL}
                      </span>
                    )}
                  </div>
                  <p className="truncate text-xs text-ink-muted">
                    {ingredient.group_id && groupById.get(ingredient.group_id)
                      ? `${groupById.get(ingredient.group_id)!.name} · `
                      : ""}
                    {ingredient.calories_per_100g} kcal · {ingredient.proteins_per_100g}g prot ·{" "}
                    {ingredient.carbs_per_100g}g gluc · {ingredient.fat_per_100g}g lip (/100g)
                  </p>
                </div>
                {isMine && (
                  <div className="flex shrink-0 items-center gap-3">
                    <button
                      onClick={() => {
                        setEditingIngredient(ingredient);
                        setShowDialog(true);
                      }}
                      aria-label={`Modifier ${ingredient.name}`}
                      className="text-accent"
                    >
                      <EditIcon className="h-4 w-4" />
                    </button>
                    <button onClick={() => setPendingDelete(ingredient)} className="text-sm font-medium text-red-600">
                      Supprimer
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {showDialog && profile && (
        <IngredientDialog
          editing={editingIngredient}
          ownerId={profile.id}
          groups={groups}
          defaultGroupId={defaultGroupId}
          onClose={() => setShowDialog(false)}
          onSaved={(message) => {
            loadData();
            setToastMessage(message);
          }}
        />
      )}

      {pendingDelete && (
        <ConfirmDialog
          title={`Supprimer "${pendingDelete.name}" ?`}
          description="Cette action est irréversible."
          confirmLabel="Supprimer"
          cancelLabel="Annuler"
          onConfirm={() => handleDelete(pendingDelete.id)}
          onCancel={() => setPendingDelete(null)}
        />
      )}

      <Toast message={toastMessage} onHide={() => setToastMessage(null)} />
    </main>
  );
}

export default function IngredientsPage() {
  return <IngredientsLibrary />;
}
