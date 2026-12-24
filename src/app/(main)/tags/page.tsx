"use client";

import { useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import { useSession } from "@/lib/supabase/useSession";
import { useProfile } from "@/lib/supabase/useProfile";
import type { Tag, TagCategoryRow } from "@/lib/supabase/types";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { ModalBackdrop } from "@/components/ModalBackdrop";
import { Toast } from "@/components/Toast";
import { useClickOutside } from "@/lib/useClickOutside";
import { AddIcon, CheckIcon, ChevronDownIcon, CloseIcon, DeleteIcon, EditIcon, MoreIcon } from "@/components/icons";

const DEFAULT_CATEGORY_NAME = "Autre";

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

function TagActionsMenu({
  tagName,
  onEdit,
  onDelete,
}: {
  tagName: string;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  useClickOutside(containerRef, () => setOpen(false), open);

  return (
    <div ref={containerRef} className="relative inline-block">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={`Actions pour ${tagName}`}
        className="flex h-5 w-5 items-center justify-center rounded-md text-ink-muted hover:bg-background"
      >
        <MoreIcon className="h-3.5 w-3.5" />
      </button>
      {open && (
        <div className="absolute right-0 top-6 z-10 w-32 rounded-lg border border-border bg-surface p-1 shadow-[0_8px_24px_rgba(44,44,42,0.12)]">
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              onEdit();
            }}
            className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm text-ink hover:bg-background"
          >
            <EditIcon className="h-4 w-4" />
            Modifier
          </button>
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              onDelete();
            }}
            className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm text-red-600 hover:bg-background"
          >
            <DeleteIcon className="h-4 w-4" />
            Supprimer
          </button>
        </div>
      )}
    </div>
  );
}

function CategoryActionsMenu({
  categoryName,
  onRename,
  onDelete,
}: {
  categoryName: string;
  onRename: () => void;
  onDelete: () => void;
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  useClickOutside(containerRef, () => setOpen(false), open);

  return (
    <div ref={containerRef} className="relative inline-block">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={`Actions pour la catégorie ${categoryName}`}
        className="flex h-6 w-6 items-center justify-center rounded-md text-ink-muted hover:bg-background"
      >
        <MoreIcon className="h-3.5 w-3.5" />
      </button>
      {open && (
        <div className="absolute left-0 top-7 z-10 w-36 rounded-lg border border-border bg-surface p-1 shadow-[0_8px_24px_rgba(44,44,42,0.12)]">
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              onRename();
            }}
            className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm text-ink hover:bg-background"
          >
            <EditIcon className="h-4 w-4" />
            Renommer
          </button>
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              onDelete();
            }}
            className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm text-red-600 hover:bg-background"
          >
            <DeleteIcon className="h-4 w-4" />
            Supprimer
          </button>
        </div>
      )}
    </div>
  );
}

function RenameCategoryDialog({
  category,
  onClose,
  onRenamed,
}: {
  category: TagCategoryRow;
  onClose: () => void;
  onRenamed: () => void;
}) {
  const [name, setName] = useState(category.name);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSave() {
    const trimmed = name.trim();
    if (!trimmed) {
      setError("Entre un nom.");
      return;
    }

    setSaving(true);
    setError(null);

    const { error: saveError } = await supabase
      .from("tag_categories")
      .update({ name: trimmed })
      .eq("id", category.id);

    setSaving(false);

    if (saveError) {
      setError(saveError.code === "23505" ? "Une catégorie porte déjà ce nom." : "Impossible de renommer.");
      return;
    }

    onRenamed();
    onClose();
  }

  return (
    <ModalBackdrop onClose={onClose} maxWidth="max-w-md">
      <p className="text-[16px] font-semibold text-ink">Renommer la catégorie</p>

      <div className="mt-4 flex flex-col gap-1">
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

function TagDialog({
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
  onSaved: (message: string) => void;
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

    const { error: saveError } = editing
      ? await supabase.from("tags").update({ name: trimmed, category_id: categoryId }).eq("id", editing.id)
      : await supabase.from("tags").insert({ name: trimmed, category_id: categoryId });

    setSaving(false);

    if (saveError) {
      if (saveError.code === "23505") {
        setError("Un tag porte déjà ce nom.");
      } else {
        setError("Impossible d'enregistrer le tag.");
      }
      return;
    }

    onSaved(editing ? "Tag modifié" : "Tag ajouté");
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

function TagsLibrary() {
  const { session } = useSession();
  const { profile } = useProfile(session);
  const [tags, setTags] = useState<Tag[]>([]);
  const [categories, setCategories] = useState<TagCategoryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [showDialog, setShowDialog] = useState(false);
  const [editingTag, setEditingTag] = useState<Tag | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Tag | null>(null);
  const [pendingDeleteCategory, setPendingDeleteCategory] = useState<TagCategoryRow | null>(null);
  const [renamingCategory, setRenamingCategory] = useState<TagCategoryRow | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [undoAction, setUndoAction] = useState<(() => void) | null>(null);

  async function loadData() {
    const [tagsRes, categoriesRes] = await Promise.all([
      supabase.from("tags").select("*").order("name"),
      supabase.from("tag_categories").select("*").order("created_at"),
    ]);
    setTags(tagsRes.data ?? []);
    setCategories(categoriesRes.data ?? []);
    setLoading(false);
  }

  useEffect(() => {
    loadData();
  }, []);

  async function handleDelete(id: string) {
    const tag = tags.find((t) => t.id === id);
    if (!tag) return;
    const { data: linkedRecipeTags } = await supabase
      .from("recipe_tags")
      .select("recipe_id, tag_id")
      .eq("tag_id", id);
    await supabase.from("tags").delete().eq("id", id);
    setPendingDelete(null);
    loadData();
    setToastMessage("Tag supprimé");
    setUndoAction(() => () => restoreTag(tag, linkedRecipeTags ?? []));
  }

  async function restoreTag(tag: Tag, recipeTags: { recipe_id: string; tag_id: string }[]) {
    await supabase.from("tags").insert(tag);
    if (recipeTags.length) {
      await supabase.from("recipe_tags").insert(recipeTags);
    }
    loadData();
    setToastMessage("Tag restauré");
  }

  const defaultCategoryId =
    categories.find((c) => c.owner_id === null && c.name === DEFAULT_CATEGORY_NAME)?.id ?? categories[0]?.id ?? "";
  const firstOwnCategoryId = categories.find((c) => !!profile && c.owner_id === profile.id)?.id;

  async function handleDeleteCategory(category: TagCategoryRow) {
    const tagsInCategory = tags.filter((t) => t.category_id === category.id);
    const movedTagIds = tagsInCategory.map((t) => t.id);
    if (tagsInCategory.length > 0) {
      await supabase.from("tags").update({ category_id: defaultCategoryId }).eq("category_id", category.id);
    }
    await supabase.from("tag_categories").delete().eq("id", category.id);
    setPendingDeleteCategory(null);
    loadData();
    setToastMessage("Catégorie supprimée");
    setUndoAction(() => () => restoreCategory(category, movedTagIds));
  }

  async function restoreCategory(category: TagCategoryRow, movedTagIds: string[]) {
    await supabase.from("tag_categories").insert(category);
    if (movedTagIds.length) {
      await supabase.from("tags").update({ category_id: category.id }).in("id", movedTagIds);
    }
    loadData();
    setToastMessage("Catégorie restaurée");
  }

  return (
    <main className="mx-auto max-w-4xl px-8 py-10">
      <div className="mb-5">
        <h1 className="text-[26px] font-bold text-ink">Tags</h1>
      </div>

      <div className="mb-5">
        <button
          onClick={() => setShowDialog(true)}
          className="flex items-center gap-1.5 rounded-[9px] bg-accent px-3.5 py-2 text-[13px] font-semibold text-white"
        >
          <AddIcon className="h-[15px] w-[15px]" />
          Ajouter un tag
        </button>
      </div>

      {loading ? (
        <p className="text-sm text-ink-muted">Chargement...</p>
      ) : tags.length === 0 ? (
        <p className="text-sm text-ink-muted">Aucun tag pour l&apos;instant.</p>
      ) : (
        <div className="flex flex-col gap-3">
          {categories.map((cat) => {
            const tagsInCategory = tags.filter((t) => t.category_id === cat.id);
            const isOwnCategory = !!profile && cat.owner_id === profile.id;
            if (tagsInCategory.length === 0 && !isOwnCategory) return null;
            const isFirstOwnCategory = isOwnCategory && cat.id === firstOwnCategoryId;
            return (
              <div key={cat.id}>
                {isFirstOwnCategory && (
                  <div className="mb-3 mt-3 flex items-center gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
                      Tes catégories
                    </span>
                    <div className="h-px flex-1 bg-border" />
                  </div>
                )}
                <div
                  className={`relative rounded-2xl border bg-surface p-4 ${
                    isOwnCategory ? "border-accent/30" : "border-border"
                  }`}
                >
                  {isOwnCategory && (
                    <div className="absolute right-3 top-3">
                      <CategoryActionsMenu
                        categoryName={cat.name}
                        onRename={() => setRenamingCategory(cat)}
                        onDelete={() => setPendingDeleteCategory(cat)}
                      />
                    </div>
                  )}
                  <p className="mb-2.5 text-xs font-semibold text-ink">{cat.name}</p>
                  {tagsInCategory.length === 0 ? (
                    <p className="text-xs text-ink-muted">Aucun tag dans cette catégorie.</p>
                  ) : (
                    <ul className="flex flex-wrap gap-2">
                      {tagsInCategory.map((tag) => {
                        const isMine = !!profile && tag.owner_id === profile.id;
                        return (
                          <li
                            key={tag.id}
                            className={`flex items-center gap-1 rounded-full border border-border bg-background py-1.5 pl-3 text-[13px] font-medium text-ink ${
                              isMine ? "pr-1.5" : "pr-3"
                            }`}
                          >
                            {tag.name}
                            {isMine && (
                              <TagActionsMenu
                                tagName={tag.name}
                                onEdit={() => setEditingTag(tag)}
                                onDelete={() => setPendingDelete(tag)}
                              />
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {(showDialog || editingTag) && (
        <TagDialog
          editing={editingTag}
          categories={categories}
          defaultCategoryId={defaultCategoryId}
          onClose={() => {
            setShowDialog(false);
            setEditingTag(null);
          }}
          onSaved={(message) => {
            loadData();
            setToastMessage(message);
          }}
          onCategoryCreated={(category) => setCategories((prev) => [...prev, category])}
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

      {renamingCategory && (
        <RenameCategoryDialog
          category={renamingCategory}
          onClose={() => setRenamingCategory(null)}
          onRenamed={loadData}
        />
      )}

      {pendingDeleteCategory && (
        <ConfirmDialog
          title={`Supprimer la catégorie "${pendingDeleteCategory.name}" ?`}
          description={
            tags.some((t) => t.category_id === pendingDeleteCategory.id)
              ? `Les tags de cette catégorie seront déplacés vers "${DEFAULT_CATEGORY_NAME}".`
              : "Cette action est irréversible."
          }
          confirmLabel="Supprimer"
          cancelLabel="Annuler"
          onConfirm={() => handleDeleteCategory(pendingDeleteCategory)}
          onCancel={() => setPendingDeleteCategory(null)}
        />
      )}

      <Toast
        message={toastMessage}
        onHide={() => {
          setToastMessage(null);
          setUndoAction(null);
        }}
        duration={undoAction ? 5000 : undefined}
        actionLabel={undoAction ? "Annuler" : undefined}
        onAction={undoAction ?? undefined}
      />
    </main>
  );
}

export default function TagsPage() {
  return <TagsLibrary />;
}
