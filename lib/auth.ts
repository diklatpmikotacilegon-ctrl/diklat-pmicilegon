import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Profile, UserRole } from "@/lib/supabase/types";

export type Session = {
  supabase: Awaited<ReturnType<typeof createClient>>;
  user: { id: string; email?: string };
  profile: Profile;
};

/** Ambil sesi + profil; redirect ke /login bila belum masuk. */
export async function getSession(): Promise<Session> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  const fallback: Profile = {
    id: user.id,
    email: user.email ?? null,
    full_name: (user.user_metadata?.full_name as string) ?? user.email ?? "Pengguna",
    phone: null,
    role: ((user.user_metadata?.role as UserRole) ?? "peserta") as UserRole,
    organization_id: null,
    unit_id: null,
    avatar_url: null,
    is_active: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  return { supabase, user: { id: user.id, email: user.email }, profile: (profile as Profile | null) ?? fallback };
}

export function isStaffRole(role: UserRole) {
  return role === "super_admin" || role === "admin" || role === "pelatih";
}

export function isAdminRole(role: UserRole) {
  return role === "super_admin" || role === "admin";
}

export async function requireStaff() {
  const s = await getSession();
  if (!isStaffRole(s.profile.role)) redirect("/dashboard");
  return s;
}

export async function requireAdmin() {
  const s = await getSession();
  if (!isAdminRole(s.profile.role)) redirect("/dashboard");
  return s;
}
