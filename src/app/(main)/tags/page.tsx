"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import type { Tag, TagCategory } from "@/lib/supabase/types";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { Toast } from "@/components/Toast";

const CATEGORY_LABELS: Record<TagCategory, string> = {
  typeDePlat: "Type de plat",
  regime: "Régime",
  autre: "Autre",
};

function TagsLibrary() {
  const [tags, setTags] = useState<Tag[]>([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState("");
  const [category, setCategory] = useState<TagCategory>("autre");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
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

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);

    const { error } = await supabase.from("tags").insert({ name, category });

    setSaving(false);

    if (error) {
      setError(error.message);
      return;
    }

    setName("");
    loadTags();
    setToastMessage("Tag ajouté");
  }

  async function handleDelete(id: string) {
    await supabase.from("tags").delete().eq("id", id);
    setPendingDelete(null);
    loadTags();
    setToastMessage("Tag supprimé");
  }

  return (
    <main className="mx-auto max-w-4xl px-8 py-10">
      <h1 className="mb-6 text-2xl font-bold">Tags</h1>

      <form onSubmit={handleSubmit} className="mb-8 flex gap-3">
        <input
          required
          placeholder="Nom du tag"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="flex-1 rounded-lg border border-neutral-300 px-3 py-2"
        />
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value as TagCategory)}
          className="rounded-lg border border-neutral-300 px-3 py-2"
        >
          {(Object.keys(CATEGORY_LABELS) as TagCategory[]).map((key) => (
            <option key={key} value={key}>
              {CATEGORY_LABELS[key]}
            </option>
          ))}
        </select>
        <button
          type="submit"
          disabled={saving}
          className="rounded-lg bg-green-700 px-3 py-2 text-sm font-medium text-white disabled:opacity-50"
        >
          {saving ? "..." : "Ajouter"}
        </button>
      </form>

      {error && <p className="mb-4 text-sm text-red-600">{error}</p>}

      {loading ? (
        <p className="text-sm text-neutral-500">Chargement...</p>
      ) : tags.length === 0 ? (
        <p className="text-sm text-neutral-500">Aucun tag pour l&apos;instant.</p>
      ) : (
        (["typeDePlat", "regime", "autre"] as TagCategory[]).map((cat) => {
          const tagsInCategory = tags.filter((t) => t.category === cat);
          if (tagsInCategory.length === 0) return null;
          return (
            <div key={cat} className="mb-6">
              <h2 className="mb-2 text-sm font-medium text-neutral-500">
                {CATEGORY_LABELS[cat]}
              </h2>
              <ul className="flex flex-wrap gap-2">
                {tagsInCategory.map((tag) => (
                  <li
                    key={tag.id}
                    className="flex items-center gap-2 rounded-full border border-neutral-200 px-3 py-1 text-sm"
                  >
                    {tag.name}
                    <button
                      onClick={() => setPendingDelete(tag)}
                      className="text-red-600"
                      aria-label={`Supprimer ${tag.name}`}
                    >
                      ×
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          );
        })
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
