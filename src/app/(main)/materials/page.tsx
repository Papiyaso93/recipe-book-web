"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import type { Material } from "@/lib/supabase/types";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { Toast } from "@/components/Toast";

function MaterialsLibrary() {
  const [materials, setMaterials] = useState<Material[]>([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Material | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  async function loadMaterials() {
    const { data } = await supabase.from("materials").select("*").order("name");
    setMaterials(data ?? []);
    setLoading(false);
  }

  useEffect(() => {
    loadMaterials();
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);

    const { error } = await supabase.from("materials").insert({ name });

    setSaving(false);

    if (error) {
      setError(error.message);
      return;
    }

    setName("");
    loadMaterials();
    setToastMessage("Matériel ajouté");
  }

  async function handleDelete(id: string) {
    await supabase.from("materials").delete().eq("id", id);
    setPendingDelete(null);
    loadMaterials();
    setToastMessage("Matériel supprimé");
  }

  return (
    <main className="mx-auto max-w-4xl px-8 py-10">
      <h1 className="mb-6 text-2xl font-bold">Matériel</h1>

      <form onSubmit={handleSubmit} className="mb-8 flex gap-3">
        <input
          required
          placeholder="Nom du matériel"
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
      ) : materials.length === 0 ? (
        <p className="text-sm text-neutral-500">Aucun matériel pour l&apos;instant.</p>
      ) : (
        <ul className="flex flex-wrap gap-2">
          {materials.map((material) => (
            <li
              key={material.id}
              className="flex items-center gap-2 rounded-full border border-neutral-200 px-3 py-1 text-sm"
            >
              {material.name}
              <button
                onClick={() => setPendingDelete(material)}
                className="text-red-600"
                aria-label={`Supprimer ${material.name}`}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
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

export default function MaterialsPage() {
  return <MaterialsLibrary />;
}
