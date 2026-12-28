"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import type { Material } from "@/lib/supabase/types";

export function useMaterials(): [Material[], (material: Material) => void] {
  const [materials, setMaterials] = useState<Material[]>([]);

  useEffect(() => {
    supabase
      .from("materials")
      .select("*")
      .order("name", { ascending: true })
      .then(({ data }) => setMaterials(data ?? []));
  }, []);

  function addMaterial(material: Material) {
    setMaterials((prev) => [...prev, material].sort((a, b) => a.name.localeCompare(b.name)));
  }

  return [materials, addMaterial];
}

export function MaterialPicker({
  materials,
  selectedIds,
  onChange,
}: {
  materials: Material[];
  selectedIds: string[];
  onChange: (ids: string[]) => void;
}) {
  function toggle(id: string) {
    if (selectedIds.includes(id)) {
      onChange(selectedIds.filter((materialId) => materialId !== id));
    } else {
      onChange([...selectedIds, id]);
    }
  }

  if (materials.length === 0) {
    return (
      <p className="text-sm text-ink-muted">Aucun matériel disponible pour l&apos;instant.</p>
    );
  }

  return (
    <div className="flex flex-wrap gap-2">
      {materials.map((material) => {
        const selected = selectedIds.includes(material.id);
        return (
          <button
            type="button"
            key={material.id}
            onClick={() => toggle(material.id)}
            className={`rounded-full border px-3 py-1.5 text-[13px] font-medium transition-colors ${
              selected
                ? "border-transparent bg-secondary text-white"
                : "border-border text-ink hover:bg-background"
            }`}
          >
            {material.name}
          </button>
        );
      })}
    </div>
  );
}
