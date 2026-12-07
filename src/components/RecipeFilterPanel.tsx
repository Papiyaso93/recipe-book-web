"use client";

import type { Tag } from "@/lib/supabase/types";

export interface CharacteristicFilters {
  sansCuisson: boolean;
  rapide: boolean;
  peuDIngredients: boolean;
  hyperproteine: boolean;
}

export const emptyCharacteristicFilters: CharacteristicFilters = {
  sansCuisson: false,
  rapide: false,
  peuDIngredients: false,
  hyperproteine: false,
};

const CHARACTERISTIC_LABELS: Record<keyof CharacteristicFilters, string> = {
  sansCuisson: "Sans cuisson",
  rapide: "Rapide",
  peuDIngredients: "Peu d'ingrédients",
  hyperproteine: "Hyperprotéiné",
};

function Chip({
  label,
  selected,
  onClick,
}: {
  label: string;
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-full border px-3 py-1 text-sm ${
        selected
          ? "border-green-700 bg-green-700 text-white"
          : "border-neutral-300 text-neutral-700"
      }`}
    >
      {label}
    </button>
  );
}

export function RecipeFilterPanel({
  tags,
  typeDePlatIds,
  onToggleTypeDePlat,
  regimeIds,
  onToggleRegime,
  characteristics,
  onToggleCharacteristic,
  onReset,
}: {
  tags: Tag[];
  typeDePlatIds: Set<string>;
  onToggleTypeDePlat: (id: string) => void;
  regimeIds: Set<string>;
  onToggleRegime: (id: string) => void;
  characteristics: CharacteristicFilters;
  onToggleCharacteristic: (key: keyof CharacteristicFilters) => void;
  onReset: () => void;
}) {
  const typeDePlatTags = tags.filter((t) => t.category === "typeDePlat");
  const regimeTags = tags.filter((t) => t.category === "regime");

  return (
    <div className="flex flex-col gap-4 rounded-xl border border-neutral-200 p-4">
      {typeDePlatTags.length > 0 && (
        <div>
          <p className="mb-2 text-xs font-medium text-neutral-500">Type de plat</p>
          <div className="flex flex-wrap gap-2">
            {typeDePlatTags.map((tag) => (
              <Chip
                key={tag.id}
                label={tag.name}
                selected={typeDePlatIds.has(tag.id)}
                onClick={() => onToggleTypeDePlat(tag.id)}
              />
            ))}
          </div>
        </div>
      )}

      {regimeTags.length > 0 && (
        <div>
          <p className="mb-2 text-xs font-medium text-neutral-500">Régime</p>
          <div className="flex flex-wrap gap-2">
            {regimeTags.map((tag) => (
              <Chip
                key={tag.id}
                label={tag.name}
                selected={regimeIds.has(tag.id)}
                onClick={() => onToggleRegime(tag.id)}
              />
            ))}
          </div>
        </div>
      )}

      <div>
        <p className="mb-2 text-xs font-medium text-neutral-500">Caractéristiques</p>
        <div className="flex flex-wrap gap-2">
          {(Object.keys(CHARACTERISTIC_LABELS) as (keyof CharacteristicFilters)[]).map((key) => (
            <Chip
              key={key}
              label={CHARACTERISTIC_LABELS[key]}
              selected={characteristics[key]}
              onClick={() => onToggleCharacteristic(key)}
            />
          ))}
        </div>
      </div>

      <button
        type="button"
        onClick={onReset}
        className="self-start text-sm text-red-600 underline"
      >
        Réinitialiser les filtres
      </button>
    </div>
  );
}
