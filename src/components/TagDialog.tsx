"use client";

import { useRef, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import type { Tag, TagCategoryRow } from "@/lib/supabase/types";
import { ModalBackdrop } from "@/components/ModalBackdrop";
import { useClickOutside } from "@/lib/useClickOutside";
import { AddIcon, CheckIcon, ChevronDownIcon, CloseIcon } from "@/components/icons";

function CategorySelect({
  categories,
  value,
  onChange,
  onRequestCreate,
}: {
  categories: TagCategoryRow[];
  value: string;
  onChange: (id: string) => void;
  onRequestCreate: () => void;
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useClickOutside(containerRef, () => setOpen(false), open);

  const selected = categories.find((c) => c.id === value) ?? null;

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between gap-1 rounded-lg border border-border bg-surface px-3 py-2 text-left text-sm text-ink outline-none"
      >
        <span className="truncate">{selected?.name ?? ""}</span>
        <ChevronDownIcon className="h-4 w-4 flex-shrink-0 text-ink-muted" />
      </button>

      {open && (
        <div className="absolute left-0 right-0 top-full z-20 mt-1.5 rounded-xl border border-border bg-surface py-1 shadow-[0_8px_24px_rgba(44,44,42,0.12)]">
          <div className="max-h-56 overflow-y-auto overflow-x-hidden">
            {categories.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  onChange(c.id);
                  setOpen(false);
                }}
                className={`flex w-full items-center justify-between px-3 py-2 text-left text-[13px] hover:bg-background ${
                  c.id === value ? "font-medium text-accent" : "text-ink"
                }`}
              >
                {c.name}
                {c.id === value && <CheckIcon className="h-3.5 w-3.5 flex-shrink-0" />}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              onRequestCreate();
            }}
            className="flex w-full items-center gap-1.5 border-t border-border px-3 py-2 text-left text-[13px] text-accent hover:bg-background"
          >
            <AddIcon className="h-3.5 w-3.5" />
            Nouvelle catégorie
          </button>
        </div>
      )}
    </div>
  );
}

export function TagDialog({
  editing,
  categories,
  defaultCategoryId,
  onClose,
  onSaved,
  onCategoryCreated,
}: {
  editing: Tag | null;
  categories: TagCategoryRow[];
  defaultCategoryId: string;
  onClose: () => void;
  onSaved: (message: string, tag: Tag) => void;
  onCategoryCreated: (category: TagCategoryRow) => void;
}) {
  const [name, setName] = useState(editing?.name ?? "");
  const [categoryId, setCategoryId] = useState(editing?.category_id ?? defaultCategoryId);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [creatingCategory, setCreatingCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [categoryError, setCategoryError] = useState<string | null>(null);
  const [savingCategory, setSavingCategory] = useState(false);

  async function handleCreateCategory() {
    const trimmed = newCategoryName.trim();
    if (!trimmed) {
      setCategoryError("Entre un nom.");
      return;
    }

    setSavingCategory(true);
    setCategoryError(null);

    const { data, error: saveError } = await supabase
      .from("tag_categories")
      .insert({ name: trimmed })
      .select()
      .single();

    setSavingCategory(false);

    if (saveError || !data) {
      setCategoryError(
        saveError?.code === "23505" ? "Une catégorie porte déjà ce nom." : "Impossible de créer la catégorie."
      );
      return;
    }

    onCategoryCreated(data);
    setCategoryId(data.id);
    setCreatingCategory(false);
    setNewCategoryName("");
  }

  async function handleSave() {
    const trimmed = name.trim();
    if (!trimmed) {
      setError("Entre un nom.");
      return;
    }

    setSaving(true);
    setError(null);

    const { data, error: saveError } = editing
      ? await supabase.from("tags").update({ name: trimmed, category_id: categoryId }).eq("id", editing.id).select().single()
      : await supabase.from("tags").insert({ name: trimmed, category_id: categoryId }).select().single();

    setSaving(false);

    if (saveError || !data) {
      if (saveError?.code === "23505") {
        setError("Un tag porte déjà ce nom.");
      } else {
        setError("Impossible d'enregistrer le tag.");
      }
      return;
    }

    onSaved(editing ? "Tag modifié" : "Tag ajouté", data);
    onClose();
  }

  return (
    <ModalBackdrop onClose={onClose} maxWidth="max-w-md">
      <p className="text-[16px] font-semibold text-ink">{editing ? "Modifier le tag" : "Ajouter un tag"}</p>

      <div className="mt-4 flex flex-col gap-3">
        <label className="flex flex-col gap-1">
          <span className="text-xs font-semibold text-ink">
            Nom <span className="text-red-500">*</span>
          </span>
          <input
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setError(null);
            }}
            className="rounded-lg border border-border px-3 py-2 text-sm text-ink outline-none"
            autoFocus
          />
          {error && <p className="text-xs text-red-600">{error}</p>}
        </label>

        <label className="flex flex-col gap-1">
          <span className="text-xs font-semibold text-ink">Catégorie</span>
          <CategorySelect
            categories={categories}
            value={categoryId}
            onChange={setCategoryId}
            onRequestCreate={() => setCreatingCategory(true)}
          />
        </label>

        {creatingCategory && (
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-1.5">
              <input
                value={newCategoryName}
                onChange={(e) => {
                  setNewCategoryName(e.target.value);
                  setCategoryError(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleCreateCategory();
                  }
                }}
                placeholder="Nom de la nouvelle catégorie"
                autoFocus
                className="flex-1 rounded-lg border border-border px-2.5 py-1.5 text-[13px] text-ink outline-none"
              />
              <button
                type="button"
                onClick={handleCreateCategory}
                disabled={savingCategory}
                aria-label="Créer la catégorie"
                className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-md border border-accent bg-accent/10 text-accent hover:bg-accent/20 disabled:border-border disabled:bg-border/50 disabled:text-ink-muted"
              >
                <CheckIcon className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setCreatingCategory(false);
                  setNewCategoryName("");
                  setCategoryError(null);
                }}
                aria-label="Annuler"
                className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-md border border-border text-ink-muted hover:bg-background"
              >
                <CloseIcon className="h-4 w-4" />
              </button>
            </div>
            {categoryError && <p className="text-xs text-red-600">{categoryError}</p>}
          </div>
        )}
      </div>

      {!creatingCategory && (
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
      )}
    </ModalBackdrop>
  );
}
