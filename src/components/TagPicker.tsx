"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import type { Tag, TagCategoryRow } from "@/lib/supabase/types";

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

export function useTagCategories() {
  const [categories, setCategories] = useState<TagCategoryRow[]>([]);

  useEffect(() => {
    supabase
      .from("tag_categories")
      .select("*")
      .order("created_at", { ascending: true })
      .then(({ data }) => setCategories(data ?? []));
  }, []);

  return categories;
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

export function TagPicker({
  tags,
  selectedIds,
  onChange,
}: {
  tags: Tag[];
  selectedIds: string[];
  onChange: (ids: string[]) => void;
}) {
  const categories = useTagCategories();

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

  return (
    <div className="flex flex-col gap-3">
      {categories.map((category) => {
        const tagsInCategory = tags.filter((t) => t.category_id === category.id);
        if (tagsInCategory.length === 0) return null;
        return (
          <div key={category.id}>
            <p className="mb-2 text-xs font-semibold text-ink">{category.name}</p>
            <ChipGroup tags={tagsInCategory} selectedIds={selectedIds} onToggle={toggle} />
          </div>
        );
      })}
    </div>
  );
}
