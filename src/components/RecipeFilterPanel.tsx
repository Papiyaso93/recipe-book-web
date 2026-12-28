"use client";

import type { Tag, TagCategoryRow } from "@/lib/supabase/types";
import {
  FewIngredientsIcon,
  HeartIcon,
  HighProteinIcon,
  NoCookIcon,
  RapidIcon,
} from "@/components/icons";
import type { RecipeCharacteristics } from "@/lib/characteristics";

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

export const CHARACTERISTICS: {
  key: keyof CharacteristicFilters;
  label: string;
  icon: typeof RapidIcon;
  isActive: (c: RecipeCharacteristics) => boolean;
}[] = [
  { key: "sansCuisson", label: "Sans cuisson", icon: NoCookIcon, isActive: (c) => c.isSansCuisson },
  { key: "rapide", label: "Rapide", icon: RapidIcon, isActive: (c) => c.isRapide },
  {
    key: "peuDIngredients",
    label: "Peu d'ingrédients",
    icon: FewIngredientsIcon,
    isActive: (c) => c.hasPeuDIngredients,
  },
  {
    key: "hyperproteine",
    label: "Hyperprotéiné",
    icon: HighProteinIcon,
    isActive: (c) => c.isHyperproteine,
  },
];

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
      className={`rounded-full border px-3 py-1.5 text-[13px] font-medium transition-colors ${
        selected
          ? "border-transparent bg-secondary text-white"
          : "border-border text-ink hover:bg-background"
      }`}
    >
      {label}
    </button>
  );
}

function RuleChip({
  label,
  icon: Icon,
  selected,
  onClick,
}: {
  label: string;
  icon: typeof RapidIcon;
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex items-center gap-1.5 rounded-full border border-dashed px-3 py-1.5 text-[13px] font-medium transition-colors ${
        selected
          ? "border-secondary bg-secondary/10 text-secondary-tint"
          : "border-border text-ink-muted hover:bg-background"
      }`}
    >
      <Icon className="h-3.5 w-3.5" />
      {label}
    </button>
  );
}

export function RecipeFilterPanel({
  tags,
  categories,
  typeDePlatIds,
  onToggleTypeDePlat,
  regimeIds,
  onToggleRegime,
  characteristics,
  onToggleCharacteristic,
  onReset,
  favoritesOnly,
  onToggleFavoritesOnly,
}: {
  tags: Tag[];
  categories: TagCategoryRow[];
  typeDePlatIds: Set<string>;
  onToggleTypeDePlat: (id: string) => void;
  regimeIds: Set<string>;
  onToggleRegime: (id: string) => void;
  characteristics: CharacteristicFilters;
  onToggleCharacteristic: (key: keyof CharacteristicFilters) => void;
  onReset: () => void;
  favoritesOnly?: boolean;
  onToggleFavoritesOnly?: () => void;
}) {
  const typeDePlatCategoryId = categories.find((c) => c.owner_id === null && c.name === "Type de plat")?.id;
  const regimeCategoryId = categories.find((c) => c.owner_id === null && c.name === "Régime")?.id;
  const typeDePlatTags = tags.filter((t) => t.category_id === typeDePlatCategoryId);
  const regimeTags = tags.filter((t) => t.category_id === regimeCategoryId);
  const hasActiveFilters =
    typeDePlatIds.size > 0 || regimeIds.size > 0 || Object.values(characteristics).some(Boolean);

  return (
    <div className="relative flex flex-col gap-4 rounded-2xl border border-border bg-surface p-4 shadow-[0_1px_2px_rgba(44,44,42,0.04)]">
      {hasActiveFilters && (
        <button
          type="button"
          onClick={onReset}
          className="absolute right-4 top-4 text-[13px] font-medium text-danger hover:underline"
        >
          Réinitialiser
        </button>
      )}

      {onToggleFavoritesOnly && (
        <button
          type="button"
          onClick={onToggleFavoritesOnly}
          aria-pressed={favoritesOnly}
          className="flex items-center justify-between border-b border-border pb-4 text-left md:hidden"
        >
          <span className="flex items-center gap-2 text-sm text-ink">
            <HeartIcon className={`h-4 w-4 ${favoritesOnly ? "fill-current text-accent" : "text-ink-muted"}`} />
            Favoris uniquement
          </span>
          <span
            className={`relative h-[18px] w-[30px] shrink-0 rounded-full transition-colors ${
              favoritesOnly ? "bg-accent" : "bg-border"
            }`}
          >
            <span
              className={`absolute top-0.5 h-[14px] w-[14px] rounded-full bg-white transition-transform ${
                favoritesOnly ? "translate-x-[14px]" : "translate-x-0.5"
              }`}
            />
          </span>
        </button>
      )}

      {typeDePlatTags.length > 0 && (
        <div>
          <p className="mb-2 text-xs font-semibold text-ink">Type de plat</p>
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
          <p className="mb-2 text-xs font-semibold text-ink">Régime</p>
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
        <p className="mb-0.5 text-xs font-semibold text-ink">Caractéristiques</p>
        <p className="mb-2 text-xs text-ink-muted">Calculées automatiquement à partir de la recette</p>
        <div className="flex flex-wrap gap-2">
          {CHARACTERISTICS.map(({ key, label, icon }) => (
            <RuleChip
              key={key}
              label={label}
              icon={icon}
              selected={characteristics[key]}
              onClick={() => onToggleCharacteristic(key)}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
