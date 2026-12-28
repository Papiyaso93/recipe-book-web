"use client";

import { ModalBackdrop } from "@/components/ModalBackdrop";
import { Button } from "@/components/Button";

export function ConfirmDialog({
  title,
  description,
  confirmLabel,
  cancelLabel = "Annuler",
  onConfirm,
  onCancel,
}: {
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <ModalBackdrop onClose={onCancel}>
      <p className="text-h2">{title}</p>
      <p className="mt-1.5 text-body">{description}</p>

      <div className="mt-5 flex flex-col-reverse gap-2 md:flex-row md:justify-end">
        <Button variant="secondary" className="w-full md:w-auto" onClick={onCancel}>
          {cancelLabel}
        </Button>
        <Button variant="destructive" className="w-full md:w-auto" onClick={onConfirm}>
          {confirmLabel}
        </Button>
      </div>
    </ModalBackdrop>
  );
}
