import { supabase } from "@/lib/supabase/client";

export const ANTHROPIC_API_KEY_SETTING = "anthropic_api_key";

export async function getSetting(key: string): Promise<string | null> {
  const { data } = await supabase.from("app_settings").select("value").eq("key", key).maybeSingle();
  return data?.value ?? null;
}

export async function setSetting(key: string, value: string): Promise<void> {
  const { error } = await supabase
    .from("app_settings")
    .upsert({ key, value }, { onConflict: "owner_id,key" });
  if (error) throw error;
}

export async function deleteSetting(key: string): Promise<void> {
  const { error } = await supabase.from("app_settings").delete().eq("key", key);
  if (error) throw error;
}
