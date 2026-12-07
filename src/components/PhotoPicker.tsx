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

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    onChange({
      file,
      previewUrl: URL.createObjectURL(file),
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
        className="text-sm"
      />

      {draft.previewUrl && (
        <>
          <div
            ref={ref}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            className="relative aspect-video w-full max-w-sm touch-none cursor-grab overflow-hidden rounded-lg border border-neutral-300 bg-neutral-100 active:cursor-grabbing"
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
          <p className="text-xs text-neutral-500">Maintiens et glisse sur la photo pour la recadrer.</p>

          <label className="flex items-center gap-2 text-sm">
            Zoom
            <input
              type="range"
              min={minZoom}
              max={2.5}
              step={0.01}
              value={draft.zoomScale}
              onChange={(e) => onChange({ ...draft, zoomScale: Number(e.target.value) })}
            />
          </label>

          <button
            type="button"
            onClick={handleRemove}
            className="self-start text-sm text-red-600 underline"
          >
            Retirer la photo
          </button>
        </>
      )}
    </div>
  );
}
