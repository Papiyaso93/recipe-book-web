"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LibraryTabIcon,
  ProfileTabIcon,
  RecipesIcon,
  ShoppingListIcon,
} from "@/components/icons";

const TAB_ITEMS = [
  { href: "/", label: "Recettes", Icon: RecipesIcon, isActive: (p: string) => p === "/" || p.startsWith("/recipes") },
  {
    href: "/shopping-list",
    label: "Courses",
    Icon: ShoppingListIcon,
    isActive: (p: string) => p.startsWith("/shopping-list"),
  },
  {
    href: "/library",
    label: "Bibliothèque",
    Icon: LibraryTabIcon,
    isActive: (p: string) =>
      p.startsWith("/library") ||
      p.startsWith("/ingredients") ||
      p.startsWith("/tags") ||
      p.startsWith("/materials") ||
      p.startsWith("/settings"),
  },
  {
    href: "/profile",
    label: "Profil",
    Icon: ProfileTabIcon,
    isActive: (p: string) => p.startsWith("/profile") || p.startsWith("/friends") || p.startsWith("/account"),
  },
];

export function MobileTabBar({ pendingFriendRequests }: { pendingFriendRequests: number }) {
  const pathname = usePathname();

  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 flex border-t border-border bg-surface pb-[env(safe-area-inset-bottom)] md:hidden"
      aria-label="Navigation principale"
    >
      {TAB_ITEMS.map(({ href, label, Icon, isActive }) => {
        const active = isActive(pathname);
        const badge = href === "/profile" ? pendingFriendRequests : 0;
        return (
          <Link
            key={href}
            href={href}
            className={`relative flex flex-1 flex-col items-center gap-0.5 py-2 text-[10px] font-medium ${
              active ? "text-accent" : "text-ink-muted"
            }`}
          >
            <span className="relative">
              <Icon className="h-5 w-5" />
              {badge > 0 && (
                <span className="absolute -right-1.5 -top-1 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-secondary px-0.5 text-[9px] font-semibold text-white">
                  {badge}
                </span>
              )}
            </span>
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
