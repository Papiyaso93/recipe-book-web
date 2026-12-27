import Link from "next/link";
import { ChevronRightIcon } from "@/components/icons";

export function NavListRow({
  href,
  label,
  Icon,
  badge,
}: {
  href: string;
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
  badge?: number;
}) {
  return (
    <Link
      href={href}
      className="flex items-center justify-between rounded-xl px-3.5 py-3 text-sm text-ink hover:bg-background"
    >
      <span className="flex items-center gap-3">
        <Icon className="h-4.5 w-4.5 text-ink-muted" />
        {label}
      </span>
      <span className="flex items-center gap-2">
        {!!badge && badge > 0 && (
          <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-secondary px-1 text-[11px] font-semibold text-white">
            {badge}
          </span>
        )}
        <ChevronRightIcon className="h-4 w-4 text-ink-muted" />
      </span>
    </Link>
  );
}
