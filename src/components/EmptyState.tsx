import Image from "next/image";
import type { LucideIcon } from "lucide-react";
import { Button } from "@/components/Button";

export function EmptyState({
  icon: Icon,
  illustration,
  title,
  description,
  action,
}: {
  icon?: LucideIcon;
  illustration?: string;
  title: string;
  description: string;
  action?: { label: string; onClick: () => void };
}) {
  return (
    <div className="flex flex-col items-center gap-3 py-16 text-center">
      {illustration ? (
        <Image src={illustration} alt="" width={160} height={120} className="h-auto w-40" />
      ) : (
        Icon && (
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-accent/10">
            <Icon className="h-7 w-7 text-accent" />
          </div>
        )
      )}
      <div className="flex flex-col gap-1">
        <p className="text-h2">{title}</p>
        <p className="text-body">{description}</p>
      </div>
      {action && (
        <Button variant="primary" className="mt-1" onClick={action.onClick}>
          {action.label}
        </Button>
      )}
    </div>
  );
}
