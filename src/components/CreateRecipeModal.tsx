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
      className={`flex items-center gap-3.5 rounded-xl border border-border px-4 py-3.5 text-left transition-colors ${
        disabled ? "cursor-default opacity-50" : "hover:bg-background"
      }`}
    >
      <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-[10px] bg-accent/10">
        <Icon className="h-[19px] w-[19px] text-accent" />
      </span>
      <span className="flex-1">
        <span className="flex items-center gap-1.5">
          <span className="text-[14px] font-semibold text-ink">{title}</span>
          {badge && (
            <span className="rounded-full bg-accent/10 px-2 py-0.5 text-[10px] font-semibold text-accent">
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/30 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-border bg-surface p-5 shadow-[0_8px_24px_rgba(44,44,42,0.12)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-start justify-between">
          <div>
            <p className="text-[16px] font-semibold text-ink">Nouvelle recette</p>
            <p className="mt-0.5 text-[13px] text-ink-muted">Comment veux-tu l'ajouter ?</p>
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
            onClick={() => router.push("/recipes/new")}
          />
          <Option
            icon={PhotoCreationIcon}
            title="Depuis une photo"
            description="Bientôt disponible"
            badge="IA"
            disabled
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
