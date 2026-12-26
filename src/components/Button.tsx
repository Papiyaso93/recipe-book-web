import type { ButtonHTMLAttributes } from "react";

type ButtonVariant = "primary" | "secondary" | "destructive" | "ghost";

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    "bg-accent text-white hover:bg-accent/90 disabled:bg-border disabled:text-ink-muted",
  secondary:
    "border border-border bg-surface text-ink hover:bg-background disabled:text-ink-muted",
  destructive:
    "bg-danger text-white hover:bg-danger/90 disabled:bg-border disabled:text-ink-muted",
  ghost: "bg-transparent text-accent hover:underline disabled:text-ink-muted disabled:no-underline px-0 py-0",
};

export function Button({
  variant = "primary",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant }) {
  const base =
    variant === "ghost"
      ? "inline-flex items-center gap-1.5 text-[13px] font-semibold disabled:cursor-not-allowed"
      : "inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-[13px] font-semibold disabled:cursor-not-allowed";

  return <button className={`${base} ${VARIANT_CLASSES[variant]} ${className}`} {...props} />;
}
