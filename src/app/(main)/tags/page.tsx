"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import { useSession } from "@/lib/supabase/useSession";
import { useProfile } from "@/lib/supabase/useProfile";
import type { Tag, TagCategory } from "@/lib/supabase/types";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { InlineSelect } from "@/components/InlineSelect";
import { ModalBackdrop } from "@/components/ModalBackdrop";
import { Toast } from "@/components/Toast";
import { AddIcon, CloseIcon } from "@/components/icons";

const OWN_LABEL = "Personnel";

const CATEGORY_LABELS: Record<TagCategory, string> = {
  typeDePlat: "Type de plat",
  regime: "Régime",
  autre: "Autre",
};

const CATEGORY_ORDER: TagCategory[] = ["typeDePlat", "regime", "autre"];

function AddTagDialog({
  onClose,
  onSaved,
}: {
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [name, setName] = useState("");
  const [category, setCategory] = useState<TagCategory>("autre");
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

    const { error: saveError } = await supabase.from("tags").insert({ name: trimmed, category });

    setSaving(false);

    if (saveError) {
      if (saveError.code === "23505") {
        setError("Un tag porte déjà ce nom.");
      } else {
        setError("Impossible d'enregistrer le tag.");
      }
      return;
    }

    onSaved("Tag ajouté");
    onClose();
  }

  return (
    <ModalBackdrop onClose={onClose} maxWidth="max-w-md">
      <p className="text-[16px] font-semibold text-ink">Ajouter un tag</p>

      <div className="mt-4 flex flex-col gap-3">
        <label className="flex flex-col gap-1">
          <span className="text-xs font-semibold text-ink">
            Nom <span className="text-red-500">*</span>
          </span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="rounded-lg border border-border px-3 py-2 text-sm text-ink outline-none"
            autoFocus
          />
          {error && <p className="text-xs text-red-600">{error}</p>}
        </label>

        <label className="flex flex-col gap-1">
          <span className="text-xs font-semibold text-ink">Catégorie</span>
          <InlineSelect
            value={category}
            options={CATEGORY_ORDER.map((key) => ({ value: key, label: CATEGORY_LABELS[key] }))}
            onChange={setCategory}
          />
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

function TagsLibrary() {
  const { session } = useSession();
  const { profile } = useProfile(session);
  const [tags, setTags] = useState<Tag[]>([]);
  const [loading, setLoading] = useState(true);
  const [showDialog, setShowDialog] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<Tag | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  async function loadTags() {
    const { data } = await supabase.from("tags").select("*").order("name");
    setTags(data ?? []);
    setLoading(false);
  }

  useEffect(() => {
    loadTags();
  }, []);

  async function handleDelete(id: string) {
    await supabase.from("tags").delete().eq("id", id);
    setPendingDelete(null);
    loadTags();
    setToastMessage("Tag supprimé");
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
        <div className="flex flex-col gap-6">
          {CATEGORY_ORDER.map((cat) => {
            const tagsInCategory = tags.filter((t) => t.category === cat);
            if (tagsInCategory.length === 0) return null;
            return (
              <div key={cat}>
                <p className="mb-2 text-xs font-semibold text-ink">{CATEGORY_LABELS[cat]}</p>
                <ul className="flex flex-wrap gap-2">
                  {tagsInCategory.map((tag) => {
                    const isMine = !!profile && tag.owner_id === profile.id;
                    return (
                      <li
                        key={tag.id}
                        className="flex items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1.5 text-[13px] font-medium text-ink"
                      >
                        {tag.name}
                        {isMine && (
                          <span className="rounded-full bg-background px-1.5 py-0.5 text-[11px] font-medium text-ink-muted">
                            {OWN_LABEL}
                          </span>
                        )}
                        {isMine && (
                          <button
                            onClick={() => setPendingDelete(tag)}
                            aria-label={`Supprimer ${tag.name}`}
                            className="text-ink-muted hover:text-red-600"
                          >
                            <CloseIcon className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </div>
      )}

      {showDialog && (
        <AddTagDialog
          onClose={() => setShowDialog(false)}
          onSaved={(message) => {
            loadTags();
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

export default function TagsPage() {
  return <TagsLibrary />;
}
