"use client";

import { useRouter } from "next/navigation";
import {
  ChevronRightIcon,
  CloseIcon,
  ManualCreationIcon,
  PhotoCreationIcon,
  UrlCreationIcon,
} from "@/components/icons";

function Option({
  icon: Icon,
  title,
  description,
  badge,
  disabled,
  onClick,
}: {
  icon: typeof ManualCreationIcon;
  title: string;
  description: string;
  badge?: string;
  disabled?: boolean;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`flex items-center gap-3.5 rounded-xl border px-4 py-3.5 text-left transition-colors ${
        disabled ? "cursor-default border-border bg-background" : "border-border hover:bg-background"
      }`}
    >
      <span
        className={`flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-[10px] ${
          disabled ? "bg-ink-muted/10" : "bg-accent/10"
        }`}
      >
        <Icon className={`h-[19px] w-[19px] ${disabled ? "text-ink-muted" : "text-accent"}`} />
      </span>
      <span className="flex-1">
        <span className="flex items-center gap-1.5">
          <span className={`text-[14px] font-semibold ${disabled ? "text-ink-muted" : "text-ink"}`}>
            {title}
          </span>
          {badge && (
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                disabled ? "bg-ink-muted/10 text-ink-muted" : "bg-accent/10 text-accent"
              }`}
            >
              {badge}
            </span>
          )}
        </span>
        <span className="mt-0.5 block text-xs text-ink-muted">{description}</span>
      </span>
      {!disabled && <ChevronRightIcon className="h-[18px] w-[18px] flex-shrink-0 text-ink-muted" />}
    </button>
  );
}

export function CreateRecipeModal({ onClose }: { onClose: () => void }) {
  const router = useRouter();

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-border bg-surface p-5 shadow-[0_8px_24px_rgba(44,44,42,0.12)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-start justify-between">
          <div>
            <p className="text-[16px] font-semibold text-ink">Nouvelle recette</p>
            <p className="mt-0.5 text-[13px] text-ink-muted">Comment veux-tu l&apos;ajouter ?</p>
          </div>
          <button
            onClick={onClose}
            aria-label="Fermer"
            className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-md text-ink-muted hover:bg-background"
          >
            <CloseIcon className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-col gap-2.5">
          <Option
            icon={ManualCreationIcon}
            title="Manuellement"
            description="Je remplis le formulaire moi-même"
            onClick={() => {
              onClose();
              router.push("/recipes/new");
            }}
          />
          <Option
            icon={PhotoCreationIcon}
            title="Depuis une photo"
            description="L'IA remplit le formulaire pour toi"
            badge="IA"
            onClick={() => {
              onClose();
              router.push("/recipes/new?mode=photo");
            }}
          />
          <Option
            icon={UrlCreationIcon}
            title="Depuis un lien"
            description="Bientôt disponible"
            badge="IA"
            disabled
          />
        </div>
      </div>
    </div>
  );
}
