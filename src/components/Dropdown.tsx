"use client";

import { useRef, useState, type ComponentType, type ReactNode } from "react";
import { useClickOutside } from "@/lib/useClickOutside";

export function Dropdown({
  trigger,
  children,
  panelClassName = "",
  containerClassName = "relative inline-block",
}: {
  trigger: (state: { open: boolean; toggle: () => void }) => ReactNode;
  children: (close: () => void) => ReactNode;
  panelClassName?: string;
  containerClassName?: string;
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  useClickOutside(containerRef, () => setOpen(false), open);

  return (
    <div ref={containerRef} className={containerClassName}>
      {trigger({ open, toggle: () => setOpen((v) => !v) })}
      {open && (
        <div
          className={`absolute z-10 rounded-lg border border-border bg-surface shadow-[0_8px_24px_rgba(44,44,42,0.12)] animate-dropdown-in ${panelClassName}`}
        >
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  );
}

export function DropdownMenuItem({
  onClick,
  icon: Icon,
  danger,
  children,
}: {
  onClick: () => void;
  icon: ComponentType<{ className?: string }>;
  danger?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-background ${
        danger ? "text-danger" : "text-ink"
      }`}
    >
      <Icon className="h-4 w-4" />
      {children}
    </button>
  );
}
