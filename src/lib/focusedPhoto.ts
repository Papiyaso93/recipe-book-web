import { useCallback, useEffect, useState } from "react";

export interface PixelSize {
  width: number;
  height: number;
}

/**
 * Le conteneur mesuré (ex: le cadre de recadrage photo) n'existe souvent pas encore au
 * premier rendu — il n'apparaît qu'une fois une photo choisie. Un `useRef` + `useEffect([])`
 * classique raterait cet attachement tardif car l'effet ne se redéclenche jamais. Une ref
 * "callback" prévient dès que le nœud DOM change (y compris de null vers l'élément réel),
 * ce qui permet de rattacher le ResizeObserver au bon moment.
 */
export function useElementSize<T extends HTMLElement>() {
  const [node, setNode] = useState<T | null>(null);
  const [size, setSize] = useState<PixelSize>({ width: 0, height: 0 });

  const ref = useCallback((el: T | null) => {
    setNode(el);
  }, []);

  useEffect(() => {
    if (!node) return;
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (entry) {
        setSize({ width: entry.contentRect.width, height: entry.contentRect.height });
      }
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [node]);

  return { ref, size };
}

/**
 * Précharge l'image via un objet Image() séparé plutôt que l'événement onLoad de
 * l'élément <img> affiché : ce dernier ne se déclenche pas de façon fiable quand
 * l'image est déjà en cache du navigateur.
 */
export function useImageNaturalSize(src: string | null): PixelSize {
  const [size, setSize] = useState<PixelSize>({ width: 0, height: 0 });

  useEffect(() => {
    if (!src) {
      setSize({ width: 0, height: 0 });
      return;
    }
    let cancelled = false;
    const img = new window.Image();
    img.onload = () => {
      if (!cancelled) {
        setSize({ width: img.naturalWidth, height: img.naturalHeight });
      }
    };
    img.src = src;
    return () => {
      cancelled = true;
    };
  }, [src]);

  return size;
}

export function computeScale(
  containerSize: PixelSize,
  imageSize: PixelSize,
  zoomScale: number
): number {
  const { width: containerW, height: containerH } = containerSize;
  const { width: imgW, height: imgH } = imageSize;
  if (!containerW || !containerH || !imgW || !imgH) return 0;
  return Math.max(containerW / imgW, containerH / imgH) * Math.max(zoomScale, 0.01);
}

export interface FocusedLayout {
  width: number;
  height: number;
  left: number;
  top: number;
}

/**
 * Reproduit l'algorithme de FocusedPhoto (app iOS) : l'image remplit le conteneur en
 * gardant le point de focus centré, sauf si zoomScale est assez bas pour que l'image
 * entière tienne sans découpe (letterboxing), ce qui n'existait pas côté iOS.
 */
export function computeFocusedLayout(
  containerSize: PixelSize,
  imageSize: PixelSize,
  focusX: number,
  focusY: number,
  zoomScale: number
): FocusedLayout | null {
  const { width: containerW, height: containerH } = containerSize;
  const { width: imgW, height: imgH } = imageSize;
  const scale = computeScale(containerSize, imageSize, zoomScale);
  if (!scale) return null;

  const scaledW = imgW * scale;
  const scaledH = imgH * scale;
  const overflowX = Math.max(scaledW - containerW, 0);
  const overflowY = Math.max(scaledH - containerH, 0);
  const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);
  const offsetX = clamp((0.5 - focusX) * scaledW, -overflowX / 2, overflowX / 2);
  const offsetY = clamp((0.5 - focusY) * scaledH, -overflowY / 2, overflowY / 2);

  return {
    width: scaledW,
    height: scaledH,
    left: (containerW - scaledW) / 2 + offsetX,
    top: (containerH - scaledH) / 2 + offsetY,
  };
}

export function minZoomToContain(containerSize: PixelSize, imageSize: PixelSize): number {
  const { width: containerW, height: containerH } = containerSize;
  const { width: imgW, height: imgH } = imageSize;
  if (!containerW || !containerH || !imgW || !imgH) return 1;
  const coverScale = Math.max(containerW / imgW, containerH / imgH);
  const containScale = Math.min(containerW / imgW, containerH / imgH);
  return containScale / coverScale;
}
