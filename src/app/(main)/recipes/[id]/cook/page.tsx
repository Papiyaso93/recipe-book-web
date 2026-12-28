"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Image from "next/image";
import { supabase } from "@/lib/supabase/client";
import { BackIcon, ChevronRightIcon } from "@/components/icons";
import type { Ingredient, Material, Recipe, RecipeIngredient, Unit } from "@/lib/supabase/types";

interface ChecklistRow {
  id: string;
  label: string;
}

type Phase = { kind: "beginning" } | { kind: "step"; index: number } | { kind: "finished" };

function CookingMode() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();

  const [recipe, setRecipe] = useState<Recipe | null>(null);
  const [recipeIngredients, setRecipeIngredients] = useState<RecipeIngredient[]>([]);
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);
  const [materials, setMaterials] = useState<Material[]>([]);
  const [loading, setLoading] = useState(true);

  const [phase, setPhase] = useState<Phase>({ kind: "beginning" });
  const [stepDirection, setStepDirection] = useState<"next" | "prev">("next");
  const [showingChecklist, setShowingChecklist] = useState(false);
  const [checkedIngredients, setCheckedIngredients] = useState<Set<string>>(new Set());
  const [checkedMaterials, setCheckedMaterials] = useState<Set<string>>(new Set());
  const [isIngredientsCollapsed, setIsIngredientsCollapsed] = useState(false);
  const [isMaterialsCollapsed, setIsMaterialsCollapsed] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      const [{ data: recipeData }, { data: riData }, { data: ingredientsData }, { data: unitsData }, { data: materialLinks }] =
        await Promise.all([
          supabase.from("recipes").select("*").eq("id", id).single(),
          supabase.from("recipe_ingredients").select("*").eq("recipe_id", id).order("position", { ascending: true }),
          supabase.from("ingredients").select("*"),
          supabase.from("units").select("*"),
          supabase.from("recipe_materials").select("materials(id, name)").eq("recipe_id", id),
        ]);

      if (cancelled) return;

      setRecipe(recipeData);
      setRecipeIngredients(riData ?? []);
      setIngredients(ingredientsData ?? []);
      setUnits(unitsData ?? []);
      setMaterials(
        (materialLinks ?? []).flatMap((link) => (link.materials ? [link.materials as unknown as Material] : []))
      );
      setLoading(false);
    }
    load();

    return () => {
      cancelled = true;
    };
  }, [id]);

  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, []);

  const ingredientById = useMemo(() => new Map(ingredients.map((i) => [i.id, i])), [ingredients]);
  const unitById = useMemo(() => new Map(units.map((u) => [u.id, u])), [units]);

  const ingredientRows: ChecklistRow[] = useMemo(() => {
    return [...recipeIngredients]
      .sort((a, b) => {
        const nameA = a.ingredient_id ? ingredientById.get(a.ingredient_id)?.name ?? "" : a.raw_name ?? "";
        const nameB = b.ingredient_id ? ingredientById.get(b.ingredient_id)?.name ?? "" : b.raw_name ?? "";
        return nameA.localeCompare(nameB);
      })
      .map((row) => {
        const ingredient = row.ingredient_id ? ingredientById.get(row.ingredient_id) : undefined;
        const unit = row.unit_id ? unitById.get(row.unit_id) : undefined;
        const quantity = Math.round(row.quantity);
        return {
          id: row.id,
          label: `${ingredient?.name ?? row.raw_name ?? "Ingrédient supprimé"} — ${quantity} ${unit?.short_label ?? ""}`.trim(),
        };
      });
  }, [recipeIngredients, ingredientById, unitById]);

  const materialRows: ChecklistRow[] = useMemo(
    () => [...materials].sort((a, b) => a.name.localeCompare(b.name)).map((m) => ({ id: m.id, label: m.name })),
    [materials]
  );

  const hasIngredients = ingredientRows.length > 0;
  const hasMaterials = materialRows.length > 0;
  const hasPrep = hasIngredients || hasMaterials;
  const steps = recipe?.steps ?? [];
  function formatDuration(minutes: number) {
    if (minutes < 60) return `${minutes} min`;
    const hours = Math.floor(minutes / 60);
    const rest = minutes % 60;
    return `${hours}h${rest > 0 ? String(rest).padStart(2, "0") : ""}`;
  }

  const prepTimeMinutes = recipe?.prep_time_minutes ?? 0;
  const cookTimeMinutes = recipe?.cook_time_minutes ?? 0;
  const readyMessage =
    prepTimeMinutes > 0 && cookTimeMinutes > 0
      ? `${formatDuration(prepTimeMinutes)} de préparation, puis ${formatDuration(cookTimeMinutes)} de cuisson. Prêt ?`
      : prepTimeMinutes > 0
        ? `${formatDuration(prepTimeMinutes)} top chrono. Prêt ?`
        : cookTimeMinutes > 0
          ? `${formatDuration(cookTimeMinutes)} de cuisson. Prêt ?`
          : "Prêt ?";
  const totalSegments = Math.max(steps.length, 1);

  const currentSegmentIndex =
    phase.kind === "beginning" ? 0 : phase.kind === "step" ? phase.index : totalSegments - 1;

  function toggleRow(rowId: string, checked: Set<string>, setChecked: (s: Set<string>) => void) {
    const next = new Set(checked);
    if (next.has(rowId)) {
      next.delete(rowId);
    } else {
      next.add(rowId);
    }
    setChecked(next);
  }

  function goToPreviousStep(index: number) {
    setStepDirection("prev");
    if (index > 0) {
      setPhase({ kind: "step", index: index - 1 });
    } else {
      setShowingChecklist(true);
      setPhase({ kind: "beginning" });
    }
  }

  function goToNextStep(index: number) {
    setStepDirection("next");
    if (index + 1 < steps.length) {
      setPhase({ kind: "step", index: index + 1 });
    } else {
      setPhase({ kind: "finished" });
    }
  }

  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  function handleStepTouchStart(e: React.TouchEvent) {
    const t = e.touches[0];
    touchStartRef.current = { x: t.clientX, y: t.clientY };
  }

  function handleStepTouchEnd(e: React.TouchEvent, index: number) {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    if (!start) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    if (dx < 0) goToNextStep(index);
    else goToPreviousStep(index);
  }

  if (loading || !recipe) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-background">
        <p className="text-sm text-ink-muted">Chargement...</p>
      </main>
    );
  }

  const CloseButton = (
    <button
      onClick={() => router.replace(`/recipes/${id}`)}
      aria-label="Fermer le mode cuisine"
      className="flex h-8 w-8 items-center justify-center rounded-full border border-border bg-surface text-ink-muted shadow-sm"
    >
      ✕
    </button>
  );

  return (
    <main className="flex h-dvh flex-col overflow-hidden bg-background">
      {phase.kind === "step" && (
        <>
          <div className="flex items-center justify-between px-4 pb-2.5 pt-[calc(env(safe-area-inset-top)+16px)]">
            {CloseButton}
            <p className="text-sm font-semibold text-ink-muted">
              Étape {phase.index + 1} sur {totalSegments}
            </p>
            <div className="h-8 w-8" />
          </div>
          <div className="flex gap-1.5 px-4 pb-5">
            {Array.from({ length: totalSegments }).map((_, index) => (
              <div
                key={index}
                className={`h-1 flex-1 rounded-full ${index <= currentSegmentIndex ? "bg-accent" : "bg-border"}`}
              />
            ))}
          </div>
        </>
      )}

      {phase.kind === "beginning" && (
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="flex justify-start px-4 pb-5 pt-[calc(env(safe-area-inset-top)+16px)]">{CloseButton}</div>

          {!showingChecklist ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-3.5 px-8 text-center">
              <Image src="/illustrations/cooking.svg" alt="" width={220} height={190} className="h-auto w-56" />
              <h1 className="text-3xl font-bold text-ink">À vos fourneaux !</h1>
              <p className="text-base text-ink">
                {readyMessage}
              </p>
            </div>
          ) : (
            <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
              <h2 className="px-4 pb-5 text-2xl font-bold text-ink">Tu as tout sous la main ?</h2>
              <div className="min-h-0 flex-1 overflow-y-auto px-4">
                <div className="flex flex-col gap-5 pb-4">
                  {hasIngredients && (
                    <ChecklistSection
                      title="Ingrédients"
                      rows={ingredientRows}
                      checked={checkedIngredients}
                      isCollapsed={isIngredientsCollapsed}
                      onToggleCollapsed={() => setIsIngredientsCollapsed((v) => !v)}
                      onToggleRow={(rowId) => toggleRow(rowId, checkedIngredients, setCheckedIngredients)}
                      onCheckAll={() => {
                        setCheckedIngredients(new Set(ingredientRows.map((r) => r.id)));
                        setIsIngredientsCollapsed(true);
                      }}
                    />
                  )}
                  {hasMaterials && (
                    <ChecklistSection
                      title="Matériels"
                      rows={materialRows}
                      checked={checkedMaterials}
                      isCollapsed={isMaterialsCollapsed}
                      onToggleCollapsed={() => setIsMaterialsCollapsed((v) => !v)}
                      onToggleRow={(rowId) => toggleRow(rowId, checkedMaterials, setCheckedMaterials)}
                      onCheckAll={() => {
                        setCheckedMaterials(new Set(materialRows.map((r) => r.id)));
                        setIsMaterialsCollapsed(true);
                      }}
                    />
                  )}
                </div>
              </div>
            </div>
          )}

          <div className="px-4 pt-4 pb-[calc(env(safe-area-inset-bottom)+16px)]">
            <button
              onClick={() => {
                if (showingChecklist) setPhase({ kind: "step", index: 0 });
                else if (hasPrep) setShowingChecklist(true);
                else setPhase({ kind: "step", index: 0 });
              }}
              className="w-full rounded-xl bg-accent py-4 text-base font-semibold text-white"
            >
              {showingChecklist ? "Commencer à cuisiner" : "C'est parti"}
            </button>
          </div>
        </div>
      )}

      {phase.kind === "step" && (
        <div className="flex min-h-0 flex-1 flex-col">
          <div
            key={phase.index}
            className={`min-h-0 flex-1 overflow-y-auto ${
              stepDirection === "next" ? "animate-step-slide-next" : "animate-step-slide-prev"
            }`}
            onTouchStart={handleStepTouchStart}
            onTouchEnd={(e) => handleStepTouchEnd(e, phase.index)}
          >
            <div className="flex min-h-full flex-col items-center justify-center gap-6 px-7 py-6 text-center">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-accent/10">
                <span className="text-xl font-bold text-accent">{phase.index + 1}</span>
              </div>
              {steps[phase.index] && (
                <p className="text-xl font-semibold leading-snug text-ink">{steps[phase.index]}</p>
              )}
            </div>
          </div>

          <div className="flex gap-2.5 px-4 pt-4 pb-[calc(env(safe-area-inset-bottom)+16px)]">
            <button
              onClick={() => goToPreviousStep(phase.index)}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-border bg-surface py-4 text-base font-semibold text-ink"
            >
              <BackIcon className="h-5 w-5" />
              Précédent
            </button>
            <button
              onClick={() => goToNextStep(phase.index)}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-accent py-4 text-base font-semibold text-white"
            >
              {phase.index + 1 < steps.length ? (
                <>
                  Suivant
                  <ChevronRightIcon className="h-5 w-5" />
                </>
              ) : (
                "Terminer"
              )}
            </button>
          </div>
        </div>
      )}

      {phase.kind === "finished" && (
        <div className="flex flex-1 flex-col">
          <div className="flex flex-1 flex-col items-center justify-center gap-3.5 px-8 text-center">
            <Image src="/illustrations/eating-pasta.svg" alt="" width={220} height={190} className="h-auto w-56" />
            <h1 className="text-3xl font-bold text-ink">Bon appétit !</h1>
          </div>
          <div className="px-4 pt-4 pb-[calc(env(safe-area-inset-bottom)+16px)]">
            <button
              onClick={() => router.replace(`/recipes/${id}`)}
              className="w-full rounded-xl bg-accent py-4 text-base font-semibold text-white"
            >
              Fermer
            </button>
          </div>
        </div>
      )}
    </main>
  );
}

function ChecklistSection({
  title,
  rows,
  checked,
  isCollapsed,
  onToggleCollapsed,
  onToggleRow,
  onCheckAll,
}: {
  title: string;
  rows: ChecklistRow[];
  checked: Set<string>;
  isCollapsed: boolean;
  onToggleCollapsed: () => void;
  onToggleRow: (rowId: string) => void;
  onCheckAll: () => void;
}) {
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center gap-2">
        <button onClick={onToggleCollapsed} className="flex items-center gap-1.5">
          <span className={`text-[10px] text-ink-muted transition-transform ${isCollapsed ? "-rotate-90" : ""}`}>▼</span>
          <span className="text-xs font-semibold uppercase tracking-wide text-ink-muted">{title}</span>
          <span className="text-xs font-semibold text-accent">
            · {checked.size} sur {rows.length}
          </span>
        </button>
        <div className="flex-1" />
        <button
          onClick={onCheckAll}
          className={`text-sm font-semibold text-accent transition-opacity duration-200 ${
            isCollapsed ? "pointer-events-none opacity-0" : "opacity-100"
          }`}
        >
          Tout cocher
        </button>
      </div>
      <div
        className={`grid transition-[grid-template-rows] duration-300 ease-in-out ${
          isCollapsed ? "grid-rows-[0fr]" : "grid-rows-[1fr]"
        }`}
      >
        <div className="overflow-hidden">
          <div className="flex flex-col">
            {rows.map((row) => {
              const isChecked = checked.has(row.id);
              return (
                <button
                  key={row.id}
                  onClick={() => onToggleRow(row.id)}
                  className="flex items-center gap-3 border-b border-border py-3 text-left last:border-b-0"
                >
                  <span
                    className={`flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-md border transition-colors ${
                      isChecked ? "border-accent bg-accent" : "border-border"
                    }`}
                  >
                    {isChecked && <span className="text-xs font-bold text-white">✓</span>}
                  </span>
                  <span className="text-base text-ink">{row.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function CookingModePage() {
  return <CookingMode />;
}
