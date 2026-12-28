"use client";

import { useEffect, useState } from "react";

export function ModalBackdrop({
  onClose,
  maxWidth = "max-w-sm",
  children,
}: {
  onClose: () => void;
  maxWidth?: string;
  children: React.ReactNode;
}) {
  const [viewport, setViewport] = useState<{ top: number; height: number } | null>(null);

  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    function update() {
      setViewport({ top: vv!.offsetTop, height: vv!.height });
    }
    update();
    vv.addEventListener("resize", update);
    vv.addEventListener("scroll", update);
    return () => {
      vv.removeEventListener("resize", update);
      vv.removeEventListener("scroll", update);
    };
  }, []);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink/50 animate-fade-in md:items-center md:p-4"
      style={viewport ? { top: viewport.top, height: viewport.height } : undefined}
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
