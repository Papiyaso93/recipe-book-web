"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import { useSession } from "@/lib/supabase/useSession";
import { useProfile } from "@/lib/supabase/useProfile";
import {
  FriendsIcon,
  IngredientsIcon,
  MaterialsIcon,
  PanelCloseIcon,
  PanelOpenIcon,
  RecipesIcon,
  SettingsIcon,
  ShoppingListIcon,
  TagsIcon,
} from "@/components/icons";
import { MobileTabBar } from "@/components/MobileTabBar";

const PRIMARY_NAV_ITEMS = [
  { href: "/", label: "Recettes", Icon: RecipesIcon },
  { href: "/shopping-list", label: "Liste de courses", Icon: ShoppingListIcon },
  { href: "/friends", label: "Amis", Icon: FriendsIcon },
];

const LIBRARY_NAV_ITEMS = [
  { href: "/ingredients", label: "Ingrédients", Icon: IngredientsIcon },
  { href: "/tags", label: "Tags", Icon: TagsIcon },
  { href: "/materials", label: "Matériels", Icon: MaterialsIcon },
];

const COLLAPSE_STORAGE_KEY = "sidebarCollapsed";

function NavLabel({ collapsed, children }: { collapsed: boolean; children: React.ReactNode }) {
  return (
    <span className={`whitespace-nowrap transition-opacity duration-150 ${collapsed ? "opacity-0" : "opacity-100"}`}>
      {children}
    </span>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  const [mounted, setMounted] = useState(false);
  const { session } = useSession();
  const { profile } = useProfile();
  const displayName = profile?.pseudo ?? session?.user.email ?? "";
  const initial = displayName.charAt(0).toUpperCase();
  const [pendingFriendRequests, setPendingFriendRequests] = useState(0);

  useEffect(() => {
    setCollapsed(localStorage.getItem(COLLAPSE_STORAGE_KEY) === "1");
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!session) return;

    function refreshPendingFriendRequests() {
      supabase
        .from("friendships")
        .select("*", { count: "exact", head: true })
        .eq("addressee_id", session!.user.id)
        .eq("status", "pending")
        .then(({ count }) => setPendingFriendRequests(count ?? 0));
    }

    refreshPendingFriendRequests();
    window.addEventListener("friendships:changed", refreshPendingFriendRequests);
    return () => window.removeEventListener("friendships:changed", refreshPendingFriendRequests);
  }, [session, pathname]);

  function toggle() {
    setCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem(COLLAPSE_STORAGE_KEY, next ? "1" : "0");
      return next;
    });
  }

  function isActive(href: string) {
    return href === "/"
      ? pathname === "/" || pathname.startsWith("/recipes")
      : pathname.startsWith(href);
  }

  function linkClasses(href: string) {
    return `flex items-center gap-2.5 overflow-hidden rounded-xl px-2.5 py-2 text-[13px] transition-colors ${
      isActive(href) ? "bg-accent/10 font-bold text-accent" : "font-medium text-ink hover:bg-background"
    }`;
  }

  return (
    <div className="flex h-dvh overflow-hidden">
      <aside
        style={{ willChange: "width" }}
        className={`hidden h-full flex-shrink-0 flex-col overflow-hidden border-r border-border bg-surface px-3 py-4 transition-[width] duration-200 ease-[cubic-bezier(0.4,0,0.2,1)] md:flex ${
          collapsed ? "w-[68px]" : "w-[220px]"
        } ${mounted ? "" : "invisible"}`}
      >
        <div className="mb-5 flex items-center justify-between gap-2 overflow-hidden px-1">
          <button
            onClick={collapsed ? toggle : () => router.push("/")}
            aria-label={collapsed ? "Ouvrir le menu" : "Aller aux recettes"}
            className="group flex min-w-0 flex-shrink-0 items-center gap-2"
          >
            <span className="relative h-8 w-8 flex-shrink-0">
              <Image
                src="/logo.svg"
                alt=""
                width={32}
                height={32}
                className={`absolute inset-0 h-8 w-8 rounded-[8px] transition-opacity duration-150 ${
                  collapsed ? "group-hover:opacity-0" : ""
                }`}
              />
              {collapsed && (
                <span className="absolute inset-0 flex items-center justify-center rounded-[8px] bg-accent-tint text-[#F3F5EC] opacity-0 transition-opacity duration-150 group-hover:opacity-100">
                  <PanelOpenIcon className="h-5 w-5" />
                </span>
              )}
            </span>
            <NavLabel collapsed={collapsed}>
              <span className="text-[15px] font-bold text-accent-tint">Gohan</span>
            </NavLabel>
          </button>
          <button
            onClick={toggle}
            aria-label="Fermer le menu"
            tabIndex={collapsed ? -1 : 0}
            className={`flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-md text-ink-muted transition-opacity duration-150 hover:bg-background ${
              collapsed ? "pointer-events-none opacity-0" : "opacity-100"
            }`}
          >
            <PanelCloseIcon className="h-4 w-4" />
          </button>
        </div>

        <nav className="flex flex-1 flex-col gap-1">
          {PRIMARY_NAV_ITEMS.map(({ href, label, Icon }) => {
            const badge = href === "/friends" ? pendingFriendRequests : 0;
            return (
              <Link key={href} href={href} title={collapsed ? label : undefined} className={linkClasses(href)}>
                <span className="relative flex-shrink-0">
                  <Icon className="h-5 w-5" />
                  {badge > 0 && collapsed && (
                    <span className="absolute -right-1 -top-1 h-2 w-2 rounded-full bg-secondary" />
                  )}
                </span>
                <NavLabel collapsed={collapsed}>{label}</NavLabel>
                {badge > 0 && !collapsed && (
                  <span className="ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-secondary px-1 text-[11px] font-semibold text-white">
                    {badge}
                  </span>
                )}
              </Link>
            );
          })}

          <p
            className={`mb-1 mt-6 overflow-hidden px-2.5 text-label transition-opacity duration-150 ${collapsed ? "opacity-0" : "opacity-100"}`}
          >
            Bibliothèque
          </p>

          {LIBRARY_NAV_ITEMS.map(({ href, label, Icon }) => (
            <Link key={href} href={href} title={collapsed ? label : undefined} className={linkClasses(href)}>
              <Icon className="h-5 w-5 flex-shrink-0" />
              <NavLabel collapsed={collapsed}>{label}</NavLabel>
            </Link>
          ))}
        </nav>

        <div className="flex flex-col gap-1 border-t border-border pt-3">
          <Link href="/settings" title={collapsed ? "Réglages" : undefined} className={linkClasses("/settings")}>
            <SettingsIcon className="h-5 w-5 flex-shrink-0" />
            <NavLabel collapsed={collapsed}>Réglages</NavLabel>
          </Link>
          <Link href="/account" title={collapsed ? displayName : undefined} className={linkClasses("/account")}>
            <span className="h-[22px] w-[22px] flex-shrink-0 overflow-hidden rounded-full">
              {profile?.avatar_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={profile.avatar_url} alt="" className="h-full w-full object-cover" />
              ) : (
                <span className="flex h-full w-full items-center justify-center bg-accent text-[11px] font-semibold text-white">
                  {initial}
                </span>
              )}
            </span>
            <NavLabel collapsed={collapsed}>{displayName}</NavLabel>
          </Link>
        </div>
      </aside>

      <div className="h-full min-w-0 flex-1 overflow-y-auto pb-24 md:pb-0">{children}</div>

      <MobileTabBar pendingFriendRequests={pendingFriendRequests} />
    </div>
  );
}
