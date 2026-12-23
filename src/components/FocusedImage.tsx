"use client";

import type { CSSProperties } from "react";
import { computeFocusedLayout, useElementSize, useImageNaturalSize } from "@/lib/focusedPhoto";

export function FocusedImage({
  src,
  focusX,
  focusY,
  zoomScale,
  className,
  style,
}: {
  src: string;
  focusX: number;
  focusY: number;
  zoomScale: number;
  className?: string;
  style?: CSSProperties;
}) {
  const { ref, size: containerSize } = useElementSize<HTMLDivElement>();
  const imageSize = useImageNaturalSize(src);

  const layout = computeFocusedLayout(containerSize, imageSize, focusX, focusY, zoomScale);

  return (
    <div
      ref={ref}
      style={{ position: "relative", overflow: "hidden", backgroundColor: "#f5f5f5", ...style }}
      className={className}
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
