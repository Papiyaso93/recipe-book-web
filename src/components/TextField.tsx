import { useState, type InputHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { RevealIcon, HideIcon } from "@/components/icons";

const FIELD_CLASSES =
  "w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm text-ink outline-none focus:border-accent";

export function TextField({
  label,
  error,
  className = "",
  id,
  type,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { label?: string; error?: string }) {
  const [isRevealed, setIsRevealed] = useState(false);

  if (type === "password") {
    return (
      <label className="flex flex-col gap-1">
        {label && <span className="text-label">{label}</span>}
        <div className="flex items-center gap-2 rounded-xl border border-border bg-surface px-3.5 py-2.5 focus-within:border-accent">
          <input
            id={id}
            type={isRevealed ? "text" : "password"}
            className={`flex-1 text-sm text-ink outline-none ${className}`}
            {...props}
          />
          <button
            type="button"
            onClick={() => setIsRevealed((v) => !v)}
            aria-label={isRevealed ? "Masquer le mot de passe" : "Afficher le mot de passe"}
            className="text-ink-muted"
          >
            {isRevealed ? <HideIcon className="h-4 w-4" /> : <RevealIcon className="h-4 w-4" />}
          </button>
        </div>
        {error && <p className="text-xs text-danger">{error}</p>}
      </label>
    );
  }

  return (
    <label className="flex flex-col gap-1">
      {label && <span className="text-label">{label}</span>}
      <input id={id} type={type} className={`${FIELD_CLASSES} ${className}`} {...props} />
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
