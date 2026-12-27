"use client";

import { useRef } from "react";
import type { PhotoDraft } from "@/lib/supabase/photos";
import { emptyPhotoDraft } from "@/lib/supabase/photos";
import {
  computeFocusedLayout,
  computeScale,
  minZoomToContain,
  useElementSize,
  useImageNaturalSize,
} from "@/lib/focusedPhoto";
import { PhotoCreationIcon } from "@/components/icons";
import { ensureDisplayableImageFile } from "@/lib/heic";

export function PhotoPicker({
  draft,
  onChange,
}: {
  draft: PhotoDraft;
  onChange: (draft: PhotoDraft) => void;
}) {
  const { ref, size: containerSize } = useElementSize<HTMLDivElement>();
  const imageSize = useImageNaturalSize(draft.previewUrl);

  const layout = computeFocusedLayout(
    containerSize,
    imageSize,
    draft.focusX,
    draft.focusY,
    draft.zoomScale
  );
  const minZoom = minZoomToContain(containerSize, imageSize);

  const dragStart = useRef<{
    x: number;
    y: number;
    focusX: number;
    focusY: number;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const displayable = await ensureDisplayableImageFile(file);
    onChange({
      file: displayable,
      previewUrl: URL.createObjectURL(displayable),
      removed: false,
      focusX: 0.5,
      focusY: 0.5,
      zoomScale: 1,
    });
  }

  function handlePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStart.current = {
      x: e.clientX,
      y: e.clientY,
      focusX: draft.focusX,
      focusY: draft.focusY,
    };
  }

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (e.buttons !== 1 || !dragStart.current) return;
    const scale = computeScale(containerSize, imageSize, draft.zoomScale);
    if (!scale) return;

    const deltaX = e.clientX - dragStart.current.x;
    const deltaY = e.clientY - dragStart.current.y;
    const focusX = Math.min(
      1,
      Math.max(0, dragStart.current.focusX - deltaX / (imageSize.width * scale))
    );
    const focusY = Math.min(
      1,
      Math.max(0, dragStart.current.focusY - deltaY / (imageSize.height * scale))
    );
    onChange({ ...draft, focusX, focusY });
  }

  function handlePointerUp() {
    dragStart.current = null;
  }

  function handleRemove() {
    if (fileInputRef.current) fileInputRef.current.value = "";
    onChange({ ...emptyPhotoDraft(), removed: true });
  }

  return (
    <div className="flex flex-col gap-2">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleFileChange}
        className="hidden"
        id="recipe-photo-input"
      />

      {!draft.previewUrl && (
        <label
          htmlFor="recipe-photo-input"
          className="flex h-[220px] w-full cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl border border-dashed border-border bg-surface text-ink-muted transition-colors duration-300 ease-out hover:border-accent/40 hover:bg-accent/5 hover:text-accent"
        >
          <PhotoCreationIcon className="h-5 w-5" />
          <span className="text-[13px]">Ajouter une photo</span>
        </label>
      )}

      {draft.previewUrl && (
        <>
          <div
            ref={ref}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            className="relative aspect-[4/3] w-80 touch-none cursor-grab overflow-hidden rounded-2xl border border-border bg-background active:cursor-grabbing"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={draft.previewUrl}
              alt=""
              draggable={false}
              style={
                layout
                  ? {
                      position: "absolute",
                      width: layout.width,
                      height: layout.height,
                      left: layout.left,
                      top: layout.top,
                      maxWidth: "none",
                      maxHeight: "none",
                    }
                  : { opacity: 0 }
              }
            />
          </div>
          <p className="w-80 text-xs text-ink-muted">
            Maintiens et glisse sur la photo pour la recadrer.
          </p>

          <label className="flex w-80 items-center gap-2 text-xs text-ink-muted">
            Zoom
            <input
              type="range"
              min={minZoom}
              max={2.5}
              step={0.01}
              value={draft.zoomScale}
              onChange={(e) => onChange({ ...draft, zoomScale: Number(e.target.value) })}
              className="flex-1"
            />
          </label>

          <div className="flex items-center gap-2">
            <label
              htmlFor="recipe-photo-input"
              className="cursor-pointer rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:bg-background"
            >
              Changer la photo
            </label>
            <button
              type="button"
              onClick={handleRemove}
              className="rounded-lg border border-transparent px-3 py-1.5 text-xs font-medium text-danger transition-colors hover:bg-danger/10"
            >
              Supprimer
            </button>
          </div>
        </>
      )}
    </div>
  );
}
