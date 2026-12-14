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
 *
 * `operator` sengaja TIDAK masuk: ia bukan staf, dan halaman-halaman staf
 * menampilkan data lintas kegiatan. Operator memakai `requireManager()`.
 */
const STAFF_ROLES: UserRole[] = ["super_admin", "admin", "provinsi", "pusat", "pelatih"];
const ADMIN_ROLES: UserRole[] = ["super_admin", "admin"];
/**
 * Peran yang boleh membuka halaman kerja harian (peserta, pelatih, penilaian).
 * Operator tidak termasuk di sini: lingkupnya hanya satu kegiatan miliknya,
 * dan halaman-halaman itu menampilkan data lintas kegiatan.
 */
const MANAGER_ROLES: UserRole[] = ["super_admin", "admin", "provinsi", "pusat", "pelatih"];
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

/** Operator unit: mengelola kegiatan yang ia buat sendiri. */
export function isOperatorRole(role: UserRole) {
  return role === "operator";
}

/**
 * Boleh mengelola satu kegiatan tertentu.
 *
 * Aturan ini adalah cermin TypeScript dari `public.can_manage_kegiatan()`.
 * Keduanya harus sama: aplikasi menolak lebih awal dengan pesan yang jelas,
 * sedangkan RLS tetap menjaga bila permintaan datang langsung ke API.
 */
export function canManageKegiatan(
  profile: Pick<Profile, "role" | "unit_id" | "id">,
  kegiatan: { created_by?: string | null; unit_id?: string | null } | null
) {
  if (isAdminRole(profile.role)) return true;
  if (!isOperatorRole(profile.role)) return false;
  if (!kegiatan) return false;
  return (
    !!profile.unit_id &&
    kegiatan.unit_id === profile.unit_id &&
    !!profile.id &&
    kegiatan.created_by === profile.id
  );
}

/**
 * Boleh mengubah isi kegiatan (bukan menghapus).
 *
 * Staf memang sudah berhak mengisi kegiatan lewat RLS `staff_all`; aturan ini
 * menyamakan hak itu di sisi aplikasi. Menghapus tetap khusus admin/pemilik
 * (`bolehHapusKegiatan`), karena menghapus membuang seluruh data turunannya.
 */
export function bolehUbahKegiatan(
  profile: Pick<Profile, "role" | "unit_id" | "id">,
  kegiatan: { created_by?: string | null; unit_id?: string | null } | null
) {
  return isStaffRole(profile.role) || canManageKegiatan(profile, kegiatan);
}

/** Menghapus kegiatan: admin, atau operator pemiliknya. */
export function bolehHapusKegiatan(
  profile: Pick<Profile, "role" | "unit_id" | "id">,
  kegiatan: { created_by?: string | null; unit_id?: string | null } | null
) {
  return isAdminRole(profile.role) || canManageKegiatan(profile, kegiatan);
}

/**
 * Guard halaman untuk operator DAN staf pengelola. Dipakai di halaman yang
 * boleh dibuka operator karena isinya sudah disaring per kegiatan.
 */
export async function requireManager() {
  const s = await getSession();
  if (!MANAGER_ROLES.includes(s.profile.role) && !isOperatorRole(s.profile.role)) {
    redirect("/dashboard");
  }
  return s;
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
