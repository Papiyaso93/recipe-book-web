import type { InputHTMLAttributes, TextareaHTMLAttributes } from "react";

const FIELD_CLASSES =
  "w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm text-ink outline-none focus:border-accent";

export function TextField({
  label,
  error,
  className = "",
  id,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { label?: string; error?: string }) {
  return (
    <label className="flex flex-col gap-1">
      {label && <span className="text-label">{label}</span>}
      <input id={id} className={`${FIELD_CLASSES} ${className}`} {...props} />
      {error && <p className="text-xs text-danger">{error}</p>}
    </label>
  );
}

export function TextAreaField({
  label,
  error,
  className = "",
  id,
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement> & { label?: string; error?: string }) {
  return (
    <label className="flex flex-col gap-1">
      {label && <span className="text-label">{label}</span>}
      <textarea id={id} className={`${FIELD_CLASSES} resize-none ${className}`} {...props} />
      {error && <p className="text-xs text-danger">{error}</p>}
    </label>
  );
}
