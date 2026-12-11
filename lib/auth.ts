import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Profile, UserRole } from "@/lib/supabase/types";

export type Session = {
  supabase: Awaited<ReturnType<typeof createClient>>;
  user: { id: string; email?: string };
  profile: Profile;
};

/**
 * Peran "staf" harus sama persis dengan fungsi `public.is_staff()` di
 * PostgreSQL. Bila keduanya berbeda, RLS mengizinkan akses tetapi aplikasi
 * menolaknya (atau sebaliknya) — persis bug yang dulu membuat verifikator
 * provinsi/pusat tidak bisa membuka halaman verifikasi.
 */
const STAFF_ROLES: UserRole[] = ["super_admin", "admin", "provinsi", "pusat", "pelatih"];
const ADMIN_ROLES: UserRole[] = ["super_admin", "admin"];
/** Peran yang bertugas memverifikasi register sertifikat. */
const VERIFIER_ROLES: UserRole[] = ["super_admin", "admin", "provinsi", "pusat"];

/** Ambil sesi + profil; redirect ke /login bila belum masuk. */
export async function getSession(): Promise<Session> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  // Jangan bergantung pada satu baris: bila RLS/networking menyebabkan error,
  // `.single()` mengembalikan data null tanpa melempar; pakai fallback profil
  // di bawah agar layout tetap bisa dirender (galat hanya kehilangan detail,
  // bukan menggagalkan seluruh aplikasi).
  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  const meta = (user.user_metadata ?? {}) as { full_name?: unknown; role?: unknown };
  const namaMeta = typeof meta.full_name === "string" ? meta.full_name.trim() : "";
  const roleMeta = typeof meta.role === "string" && meta.role.trim() ? meta.role.trim() : "peserta";

  const fallback: Profile = {
    id: user.id,
    email: user.email ?? null,
    full_name: namaMeta || user.email || "Pengguna",
    phone: null,
    role: roleMeta as UserRole,
    organization_id: null,
    unit_id: null,
    avatar_url: null,
    is_active: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  return {
    supabase,
    user: { id: user.id, email: user.email },
    profile: (profile as Profile | null) ?? fallback,
  };
}

export function isStaffRole(role: UserRole) {
  return STAFF_ROLES.includes(role);
}

export function isAdminRole(role: UserRole) {
  return ADMIN_ROLES.includes(role);
}

export function isVerifierRole(role: UserRole) {
  return VERIFIER_ROLES.includes(role);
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

export async function requireVerifier() {
  const s = await getSession();
  if (!isVerifierRole(s.profile.role)) redirect("/dashboard");
  return s;
}
