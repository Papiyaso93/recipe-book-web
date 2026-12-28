"use client";

export function ModalBackdrop({
  onClose,
  maxWidth = "max-w-sm",
  children,
}: {
  onClose: () => void;
  maxWidth?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink/50 animate-fade-in md:items-center md:p-4"
      onClick={onClose}
    >
      <div
        className={`w-full ${maxWidth} max-h-[85vh] overflow-y-auto rounded-t-2xl border-t border-border bg-surface p-5 pb-[calc(env(safe-area-inset-bottom)+20px)] shadow-[0_-8px_24px_rgba(44,44,42,0.12)] animate-sheet-up md:max-h-[90vh] md:rounded-2xl md:border md:pb-5 md:shadow-[0_8px_24px_rgba(44,44,42,0.12)] md:animate-scale-in`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-3 h-1 w-9 shrink-0 rounded-full bg-border md:hidden" />
        {children}
      </div>
    </div>
  );
}
