"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import { useSession } from "@/lib/supabase/useSession";
import { useProfile } from "@/lib/supabase/useProfile";
import { FriendsIcon, ProfileTabIcon } from "@/components/icons";
import { NavListRow } from "@/components/NavListRow";

export default function ProfilePage() {
  const { session } = useSession();
  const { profile } = useProfile();
  const [pendingFriendRequests, setPendingFriendRequests] = useState(0);
  const displayName = profile?.pseudo ?? session?.user.email ?? "";
  const initial = displayName.charAt(0).toUpperCase();

  useEffect(() => {
    if (!session) return;
    supabase
      .from("friendships")
      .select("*", { count: "exact", head: true })
      .eq("addressee_id", session.user.id)
      .eq("status", "pending")
      .then(({ count }) => setPendingFriendRequests(count ?? 0));
  }, [session]);

  return (
    <main className="mx-auto max-w-4xl px-4 py-10 md:px-8">
      <h1 className="mb-6 text-display">Profil</h1>

      <div className="mb-5 flex items-center gap-3 rounded-2xl border border-border bg-surface p-4">
        <span className="h-10 w-10 shrink-0 overflow-hidden rounded-full">
          {profile?.avatar_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={profile.avatar_url} alt="" className="h-full w-full object-cover" />
          ) : (
            <span className="flex h-full w-full items-center justify-center bg-accent text-sm font-semibold text-white">
              {initial}
            </span>
          )}
        </span>
        <span className="text-sm font-semibold text-ink">{displayName}</span>
      </div>

      <div className="flex flex-col gap-1 rounded-2xl border border-border bg-surface p-2">
        <NavListRow href="/friends" label="Amis" Icon={FriendsIcon} badge={pendingFriendRequests} />
        <NavListRow href="/account" label="Compte" Icon={ProfileTabIcon} />
      </div>
    </main>
  );
}
