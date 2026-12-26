"use client";

import { useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import { useSession } from "@/lib/supabase/useSession";
import { useProfile } from "@/lib/supabase/useProfile";
import type { Material } from "@/lib/supabase/types";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { MaterialDialog } from "@/components/MaterialDialog";
import { Toast } from "@/components/Toast";
import { useClickOutside } from "@/lib/useClickOutside";
import { AddIcon, DeleteIcon, EditIcon, MaterialsIcon, MoreIcon } from "@/components/icons";
import { Button } from "@/components/Button";
import { EmptyState } from "@/components/EmptyState";

function MaterialActionsMenu({
  materialName,
  onEdit,
  onDelete,
}: {
  materialName: string;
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
        aria-label={`Actions pour ${materialName}`}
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
            className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm text-danger hover:bg-background"
          >
            <DeleteIcon className="h-4 w-4" />
            Supprimer
          </button>
        </div>
      )}
    </div>
  );
}

function MaterialsLibrary() {
  const { session } = useSession();
  const { profile } = useProfile(session);
  const [materials, setMaterials] = useState<Material[]>([]);
  const [loading, setLoading] = useState(true);
  const [showDialog, setShowDialog] = useState(false);
  const [editingMaterial, setEditingMaterial] = useState<Material | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Material | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [undoAction, setUndoAction] = useState<(() => void) | null>(null);

  async function loadMaterials() {
    const { data } = await supabase.from("materials").select("*").order("name");
    setMaterials(data ?? []);
    setLoading(false);
  }

  useEffect(() => {
    loadMaterials();
  }, []);

  async function handleDelete(id: string) {
    const material = materials.find((m) => m.id === id);
    if (!material) return;
    const { data: linkedRecipeMaterials } = await supabase
      .from("recipe_materials")
      .select("recipe_id, material_id")
      .eq("material_id", id);
    await supabase.from("materials").delete().eq("id", id);
    setPendingDelete(null);
    loadMaterials();
    setToastMessage("Matériel supprimé");
    setUndoAction(() => () => restoreMaterial(material, linkedRecipeMaterials ?? []));
  }

  async function restoreMaterial(
    material: Material,
    recipeMaterials: { recipe_id: string; material_id: string }[]
  ) {
    await supabase.from("materials").insert(material);
    if (recipeMaterials.length) {
      await supabase.from("recipe_materials").insert(recipeMaterials);
    }
    loadMaterials();
    setToastMessage("Matériel restauré");
  }

  return (
    <main className="mx-auto max-w-4xl px-8 py-10">
      <div className="mb-5">
        <h1 className="text-display">Matériels</h1>
      </div>

      <div className="mb-5">
        <Button variant="primary" onClick={() => setShowDialog(true)}>
          <AddIcon className="h-4 w-4" />
          Ajouter un matériel
        </Button>
      </div>

      {loading ? (
        <p className="text-caption">Chargement...</p>
      ) : materials.length === 0 ? (
        <EmptyState
          icon={MaterialsIcon}
          title="Aucun matériel pour l'instant"
          description="Ajoute le matériel que tu utilises pour cuisiner."
          action={{ label: "Ajouter un matériel", onClick: () => setShowDialog(true) }}
        />
      ) : (
        <div className="rounded-2xl border border-border bg-surface p-4">
          <ul className="flex flex-wrap gap-2">
            {materials.map((material) => {
              const isMine = !!profile && material.owner_id === profile.id;
              return (
                <li
                  key={material.id}
                  className={`flex items-center gap-1 rounded-full border border-border bg-background py-1.5 pl-3 text-[13px] font-medium text-ink ${
                    isMine ? "pr-1.5" : "pr-3"
                  }`}
                >
                  {material.name}
                  {isMine && (
                    <MaterialActionsMenu
                      materialName={material.name}
                      onEdit={() => setEditingMaterial(material)}
                      onDelete={() => setPendingDelete(material)}
                    />
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {(showDialog || editingMaterial) && (
        <MaterialDialog
          editing={editingMaterial}
          onClose={() => {
            setShowDialog(false);
            setEditingMaterial(null);
          }}
          onSaved={(message) => {
            loadMaterials();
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

export default function MaterialsPage() {
  return <MaterialsLibrary />;
}
