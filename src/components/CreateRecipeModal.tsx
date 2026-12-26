"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ChevronRightIcon,
  CloseIcon,
  ManualCreationIcon,
  PhotoCreationIcon,
  UrlCreationIcon,
} from "@/components/icons";
import { ModalBackdrop } from "@/components/ModalBackdrop";
import { getSetting, ANTHROPIC_API_KEY_SETTING } from "@/lib/supabase/settings";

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
        <Icon className={`h-5 w-5 ${disabled ? "text-ink-muted" : "text-accent"}`} />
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
      {!disabled && <ChevronRightIcon className="h-5 w-5 flex-shrink-0 text-ink-muted" />}
    </button>
  );
}

export function CreateRecipeModal({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const [hasApiKey, setHasApiKey] = useState<boolean | null>(null);

  useEffect(() => {
    getSetting(ANTHROPIC_API_KEY_SETTING).then((value) => setHasApiKey(!!value?.trim()));
  }, []);

  const aiDisabled = !hasApiKey;

  return (
    <ModalBackdrop onClose={onClose} maxWidth="max-w-md">
      <div className="mb-4 flex items-start justify-between">
        <div>
          <p className="text-h2">Nouvelle recette</p>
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
          description={
            aiDisabled
              ? "Ajoute ta clé API dans Réglages pour activer l'import IA"
              : "Page de livre, note ou capture d'écran"
          }
          badge="IA"
          disabled={aiDisabled}
          onClick={
            aiDisabled
              ? undefined
              : () => {
                  onClose();
                  router.push("/recipes/new?mode=photo");
                }
          }
        />
        <Option
          icon={UrlCreationIcon}
          title="Depuis un lien"
          description={
            aiDisabled
              ? "Ajoute ta clé API dans Réglages pour activer l'import IA"
              : "Blog de recette ou réseau social"
          }
          badge="IA"
          disabled={aiDisabled}
          onClick={
            aiDisabled
              ? undefined
              : () => {
                  onClose();
                  router.push("/recipes/new?mode=url");
                }
          }
        />
      </div>
    </ModalBackdrop>
  );
}
