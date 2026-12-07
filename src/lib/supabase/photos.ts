import { supabase } from "@/lib/supabase/client";
import type { Recipe } from "@/lib/supabase/types";

export interface PhotoDraft {
  file: File | null;
  previewUrl: string | null;
  removed: boolean;
  focusX: number;
  focusY: number;
  zoomScale: number;
}

export function emptyPhotoDraft(): PhotoDraft {
  return { file: null, previewUrl: null, removed: false, focusX: 0.5, focusY: 0.5, zoomScale: 1 };
}

export function photoDraftFromRecipe(
  recipe: Pick<Recipe, "photo_url" | "photo_focus_x" | "photo_focus_y" | "photo_zoom_scale">
): PhotoDraft {
  return {
    file: null,
    previewUrl: recipe.photo_url,
    removed: false,
    focusX: recipe.photo_focus_x,
    focusY: recipe.photo_focus_y,
    zoomScale: recipe.photo_zoom_scale,
  };
}

export interface PhotoFields {
  photo_url: string | null;
  photo_focus_x: number;
  photo_focus_y: number;
  photo_zoom_scale: number;
}

export async function resolvePhotoFields(draft: PhotoDraft): Promise<PhotoFields> {
  if (draft.file) {
    const ext = draft.file.name.split(".").pop() || "jpg";
    const path = `${crypto.randomUUID()}.${ext}`;
    const { error } = await supabase.storage
      .from("recipe-photos")
      .upload(path, draft.file, { contentType: draft.file.type });
    if (error) throw error;
    const { data } = supabase.storage.from("recipe-photos").getPublicUrl(path);
    return {
      photo_url: data.publicUrl,
      photo_focus_x: draft.focusX,
      photo_focus_y: draft.focusY,
      photo_zoom_scale: draft.zoomScale,
    };
  }

  if (draft.removed) {
    return { photo_url: null, photo_focus_x: 0.5, photo_focus_y: 0.5, photo_zoom_scale: 1 };
  }

  return {
    photo_url: draft.previewUrl,
    photo_focus_x: draft.focusX,
    photo_focus_y: draft.focusY,
    photo_zoom_scale: draft.zoomScale,
  };
}
