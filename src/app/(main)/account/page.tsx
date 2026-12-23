"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase/client";
import { useSession } from "@/lib/supabase/useSession";
import { useProfile } from "@/lib/supabase/useProfile";
import Cropper, { type Area } from "react-easy-crop";
import { PhotoCreationIcon } from "@/components/icons";
import { ModalBackdrop } from "@/components/ModalBackdrop";
import { Toast } from "@/components/Toast";
import { getCroppedImageBlob } from "@/lib/cropImage";

type PseudoStatus = "idle" | "checking" | "available" | "taken";

function escapeLike(value: string): string {
  return value.replace(/[%_\\]/g, (m) => `\\${m}`);
}

function EditPseudoDialog({
  currentPseudo,
  ownerId,
  onClose,
  onSaved,
}: {
  currentPseudo: string;
  ownerId: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [draft, setDraft] = useState(currentPseudo);
  const [status, setStatus] = useState<PseudoStatus>("idle");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const trimmed = draft.trim();
    if (!trimmed || trimmed.toLowerCase() === currentPseudo.toLowerCase()) {
      setStatus("idle");
      return;
    }
    setStatus("checking");
    const timeout = setTimeout(async () => {
      const { data } = await supabase
        .from("profiles")
        .select("id")
        .ilike("pseudo", escapeLike(trimmed))
        .neq("id", ownerId)
        .maybeSingle();
      setStatus(data ? "taken" : "available");
    }, 400);
    return () => clearTimeout(timeout);
  }, [draft, currentPseudo, ownerId]);

  async function handleSave() {
    const trimmed = draft.trim();
    if (!trimmed) {
      setError("Entre un pseudo.");
      return;
    }
    if (status === "checking") {
      setError("Vérification en cours, réessaie dans un instant.");
      return;
    }
    if (status === "taken") {
      setError("Ce pseudo est déjà pris.");
      return;
    }
    const { error: updateError } = await supabase.from("profiles").update({ pseudo: trimmed }).eq("id", ownerId);
    if (updateError) {
      if (updateError.code === "23505") {
        setError("Ce pseudo est déjà pris.");
        setStatus("taken");
      } else {
        setError("Impossible de mettre à jour le pseudo.");
      }
      return;
    }
    onSaved();
    onClose();
  }

  return (
    <ModalBackdrop onClose={onClose}>
      <p className="text-[16px] font-semibold text-ink">Modifier le pseudo</p>
      <p className="mt-1.5 text-[13px] text-ink">Visible par les autres utilisateurs, doit être unique.</p>

      <input
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        className="mt-3 w-full rounded-lg border border-border px-3 py-2 text-sm text-ink outline-none"
        autoFocus
      />
      {status === "checking" && <p className="mt-1 text-xs text-ink-muted">Vérification...</p>}
      {status === "taken" && <p className="mt-1 text-xs text-red-600">Ce pseudo est déjà pris.</p>}
      {status === "available" && <p className="mt-1 text-xs text-accent">Pseudo disponible</p>}
      {error && <p className="mt-1 text-xs text-red-600">⚠️ {error}</p>}

      <div className="mt-4 flex justify-end gap-2">
        <button
          type="button"
          onClick={onClose}
          className="rounded-xl border border-border px-4 py-2 text-[13px] font-medium text-ink hover:bg-background"
        >
          Annuler
        </button>
        <button
          type="button"
          onClick={handleSave}
          className="rounded-xl bg-accent px-4 py-2 text-[13px] font-semibold text-white"
        >
          Enregistrer
        </button>
      </div>
    </ModalBackdrop>
  );
}

function EditEmailDialog({
  currentEmail,
  onClose,
  onSent,
}: {
  currentEmail: string;
  onClose: () => void;
  onSent: () => void;
}) {
  const [draft, setDraft] = useState(currentEmail);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (currentEmail) setDraft(currentEmail);
  }, [currentEmail]);

  async function handleSend() {
    const trimmed = draft.trim();
    if (!trimmed) {
      setError("Entre une adresse email.");
      return;
    }
    const { error: updateError } = await supabase.auth.updateUser({ email: trimmed });
    if (updateError) {
      setError("Impossible de changer l'email.");
      return;
    }
    setError(null);
    setSent(true);
    onSent();
  }

  return (
    <ModalBackdrop onClose={onClose}>
      <p className="text-[16px] font-semibold text-ink">Modifier l&apos;email</p>
      {sent ? (
        <p className="mt-1.5 text-[13px] text-ink">
          Lien de confirmation envoyé à {draft}. Clique-le pour finaliser le changement.
        </p>
      ) : (
        <>
          <p className="mt-1.5 text-[13px] text-ink">Un lien de confirmation te sera envoyé à la nouvelle adresse.</p>
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="john.doe@gmail.com"
            className="mt-3 w-full rounded-lg border border-border px-3 py-2 text-sm text-ink outline-none"
            autoFocus
          />
          {error && <p className="mt-1 text-xs text-red-600">⚠️ {error}</p>}
        </>
      )}

      <div className="mt-4 flex justify-end gap-2">
        <button
          type="button"
          onClick={onClose}
          className="rounded-xl border border-border px-4 py-2 text-[13px] font-medium text-ink hover:bg-background"
        >
          {sent ? "Fermer" : "Annuler"}
        </button>
        {!sent && (
          <button
            type="button"
            onClick={handleSend}
            className="rounded-xl bg-accent px-4 py-2 text-[13px] font-semibold text-white"
          >
            Envoyer
          </button>
        )}
      </div>
    </ModalBackdrop>
  );
}

function AvatarCropDialog({
  file,
  onClose,
  onConfirm,
}: {
  file: File;
  onClose: () => void;
  onConfirm: (blob: Blob) => void;
}) {
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState<Area | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);

  useEffect(() => {
    const reader = new FileReader();
    reader.onload = () => setImageUrl(reader.result as string);
    reader.readAsDataURL(file);
  }, [file]);

  async function handleConfirm() {
    if (!croppedAreaPixels || !imageUrl) return;
    setIsProcessing(true);
    try {
      const blob = await getCroppedImageBlob(imageUrl, croppedAreaPixels);
      onConfirm(blob);
      onClose();
    } finally {
      setIsProcessing(false);
    }
  }

  return (
    <ModalBackdrop onClose={onClose} maxWidth="max-w-md">
      <p className="text-[16px] font-semibold text-ink">Recadrer la photo</p>
      <div className="relative mt-3 h-72 w-full overflow-hidden rounded-xl bg-background">
        {imageUrl && (
          <Cropper
            image={imageUrl}
            crop={crop}
            zoom={zoom}
            aspect={1}
            cropShape="round"
            showGrid={false}
            onCropChange={setCrop}
            onZoomChange={setZoom}
            onCropComplete={(_, pixels) => setCroppedAreaPixels(pixels)}
          />
        )}
      </div>
      <input
        type="range"
        min={1}
        max={3}
        step={0.01}
        value={zoom}
        onChange={(e) => setZoom(Number(e.target.value))}
        className="mt-3 w-full accent-accent"
      />

      <div className="mt-4 flex justify-end gap-2">
        <button
          type="button"
          onClick={onClose}
          className="rounded-xl border border-border px-4 py-2 text-[13px] font-medium text-ink hover:bg-background"
        >
          Annuler
        </button>
        <button
          type="button"
          onClick={handleConfirm}
          disabled={isProcessing}
          className="rounded-xl bg-accent px-4 py-2 text-[13px] font-semibold text-white disabled:bg-border/50 disabled:text-ink-muted"
        >
          {isProcessing ? "..." : "Valider"}
        </button>
      </div>
    </ModalBackdrop>
  );
}

function AccountSection() {
  const router = useRouter();
  const { session } = useSession();
  const { profile, refresh } = useProfile(session);
  const [showPseudoDialog, setShowPseudoDialog] = useState(false);
  const [showEmailDialog, setShowEmailDialog] = useState(false);
  const [pendingAvatarFile, setPendingAvatarFile] = useState<File | null>(null);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  async function handleAvatarCropped(blob: Blob) {
    if (!profile) return;
    setIsUploadingAvatar(true);
    setError(null);
    try {
      const path = `${profile.id}/${crypto.randomUUID()}.jpg`;
      const { error: uploadError } = await supabase.storage
        .from("avatars")
        .upload(path, blob, { contentType: "image/jpeg" });
      if (uploadError) throw uploadError;
      const { data } = supabase.storage.from("avatars").getPublicUrl(path);
      const { error: updateError } = await supabase
        .from("profiles")
        .update({ avatar_url: data.publicUrl })
        .eq("id", profile.id);
      if (updateError) throw updateError;
      refresh();
      setToastMessage("Photo mise à jour");
    } catch {
      setError("Impossible de mettre à jour la photo de profil.");
    } finally {
      setIsUploadingAvatar(false);
    }
  }

  async function handleRemoveAvatar() {
    if (!profile?.avatar_url) return;
    setIsUploadingAvatar(true);
    setError(null);
    try {
      const path = profile.avatar_url.split("/avatars/")[1];
      const { error: updateError } = await supabase.from("profiles").update({ avatar_url: null }).eq("id", profile.id);
      if (updateError) throw updateError;
      if (path) await supabase.storage.from("avatars").remove([path]);
      refresh();
      setToastMessage("Photo supprimée");
    } catch {
      setError("Impossible de supprimer la photo de profil.");
    } finally {
      setIsUploadingAvatar(false);
    }
  }

  async function handleSignOut() {
    await supabase.auth.signOut();
    router.replace("/login");
  }

  const initial = (profile?.pseudo ?? session?.user.email ?? "?").charAt(0).toUpperCase();

  return (
    <div className="rounded-2xl border border-border bg-surface p-5">
      <div className="mb-5 flex items-center gap-4">
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={isUploadingAvatar}
          aria-label="Changer la photo de profil"
          className="group relative h-16 w-16 shrink-0 overflow-hidden rounded-full"
        >
          {profile?.avatar_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={profile.avatar_url} alt="" className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-accent text-xl font-semibold text-white">
              {initial}
            </div>
          )}
          <div className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 transition-opacity group-hover:opacity-100">
            <PhotoCreationIcon className="h-5 w-5 text-white" />
          </div>
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) setPendingAvatarFile(file);
            e.target.value = "";
          }}
        />
        {pendingAvatarFile && (
          <AvatarCropDialog
            file={pendingAvatarFile}
            onClose={() => setPendingAvatarFile(null)}
            onConfirm={handleAvatarCropped}
          />
        )}
        <button
          type="button"
          onClick={profile?.avatar_url ? handleRemoveAvatar : () => fileInputRef.current?.click()}
          disabled={isUploadingAvatar}
          className={`text-xs text-ink-muted hover:underline ${profile?.avatar_url ? "font-medium" : "font-semibold"}`}
        >
          {profile?.avatar_url ? "Supprimer la photo" : "Ajouter une photo"}
        </button>
      </div>

      <div className="mb-4">
        <p className="mb-1 text-sm font-semibold text-ink">Pseudo</p>
        <div className="flex items-center justify-between">
          <p className="text-sm text-ink">{profile?.pseudo}</p>
          <button onClick={() => setShowPseudoDialog(true)} className="text-sm font-semibold text-accent">
            Modifier
          </button>
        </div>
      </div>

      {showPseudoDialog && profile && (
        <EditPseudoDialog
          currentPseudo={profile.pseudo}
          ownerId={profile.id}
          onClose={() => setShowPseudoDialog(false)}
          onSaved={() => {
            refresh();
            setToastMessage("Pseudo mis à jour");
          }}
        />
      )}

      <div className="mb-4">
        <p className="mb-1 text-sm font-semibold text-ink">Email</p>
        <div className="flex items-center justify-between">
          <p className="text-sm text-ink">{session?.user.email}</p>
          <button onClick={() => setShowEmailDialog(true)} className="text-sm font-semibold text-accent">
            Modifier
          </button>
        </div>
      </div>

      {showEmailDialog && (
        <EditEmailDialog
          currentEmail={session?.user.email ?? ""}
          onClose={() => setShowEmailDialog(false)}
          onSent={() => setToastMessage("Lien de confirmation envoyé")}
        />
      )}

      {error && <p className="mb-3 text-sm text-red-600">⚠️ {error}</p>}

      <button onClick={handleSignOut} className="text-sm text-red-600">
        Se déconnecter
      </button>

      <Toast message={toastMessage} onHide={() => setToastMessage(null)} />
    </div>
  );
}

export default function AccountPage() {
  return (
    <main className="mx-auto max-w-4xl px-8 py-10">
      <h1 className="mb-6 text-2xl font-bold">Compte</h1>
      <AccountSection />
    </main>
  );
}
