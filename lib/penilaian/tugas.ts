import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Pembacaan daftar tugas input nilai untuk satu kegiatan.
 *
 * Berada di luar berkas `"use server"` karena menerima `SupabaseClient` yang
 * sudah terautentikasi: objek seperti itu tidak bisa diserialisasi sehingga
 * tidak boleh tampil sebagai server action. Halaman server memanggilnya
 * langsung setelah `requireStaff()` miliknya sendiri, jadi pemeriksaan peran
 * hanya berjalan sekali per permintaan — dan `redirect()` tidak pernah terjadi
 * di tengah render (itulah yang dulu tampil sebagai "Terjadi gangguan saat
 * memuat halaman").
 */

export type TugasRingkas = {
  id: string;
  assignee_name: string;
  assignee_phone: string | null;
  scope: string;
  registration_id: string | null;
  nama_peserta: string | null;
  starts_at: string | null;
  expires_at: string | null;
  revoked_at: string | null;
  created_at: string;
  last_used_at: string | null;
  notes: string | null;
};

/** Daftar tugas untuk satu kegiatan. Hash token tidak pernah dikirim ke klien. */
export async function bacaTugas(
  supabase: SupabaseClient,
  kegiatanId: string
): Promise<TugasRingkas[]> {
  if (!kegiatanId) return [];

  const { data } = await supabase
    .from("assessment_tasks")
    .select("id, assignee_name, assignee_phone, scope, registration_id, starts_at, expires_at, revoked_at, created_at, last_used_at, notes")
    .eq("kegiatan_id", kegiatanId)
    .order("created_at", { ascending: false });

  const rows = data ?? [];
  const regIds = [...new Set(rows.map((r) => r.registration_id).filter((v): v is string => Boolean(v)))];

  const nama = new Map<string, string>();
  if (regIds.length) {
    const { data: regs } = await supabase.from("registrations").select("id, full_name").in("id", regIds);
    for (const r of regs ?? []) nama.set(r.id, r.full_name);
  }

  return rows.map((r) => ({
    id: r.id,
    assignee_name: r.assignee_name,
    assignee_phone: r.assignee_phone,
    scope: r.scope,
    registration_id: r.registration_id,
    nama_peserta: r.registration_id ? (nama.get(r.registration_id) ?? null) : null,
    starts_at: r.starts_at,
    expires_at: r.expires_at,
    revoked_at: r.revoked_at,
    created_at: r.created_at,
    last_used_at: r.last_used_at,
    notes: r.notes,
  }));
}
