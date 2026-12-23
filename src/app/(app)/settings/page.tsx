import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getSessionProfile } from "@/lib/auth/session";
import { SettingsManager } from "@/components/settings/settings-manager";
import type { Profile, UpiSettings } from "@/types/database";

export default async function SettingsPage() {
  const session = await getSessionProfile();
  const isOwner = session?.profile.role === "owner";
  const supabase = await createServerSupabaseClient();

  const [upiRes, profRes] = await Promise.all([
    supabase.from("upi_settings").select("*").eq("singleton", true).maybeSingle(),
    isOwner
      ? supabase.from("profiles").select("*").order("created_at", { ascending: false })
      : Promise.resolve({ data: [] }),
  ]);

  return (
    <SettingsManager
      upi={(upiRes.data as UpiSettings | null) ?? null}
      profiles={(profRes.data ?? []) as Profile[]}
      isOwner={isOwner}
    />
  );
}
