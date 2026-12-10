"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import type { Tag, TagCategory } from "@/lib/supabase/types";

export function useTags() {
  const [tags, setTags] = useState<Tag[]>([]);

  useEffect(() => {
    supabase
      .from("tags")
      .select("*")
      .order("name", { ascending: true })
      .then(({ data }) => setTags(data ?? []));
  }, []);

  return tags;
}

function ChipGroup({
  tags,
  selectedIds,
  onToggle,
}: {
  tags: Tag[];
  selectedIds: string[];
  onToggle: (id: string) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {tags.map((tag) => {
        const selected = selectedIds.includes(tag.id);
        return (
          <button
            type="button"
            key={tag.id}
            onClick={() => onToggle(tag.id)}
            className={`rounded-full border px-3 py-1.5 text-[13px] font-medium transition-colors ${
              selected
                ? "border-transparent bg-accent text-white"
                : "border-border text-ink hover:bg-background"
            }`}
          >
            {tag.name}
          </button>
        );
      })}
    </div>
  );
}

const CATEGORY_LABELS: Record<TagCategory, string> = {
  typeDePlat: "Type de plat",
  regime: "Régime",
  autre: "Autre",
};

export function TagPicker({
  tags,
  selectedIds,
  onChange,
}: {
  tags: Tag[];
  selectedIds: string[];
  onChange: (ids: string[]) => void;
}) {
  function toggle(id: string) {
    if (selectedIds.includes(id)) {
      onChange(selectedIds.filter((tagId) => tagId !== id));
    } else {
      onChange([...selectedIds, id]);
    }
  }

  if (tags.length === 0) {
    return <p className="text-sm text-ink-muted">Aucun tag disponible pour l&apos;instant.</p>;
  }

  const categories: TagCategory[] = ["typeDePlat", "regime", "autre"];

  return (
    <div className="flex flex-col gap-3">
      {categories.map((category) => {
        const tagsInCategory = tags.filter((t) => t.category === category);
        if (tagsInCategory.length === 0) return null;
        return (
          <div key={category}>
            <p className="mb-2 text-xs font-semibold text-ink">{CATEGORY_LABELS[category]}</p>
            <ChipGroup tags={tagsInCategory} selectedIds={selectedIds} onToggle={toggle} />
          </div>
        );
      })}
    </div>
  );
}
