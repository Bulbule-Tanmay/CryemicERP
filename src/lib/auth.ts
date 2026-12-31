import { getSupabaseClient } from "@/lib/supabase/client";
import type { ProfileInfo, SchoolInfo } from "@/lib/roles";

export interface AuthContextData {
  profile: ProfileInfo;
  school: SchoolInfo | null;
  logoUrl: string | null;
}

/**
 * Loads the authenticated user's profile and auto-resolved school configuration.
 * Returns null if not signed in, inactive, or belonging to a suspended school.
 */
export async function loadAuthContext(): Promise<AuthContextData | null> {
  const supabase = getSupabaseClient();
  const { data: sessionData } = await supabase.auth.getSession();
  const user = sessionData.session?.user;
  if (!user) {
    return null;
  }

  const { data: profile, error: profErr } = await supabase
    .from("profiles")
    .select(
      "id, user_id, school_id, student_id, role, username, full_name, active, must_change_password"
    )
    .eq("user_id", user.id)
    .eq("active", true)
    .maybeSingle<ProfileInfo>();

  if (profErr || !profile) {
    return null;
  }

  if (profile.role === "super_admin") {
    return { profile, school: null, logoUrl: null };
  }

  if (!profile.school_id) {
    return null;
  }

  const { data: school, error: schoolErr } = await supabase
    .from("schools")
    .select("id, name, code, address, phone, email, logo_path, status, clerk_enabled")
    .eq("id", profile.school_id)
    .eq("status", "active")
    .maybeSingle<SchoolInfo>();

  if (schoolErr || !school) {
    return null;
  }

  if (profile.role === "clerk" && !school.clerk_enabled) {
    return null;
  }

  let logoUrl: string | null = null;
  if (school.logo_path) {
    const { data: signed } = await supabase.storage
      .from("school-files")
      .createSignedUrl(school.logo_path, 3600);
    logoUrl = signed?.signedUrl ?? null;
  }

  return { profile, school, logoUrl };
}

/**
 * Maps a username + school code to the deterministic internal auth email.
 * Direct email addresses are returned as-is.
 */
export function toLoginEmail(identifier: string, schoolCode?: string): string {
  const trimmed = identifier.trim().toLowerCase();
  if (trimmed.includes("@")) {
    return trimmed;
  }
  const code = (schoolCode ?? "").trim().toLowerCase();
  if (!code) {
    return trimmed;
  }
  return `${trimmed}+${code}@users.cryemicerp.in`;
}
