"use client";

import { ModalBackdrop } from "@/components/ModalBackdrop";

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
      <p className="text-[16px] font-semibold text-ink">{title}</p>
      <p className="mt-1.5 text-[13px] text-ink-muted">{description}</p>

      <div className="mt-5 flex justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-xl border border-border px-4 py-2 text-[13px] font-medium text-ink transition-colors hover:bg-background"
        >
          {cancelLabel}
        </button>
        <button
          type="button"
          onClick={onConfirm}
          className="rounded-xl bg-red-600 px-4 py-2 text-[13px] font-semibold text-white hover:bg-red-700"
        >
          {confirmLabel}
        </button>
      </div>
    </ModalBackdrop>
  );
}
