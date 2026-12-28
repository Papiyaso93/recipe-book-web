"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import { useSession } from "@/lib/supabase/useSession";
import type { Friendship, Profile } from "@/lib/supabase/types";
import { Button } from "@/components/Button";
import { EmptyState } from "@/components/EmptyState";
import { Toast } from "@/components/Toast";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { Dropdown } from "@/components/Dropdown";
import { BackIcon, MoreIcon, SearchIcon } from "@/components/icons";

function FriendRow({
  profile,
  pending,
  onRemove,
}: {
  profile: Profile;
  pending: boolean;
  onRemove: () => void;
}) {
  return (
    <Link
      href={`/friends/${profile.id}`}
      className="flex items-center justify-between rounded-2xl border border-border bg-surface px-3.5 py-2.5 hover:bg-background"
    >
      <div className="flex items-center gap-2.5">
        <Avatar profile={profile} />
        <span className="text-sm text-ink">{profile.pseudo}</span>
      </div>
      <Dropdown
        trigger={({ toggle }) => (
          <button
            onClick={(e) => {
              e.preventDefault();
              toggle();
            }}
            aria-label="Actions"
            disabled={pending}
            className="flex h-7 w-7 items-center justify-center rounded-lg border border-border bg-surface"
          >
            <MoreIcon className="h-4 w-4 text-ink" />
          </button>
        )}
        panelClassName="right-0 top-8 w-44 p-1"
      >
        {(close) => (
          <button
            onClick={(e) => {
              e.preventDefault();
              close();
              onRemove();
            }}
            className="flex w-full items-center rounded-md px-2 py-1.5 text-left text-sm text-danger hover:bg-background"
          >
            Retirer cet ami
          </button>
        )}
      </Dropdown>
    </Link>
  );
}

function escapeLike(value: string): string {
  return value.replace(/[%_\\]/g, (m) => `\\${m}`);
}

function Avatar({ profile }: { profile: Profile }) {
  const initial = profile.pseudo.charAt(0).toUpperCase();
  return (
    <span className="h-8 w-8 shrink-0 overflow-hidden rounded-full">
      {profile.avatar_url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={profile.avatar_url} alt="" className="h-full w-full object-cover" />
      ) : (
        <span className="flex h-full w-full items-center justify-center bg-secondary/15 text-[13px] font-semibold text-secondary-tint">
          {initial}
        </span>
      )}
    </span>
  );
}

function FriendsPage() {
  const { session } = useSession();
  const myId = session?.user.id;

  const [friendships, setFriendships] = useState<Friendship[]>([]);
  const [profilesById, setProfilesById] = useState<Map<string, Profile>>(new Map());
  const [loading, setLoading] = useState(true);

  const [query, setQuery] = useState("");
  const [searchResults, setSearchResults] = useState<Profile[]>([]);
  const [searching, setSearching] = useState(false);
  const [pendingActionId, setPendingActionId] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [confirmRemove, setConfirmRemove] = useState<Friendship | null>(null);

  async function loadFriendships() {
    if (!myId) return;
    const { data } = await supabase
      .from("friendships")
      .select("*")
      .or(`requester_id.eq.${myId},addressee_id.eq.${myId}`);
    const rows = data ?? [];
    setFriendships(rows);

    const otherIds = rows.map((f) => (f.requester_id === myId ? f.addressee_id : f.requester_id));
    if (otherIds.length > 0) {
      const { data: profiles } = await supabase.from("profiles").select("*").in("id", otherIds);
      setProfilesById((prev) => {
        const next = new Map(prev);
        (profiles ?? []).forEach((p) => next.set(p.id, p));
        return next;
      });
    }
    setLoading(false);
    window.dispatchEvent(new Event("friendships:changed"));
  }

  useEffect(() => {
    loadFriendships();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [myId]);

  useEffect(() => {
    if (!myId) return;
    const trimmed = query.trim();
    if (!trimmed) {
      setSearchResults([]);
      return;
    }
    setSearching(true);
    const timeout = setTimeout(async () => {
      const { data } = await supabase
        .from("profiles")
        .select("*")
        .ilike("pseudo", `${escapeLike(trimmed)}%`)
        .neq("id", myId)
        .limit(10);
      setSearchResults(data ?? []);
      setSearching(false);
      setProfilesById((prev) => {
        const next = new Map(prev);
        (data ?? []).forEach((p) => next.set(p.id, p));
        return next;
      });
    }, 350);
    return () => clearTimeout(timeout);
  }, [query, myId]);

  if (!myId) return null;

  const accepted = friendships.filter((f) => f.status === "accepted");
  const received = friendships.filter((f) => f.status === "pending" && f.addressee_id === myId);
  const sent = friendships.filter((f) => f.status === "pending" && f.requester_id === myId);

  function otherIdOf(f: Friendship) {
    return f.requester_id === myId ? f.addressee_id : f.requester_id;
  }

  function relationshipWith(id: string): "none" | "accepted" | "sent" | "received" {
    if (accepted.some((f) => otherIdOf(f) === id)) return "accepted";
    if (sent.some((f) => f.addressee_id === id)) return "sent";
    if (received.some((f) => f.requester_id === id)) return "received";
    return "none";
  }

  async function sendRequest(targetId: string) {
    if (!myId) return;
    setPendingActionId(targetId);
    const { error } = await supabase
      .from("friendships")
      .insert({ requester_id: myId, addressee_id: targetId });
    setPendingActionId(null);
    if (error) {
      setToastMessage("Échec de l'envoi de la demande");
      return;
    }
    await loadFriendships();
    setQuery("");
    setToastMessage("Demande envoyée");
  }

  async function acceptRequest(f: Friendship) {
    setPendingActionId(f.requester_id);
    const { error } = await supabase
      .from("friendships")
      .update({ status: "accepted", responded_at: new Date().toISOString() })
      .eq("requester_id", f.requester_id)
      .eq("addressee_id", f.addressee_id);
    setPendingActionId(null);
    if (error) {
      setToastMessage("Échec de l'acceptation");
      return;
    }
    await loadFriendships();
    setToastMessage("Demande acceptée");
  }

  async function removeFriendship(f: Friendship, toastOnRemove?: string) {
    setPendingActionId(otherIdOf(f));
    const { error } = await supabase
      .from("friendships")
      .delete()
      .eq("requester_id", f.requester_id)
      .eq("addressee_id", f.addressee_id);
    setPendingActionId(null);
    if (error) {
      setToastMessage("Échec de la suppression");
      return;
    }
    await loadFriendships();
    if (toastOnRemove) setToastMessage(toastOnRemove);
  }

  return (
    <main className="mx-auto max-w-4xl px-4 py-10 md:px-8">
      <Link
        href="/profile"
        className="mb-4 inline-flex items-center gap-1 text-[13px] font-semibold text-accent md:hidden"
      >
        <BackIcon className="h-4 w-4" />
        Retour
      </Link>
      <div className="mb-5">
        <h1 className="text-display">Amis</h1>
      </div>

      <div className="relative mb-6">
        <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Rechercher un pseudo"
          className="w-full rounded-xl border border-border bg-surface py-2.5 pl-9 pr-3.5 text-sm text-ink outline-none placeholder:text-ink-muted focus:border-accent"
        />
      </div>

      {query.trim() && (
        <div className="mb-6 flex flex-col gap-2">
          {searching ? (
            <p className="text-caption">Recherche...</p>
          ) : searchResults.length === 0 ? (
            <EmptyState
              illustration="/illustrations/no-results.svg"
              title="Aucun résultat"
              description="Aucun pseudo ne correspond à ta recherche."
            />
          ) : (
            searchResults.map((profile) => {
              const relationship = relationshipWith(profile.id);
              return (
                <div
                  key={profile.id}
                  className="flex items-center justify-between rounded-2xl border border-border bg-surface px-3.5 py-2.5"
                >
                  <div className="flex items-center gap-2.5">
                    <Avatar profile={profile} />
                    <span className="text-sm text-ink">{profile.pseudo}</span>
                  </div>
                  {relationship === "none" && (
                    <Button
                      variant="primary"
                      disabled={pendingActionId === profile.id}
                      onClick={() => sendRequest(profile.id)}
                    >
                      Envoyer une demande
                    </Button>
                  )}
                  {relationship === "sent" && <span className="text-xs text-ink-muted">Demande envoyée</span>}
                  {relationship === "received" && <span className="text-xs text-ink-muted">T&apos;a envoyé une demande</span>}
                  {relationship === "accepted" && <span className="text-xs text-ink-muted">Déjà ami</span>}
                </div>
              );
            })
          )}
        </div>
      )}

      {loading ? (
        <p className="text-caption">Chargement...</p>
      ) : query.trim() ? null : (
        <>
          {received.length > 0 && (
            <div className="mb-6">
              <p className="mb-2 text-label">Demandes reçues · {received.length}</p>
              <div className="flex flex-col gap-2">
                {received.map((f) => {
                  const profile = profilesById.get(f.requester_id);
                  if (!profile) return null;
                  return (
                    <div
                      key={`${f.requester_id}-${f.addressee_id}`}
                      className="flex items-center justify-between rounded-2xl border border-border bg-surface px-3.5 py-2.5"
                    >
                      <div className="flex items-center gap-2.5">
                        <Avatar profile={profile} />
                        <span className="text-sm text-ink">{profile.pseudo}</span>
                      </div>
                      <div className="flex gap-2">
                        <Button
                          variant="primary"
                          disabled={pendingActionId === f.requester_id}
                          onClick={() => acceptRequest(f)}
                        >
                          Accepter
                        </Button>
                        <Button
                          variant="secondary"
                          disabled={pendingActionId === f.requester_id}
                          onClick={() => removeFriendship(f, "Demande refusée")}
                        >
                          Refuser
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {sent.length > 0 && (
            <div className="mb-6">
              <p className="mb-2 text-label">Demandes envoyées · {sent.length}</p>
              <div className="flex flex-col gap-2">
                {sent.map((f) => {
                  const profile = profilesById.get(f.addressee_id);
                  if (!profile) return null;
                  return (
                    <div
                      key={`${f.requester_id}-${f.addressee_id}`}
                      className="flex items-center justify-between rounded-2xl border border-border bg-surface px-3.5 py-2.5"
                    >
                      <div className="flex items-center gap-2.5">
                        <Avatar profile={profile} />
                        <div>
                          <p className="text-sm text-ink">{profile.pseudo}</p>
                          <p className="text-xs text-ink-muted">En attente</p>
                        </div>
                      </div>
                      <Button
                        variant="secondary"
                        disabled={pendingActionId === f.addressee_id}
                        onClick={() => removeFriendship(f, "Demande annulée")}
                      >
                        Annuler
                      </Button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div>
            <p className="mb-2 text-label">Mes amis · {accepted.length}</p>
            {accepted.length === 0 ? (
              received.length === 0 && sent.length === 0 ? (
                <EmptyState
                  illustration="/illustrations/no-friends.svg"
                  title="Pas encore d'amis"
                  description="Ajoute un ami en cherchant son pseudo."
                />
              ) : (
                <p className="text-body">Aucun ami pour l&apos;instant.</p>
              )
            ) : (
              <div className="flex flex-col gap-2">
                {accepted.map((f) => {
                  const otherId = otherIdOf(f);
                  const profile = profilesById.get(otherId);
                  if (!profile) return null;
                  return (
                    <FriendRow
                      key={otherId}
                      profile={profile}
                      pending={pendingActionId === otherId}
                      onRemove={() => setConfirmRemove(f)}
                    />
                  );
                })}
              </div>
            )}
          </div>
        </>
      )}

      {confirmRemove && (
        <ConfirmDialog
          title="Retirer cet ami ?"
          description="Vous perdrez l'accès à vos recettes respectives."
          confirmLabel="Retirer"
          onCancel={() => setConfirmRemove(null)}
          onConfirm={() => {
            const f = confirmRemove;
            setConfirmRemove(null);
            removeFriendship(f, "Ami retiré");
          }}
        />
      )}

      <Toast message={toastMessage} onHide={() => setToastMessage(null)} />
    </main>
  );
}

export default function Page() {
  return <FriendsPage />;
}
