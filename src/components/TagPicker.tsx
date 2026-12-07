"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import type { Tag } from "@/lib/supabase/types";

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
    return <p className="text-sm text-neutral-500">Aucun tag disponible pour l&apos;instant.</p>;
  }

  return (
    <div className="flex flex-wrap gap-2">
      {tags.map((tag) => {
        const selected = selectedIds.includes(tag.id);
        return (
          <button
            type="button"
            key={tag.id}
            onClick={() => toggle(tag.id)}
            className={`rounded-full border px-3 py-1 text-sm ${
              selected
                ? "border-green-700 bg-green-700 text-white"
                : "border-neutral-300 text-neutral-700"
            }`}
          >
            {tag.name}
          </button>
        );
      })}
    </div>
  );
}
