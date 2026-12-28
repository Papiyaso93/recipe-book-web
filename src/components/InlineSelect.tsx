"use client";

import { useRef, useState } from "react";
import { CheckIcon, ChevronDownIcon } from "@/components/icons";
import { useClickOutside } from "@/lib/useClickOutside";
import { ModalBackdrop } from "@/components/ModalBackdrop";

export function InlineSelect<T extends string>({
  value,
  options,
  onChange,
  className,
  buttonClassName,
  chevronClassName,
  placeholder,
  title,
  footer,
}: {
  value: T | null;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
  className?: string;
  buttonClassName?: string;
  chevronClassName?: string;
  placeholder?: string;
  title?: string;
  footer?: (close: () => void) => React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  useClickOutside(containerRef, () => setOpen(false), open);

  const selected = options.find((o) => o.value === value) ?? null;

  function selectOption(optionValue: T) {
    onChange(optionValue);
    setOpen(false);
  }

  return (
    <div ref={containerRef} className={`relative ${className ?? ""}`}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={
          buttonClassName ??
          "flex w-full items-center justify-between gap-1 rounded-xl border border-border bg-surface px-3.5 py-2.5 text-left text-sm text-ink outline-none focus:border-accent"
        }
      >
        <span className={selected ? "truncate" : "truncate text-ink-muted"}>
          {selected?.label ?? placeholder ?? ""}
        </span>
        <ChevronDownIcon className={chevronClassName ?? "h-4 w-4 flex-shrink-0 text-ink-muted"} />
      </button>

      {open && (
        <div className="md:hidden">
          <ModalBackdrop onClose={() => setOpen(false)} maxWidth="max-w-sm">
            {title && <p className="mb-3 text-h2">{title}</p>}
            <div className="flex flex-col gap-0.5">
              {options.map((o) => (
                <button
                  key={o.value}
                  type="button"
                  onClick={() => selectOption(o.value)}
                  className={`flex items-center justify-between rounded-xl px-3 py-2.5 text-left text-sm ${
                    o.value === value ? "font-semibold text-accent" : "text-ink"
                  }`}
                >
                  {o.label}
                  {o.value === value && <CheckIcon className="h-4 w-4 flex-shrink-0" />}
                </button>
              ))}
            </div>
            {footer?.(() => setOpen(false))}
          </ModalBackdrop>
        </div>
      )}

      {open && (
        <div className="absolute left-0 right-0 top-full z-20 mt-1.5 hidden rounded-xl border border-border bg-surface py-1 shadow-[0_8px_24px_rgba(44,44,42,0.12)] animate-dropdown-in md:block">
          <div className="max-h-56 overflow-y-auto overflow-x-hidden">
            {options.map((o) => (
              <button
                key={o.value}
                type="button"
                onClick={() => selectOption(o.value)}
                className={`flex w-full items-center justify-between px-3 py-2 text-left text-[13px] hover:bg-background ${
                  o.value === value ? "font-medium text-accent" : "text-ink"
                }`}
              >
                {o.label}
                {o.value === value && <CheckIcon className="h-3.5 w-3.5 flex-shrink-0" />}
              </button>
            ))}
          </div>
          {footer?.(() => setOpen(false))}
        </div>
      )}
    </div>
  );
}
