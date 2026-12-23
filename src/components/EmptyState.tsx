import type { LucideIcon } from "lucide-react";

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: { label: string; onClick: () => void };
}) {
  return (
    <div className="flex flex-col items-center gap-3 py-16 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-full bg-accent/10">
        <Icon className="h-7 w-7 text-accent" />
      </div>
      <div className="flex flex-col gap-1">
        <p className="text-[15px] font-bold text-ink">{title}</p>
        <p className="text-sm text-ink">{description}</p>
      </div>
      {action && (
        <button
          onClick={action.onClick}
          className="mt-1 rounded-[9px] bg-accent px-3.5 py-2 text-[13px] font-semibold text-white hover:bg-accent/90"
        >
          {action.label}
        </button>
      )}
    </div>
  );
}
