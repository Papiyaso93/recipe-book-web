"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/lib/supabase/client";
import { useSession } from "@/lib/supabase/useSession";
import { useProfile } from "@/lib/supabase/useProfile";
import Cropper, { type Area } from "react-easy-crop";
import { BackIcon, PhotoCreationIcon, WarningIcon, RevealIcon, HideIcon } from "@/components/icons";
import { ModalBackdrop } from "@/components/ModalBackdrop";
import { Toast } from "@/components/Toast";
import { Button } from "@/components/Button";
import { ConfirmDialog } from "@/components/ConfirmDialog";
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
      <p className="text-h2">Modifier le pseudo</p>
      <p className="mt-1.5 text-[13px] text-ink">Visible par les autres utilisateurs, doit être unique.</p>

      <input
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        className="mt-3 w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm text-ink outline-none focus:border-accent"
        autoFocus
      />
      {status === "checking" && <p className="mt-1 text-xs text-ink-muted">Vérification...</p>}
      {status === "taken" && <p className="mt-1 text-xs text-danger">Ce pseudo est déjà pris.</p>}
      {status === "available" && <p className="mt-1 text-xs text-accent">Pseudo disponible</p>}
      {error && (
        <p className="mt-1 flex items-center gap-1.5 text-xs text-danger">
          <WarningIcon className="h-3 w-3 shrink-0" />
          {error}
        </p>
      )}

      <div className="mt-4 flex flex-col-reverse gap-2 md:flex-row md:justify-end">
        <Button variant="secondary" className="w-full md:w-auto" onClick={onClose}>
          Annuler
        </Button>
        <Button variant="primary" className="w-full md:w-auto" onClick={handleSave}>
          Enregistrer
        </Button>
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
      <p className="text-h2">Modifier l&apos;email</p>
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
            className="mt-3 w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm text-ink outline-none focus:border-accent"
            autoFocus
          />
          {error && (
            <p className="mt-1 flex items-center gap-1.5 text-xs text-danger">
              <WarningIcon className="h-3 w-3 shrink-0" />
              {error}
            </p>
          )}
        </>
      )}

      <div className="mt-4 flex flex-col-reverse gap-2 md:flex-row md:justify-end">
        <Button variant="secondary" className="w-full md:w-auto" onClick={onClose}>
          {sent ? "Fermer" : "Annuler"}
        </Button>
        {!sent && (
          <Button variant="primary" className="w-full md:w-auto" onClick={handleSend}>
            Envoyer
          </Button>
        )}
      </div>
    </ModalBackdrop>
  );
}

function EditPasswordDialog({
  hasPassword,
  onClose,
  onSaved,
}: {
  hasPassword: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [isPasswordRevealed, setIsPasswordRevealed] = useState(false);
  const [isConfirmRevealed, setIsConfirmRevealed] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSave() {
    if (password.length < 8) {
      setError("Au moins 8 caractères.");
      return;
    }
    if (password !== confirm) {
      setError("Les deux mots de passe ne correspondent pas.");
      return;
    }
    setIsSaving(true);
    const { error: updateError } = await supabase.auth.updateUser({
      password,
      data: { has_password: true },
    });
    setIsSaving(false);
    if (updateError) {
      setError("Impossible d'enregistrer le mot de passe.");
      return;
    }
    onSaved();
    onClose();
  }

  return (
    <ModalBackdrop onClose={onClose}>
      <p className="text-h2">{hasPassword ? "Modifier le mot de passe" : "Définir un mot de passe"}</p>

      <div className="mt-3 flex flex-col gap-2.5">
        <div className="flex items-center gap-2 rounded-xl border border-border bg-surface px-3.5 py-2.5 focus-within:border-accent">
          <input
            type={isPasswordRevealed ? "text" : "password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Nouveau mot de passe"
            className="flex-1 text-sm text-ink outline-none placeholder:text-ink-muted"
            autoFocus
          />
          <button
            type="button"
            onClick={() => setIsPasswordRevealed((v) => !v)}
            aria-label={isPasswordRevealed ? "Masquer le mot de passe" : "Afficher le mot de passe"}
            className="text-ink-muted"
          >
            {isPasswordRevealed ? <HideIcon className="h-4 w-4" /> : <RevealIcon className="h-4 w-4" />}
          </button>
        </div>
        <div className="flex items-center gap-2 rounded-xl border border-border bg-surface px-3.5 py-2.5 focus-within:border-accent">
          <input
            type={isConfirmRevealed ? "text" : "password"}
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            placeholder="Confirme le mot de passe"
            className="flex-1 text-sm text-ink outline-none placeholder:text-ink-muted"
          />
          <button
            type="button"
            onClick={() => setIsConfirmRevealed((v) => !v)}
            aria-label={isConfirmRevealed ? "Masquer le mot de passe" : "Afficher le mot de passe"}
            className="text-ink-muted"
          >
            {isConfirmRevealed ? <HideIcon className="h-4 w-4" /> : <RevealIcon className="h-4 w-4" />}
          </button>
        </div>
      </div>
      {error && (
        <p className="mt-1.5 flex items-center gap-1.5 text-xs text-danger">
          <WarningIcon className="h-3 w-3 shrink-0" />
          {error}
        </p>
      )}

      <div className="mt-4 flex flex-col-reverse gap-2 md:flex-row md:justify-end">
        <Button variant="secondary" className="w-full md:w-auto" onClick={onClose}>
          Annuler
        </Button>
        <Button variant="primary" className="w-full md:w-auto" onClick={handleSave} disabled={isSaving}>
          {isSaving ? "..." : "Enregistrer"}
        </Button>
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
      <p className="text-h2">Recadrer la photo</p>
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

      <div className="mt-4 flex flex-col-reverse gap-2 md:flex-row md:justify-end">
        <Button variant="secondary" className="w-full md:w-auto" onClick={onClose}>
          Annuler
        </Button>
        <Button variant="primary" className="w-full md:w-auto" onClick={handleConfirm} disabled={isProcessing}>
          {isProcessing ? "..." : "Valider"}
        </Button>
      </div>
    </ModalBackdrop>
  );
}

function AccountSection() {
  const router = useRouter();
  const { session } = useSession();
  const { profile, refresh } = useProfile();
  const [showPseudoDialog, setShowPseudoDialog] = useState(false);
  const [showEmailDialog, setShowEmailDialog] = useState(false);
  const [showPasswordDialog, setShowPasswordDialog] = useState(false);
  const [pendingAvatarFile, setPendingAvatarFile] = useState<File | null>(null);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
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
    setIsSigningOut(true);
    sessionStorage.setItem("signedOut", "1");
    await supabase.auth.signOut();
    setTimeout(() => router.replace("/login"), 200);
  }

  async function handleDeleteAccount() {
    if (isDeletingAccount) return;
    setIsDeletingAccount(true);
    const { error: deleteError } = await supabase.rpc("delete_own_account");
    if (deleteError) {
      setIsDeletingAccount(false);
      setShowDeleteConfirm(false);
      setError("Impossible de supprimer le compte.");
      return;
    }
    sessionStorage.setItem("accountDeleted", "1");
    setIsSigningOut(true);
    await supabase.auth.signOut();
    setTimeout(() => router.replace("/login"), 200);
  }

  const initial = (profile?.pseudo ?? session?.user.email ?? "?").charAt(0).toUpperCase();
  const hasPassword = Boolean(session?.user.user_metadata?.has_password);

  return (
    <div className={`flex flex-col gap-4 ${isSigningOut ? "animate-fade-out" : ""}`}>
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
          <Button variant="ghost" onClick={() => setShowPseudoDialog(true)}>
            Modifier
          </Button>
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
          <Button variant="ghost" onClick={() => setShowEmailDialog(true)}>
            Modifier
          </Button>
        </div>
      </div>

      {showEmailDialog && (
        <EditEmailDialog
          currentEmail={session?.user.email ?? ""}
          onClose={() => setShowEmailDialog(false)}
          onSent={() => setToastMessage("Lien de confirmation envoyé")}
        />
      )}

      <div className="mb-4">
        <p className="mb-1 text-sm font-semibold text-ink">Mot de passe</p>
        <div className="flex items-center justify-between">
          <p className="text-sm text-ink">{hasPassword ? "Actif" : "Non défini"}</p>
          <Button variant="ghost" onClick={() => setShowPasswordDialog(true)}>
            {hasPassword ? "Modifier" : "Définir"}
          </Button>
        </div>
      </div>

      {showPasswordDialog && (
        <EditPasswordDialog
          hasPassword={hasPassword}
          onClose={() => setShowPasswordDialog(false)}
          onSaved={() => setToastMessage("Mot de passe enregistré")}
        />
      )}

      {error && (
        <p className="mb-3 flex items-center gap-1.5 text-sm text-danger">
          <WarningIcon className="h-3.5 w-3.5 shrink-0" />
          {error}
        </p>
      )}

      <Toast message={toastMessage} onHide={() => setToastMessage(null)} />
    </div>

    <div className="flex flex-col gap-2">
      <Button variant="secondary" className="w-full" onClick={handleSignOut} disabled={isSigningOut}>
        {isSigningOut ? "Déconnexion..." : "Se déconnecter"}
      </Button>
      <Button
        variant="destructive"
        className="w-full"
        onClick={() => setShowDeleteConfirm(true)}
        disabled={isDeletingAccount || isSigningOut}
      >
        Supprimer mon compte
      </Button>
    </div>

    {showDeleteConfirm && (
      <ConfirmDialog
        title="Supprimer ton compte ?"
        description="Ton compte et toutes tes données (recettes, listes de courses, amitiés) seront supprimés définitivement."
        confirmLabel={isDeletingAccount ? "Suppression..." : "Supprimer"}
        onCancel={() => setShowDeleteConfirm(false)}
        onConfirm={handleDeleteAccount}
      />
    )}
    </div>
  );
}

export default function AccountPage() {
  return (
    <main className="mx-auto max-w-4xl px-4 py-10 md:px-8">
      <Link
        href="/profile"
        className="mb-4 inline-flex items-center gap-1 text-[13px] font-semibold text-accent md:hidden"
      >
        <BackIcon className="h-4 w-4" />
        Retour
      </Link>
      <h1 className="mb-6 text-display">Compte</h1>
      <AccountSection />
    </main>
  );
}
