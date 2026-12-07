"use client";

import { computeFocusedLayout, useElementSize, useImageNaturalSize } from "@/lib/focusedPhoto";

export function FocusedImage({
  src,
  focusX,
  focusY,
  zoomScale,
  className,
}: {
  src: string;
  focusX: number;
  focusY: number;
  zoomScale: number;
  className?: string;
}) {
  const { ref, size: containerSize } = useElementSize<HTMLDivElement>();
  const imageSize = useImageNaturalSize(src);

  const layout = computeFocusedLayout(containerSize, imageSize, focusX, focusY, zoomScale);

  return (
    <div
      ref={ref}
      className={`relative overflow-hidden bg-neutral-100 ${className ?? ""}`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt=""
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
  );
}
