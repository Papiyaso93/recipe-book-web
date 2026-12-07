"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AuthGate } from "@/components/AuthGate";
import { supabase } from "@/lib/supabase/client";
import type { Tag } from "@/lib/supabase/types";

function TagsLibrary() {
  const [tags, setTags] = useState<Tag[]>([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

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

    const { error } = await supabase.from("tags").insert({ name });

    setSaving(false);

    if (error) {
      setError(error.message);
      return;
    }

    setName("");
    loadTags();
  }

  async function handleDelete(id: string) {
    if (!confirm("Supprimer ce tag ?")) return;
    await supabase.from("tags").delete().eq("id", id);
    loadTags();
  }

  return (
    <main className="mx-auto max-w-2xl px-6 py-10">
      <Link href="/" className="text-sm text-neutral-500 underline">
        ← Mes recettes
      </Link>

      <h1 className="mt-4 mb-6 text-2xl font-bold">Tags</h1>

      <form onSubmit={handleSubmit} className="mb-8 flex gap-3">
        <input
          required
          placeholder="Nom du tag"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="flex-1 rounded-lg border border-neutral-300 px-3 py-2"
        />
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
        <ul className="flex flex-wrap gap-2">
          {tags.map((tag) => (
            <li
              key={tag.id}
              className="flex items-center gap-2 rounded-full border border-neutral-200 px-3 py-1 text-sm"
            >
              {tag.name}
              <button
                onClick={() => handleDelete(tag.id)}
                className="text-red-600"
                aria-label={`Supprimer ${tag.name}`}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}

export default function TagsPage() {
  return (
    <AuthGate>
      <TagsLibrary />
    </AuthGate>
  );
}
