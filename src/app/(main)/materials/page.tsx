"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase/client";
import { useProfile } from "@/lib/supabase/useProfile";
import type { Material } from "@/lib/supabase/types";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { MaterialDialog } from "@/components/MaterialDialog";
import { Toast } from "@/components/Toast";
import { Dropdown, DropdownMenuItem } from "@/components/Dropdown";
import { AddIcon, BackIcon, DeleteIcon, EditIcon, MaterialsIcon, MoreIcon } from "@/components/icons";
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
  return (
    <Dropdown
      trigger={({ toggle }) => (
        <button
          type="button"
          onClick={toggle}
          aria-label={`Actions pour ${materialName}`}
          className="flex h-5 w-5 items-center justify-center rounded-md text-ink-muted hover:bg-background"
        >
          <MoreIcon className="h-3.5 w-3.5" />
        </button>
      )}
      panelClassName="right-0 top-6 w-32 p-1"
    >
      {(close) => (
        <>
          <DropdownMenuItem
            icon={EditIcon}
            onClick={() => {
              close();
              onEdit();
            }}
          >
            Modifier
          </DropdownMenuItem>
          <DropdownMenuItem
            icon={DeleteIcon}
            danger
            onClick={() => {
              close();
              onDelete();
            }}
          >
            Supprimer
          </DropdownMenuItem>
        </>
      )}
    </Dropdown>
  );
}

function MaterialsLibrary() {
  const { profile } = useProfile();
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
    const { error } = await supabase.from("materials").delete().eq("id", id);
    setPendingDelete(null);
    if (error) {
      setToastMessage("Échec de la suppression");
      return;
    }
    loadMaterials();
    setToastMessage("Matériel supprimé");
    setUndoAction(() => () => restoreMaterial(material, linkedRecipeMaterials ?? []));
  }

  async function restoreMaterial(
    material: Material,
    recipeMaterials: { recipe_id: string; material_id: string }[]
  ) {
    const { error } = await supabase.from("materials").insert(material);
    if (error) {
      setToastMessage("Échec de la restauration");
      return;
    }
    if (recipeMaterials.length) {
      await supabase.from("recipe_materials").insert(recipeMaterials);
    }
    loadMaterials();
    setToastMessage("Matériel restauré");
  }

  return (
    <main className="mx-auto max-w-4xl px-4 py-10 md:px-8">
      <Link
        href="/library"
        className="mb-4 inline-flex items-center gap-1 text-[13px] font-semibold text-accent md:hidden"
      >
        <BackIcon className="h-4 w-4" />
        Retour
      </Link>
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
