"use server";

import { revalidatePath } from "next/cache";
import { getSession, isAdminRole } from "@/lib/auth";
import type { ActionState } from "@/app/actions/diklat";

/**
 * CRUD data pelatih/fasilitator.
 *
 * Hak akses: admin/super_admin saja. Tabel `trainers` di PostgreSQL memang
 * hanya boleh ditulis admin (policy `write_admin`), jadi membuka tombol untuk
 * peran lain hanya akan menghasilkan galat RLS yang membingungkan. Penyaringan
 * di sini membuat tombol yang tampil selalu tombol yang berhasil.
 *
 * Pelatih yang sudah punya penugasan **tidak dihapus** — dinonaktifkan saja,
 * karena menghapusnya akan memutus riwayat mengajar pada sesi dan laporan
 * (`sessions.trainer_id` menjadi null) sehingga rekam jejak JPL hilang.
 */

function teks(v: FormDataEntryValue | null) {
  const t = String(v ?? "").trim();
  return t ? t : null;
}

function keahlian(v: FormDataEntryValue | null) {
  const isi = String(v ?? "").trim();
  if (!isi) return [] as string[];
  return isi
    .split(/[,;]/)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 12);
}

export async function tambahPelatih(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const { supabase, profile } = await getSession();
  if (!isAdminRole(profile.role)) {
    return { ok: false, message: "Hanya administrator yang boleh menambah data pelatih." };
  }

  const fullName = String(formData.get("full_name") ?? "").trim();
  if (!fullName) return { ok: false, message: "Nama lengkap wajib diisi." };

  const email = teks(formData.get("email"));
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false, message: "Format email tidak valid." };
  }

  const gender = teks(formData.get("gender"));
  if (gender && gender !== "L" && gender !== "P") {
    return { ok: false, message: "Jenis kelamin harus L atau P." };
  }

  const { data, error } = await supabase
    .from("trainers")
    .insert({
      full_name: fullName,
      gender: gender as never,
      phone: teks(formData.get("phone")),
      email,
      organization: teks(formData.get("organization")),
      expertise: keahlian(formData.get("expertise")),
      certification: teks(formData.get("certification")),
      bio: teks(formData.get("bio")),
      is_active: true,
    } as never)
    .select("id")
    .maybeSingle();

  if (error) return { ok: false, message: `Gagal menyimpan pelatih: ${error.message}` };

  await supabase.from("audit_logs").insert({
    actor: profile.id,
    action: "trainer.create",
    entity: "trainers",
    entity_id: (data as { id?: string } | null)?.id ?? null,
    detail: { full_name: fullName },
  } as never);

  revalidatePath("/pelatih");
  return { ok: true, message: `Pelatih "${fullName}" ditambahkan.` };
}

export async function ubahPelatih(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const { supabase, profile } = await getSession();
  if (!isAdminRole(profile.role)) {
    return { ok: false, message: "Hanya administrator yang boleh mengubah data pelatih." };
  }

  const id = String(formData.get("id") ?? "").trim();
  const fullName = String(formData.get("full_name") ?? "").trim();
  if (!id) return { ok: false, message: "Pelatih tidak dikenal." };
  if (!fullName) return { ok: false, message: "Nama lengkap wajib diisi." };

  const email = teks(formData.get("email"));
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false, message: "Format email tidak valid." };
  }

  const gender = teks(formData.get("gender"));
  const aktif = String(formData.get("is_active") ?? "1") === "1";

  const { error } = await supabase
    .from("trainers")
    .update({
      full_name: fullName,
      gender: gender === "L" || gender === "P" ? gender : null,
      phone: teks(formData.get("phone")),
      email,
      organization: teks(formData.get("organization")),
      expertise: keahlian(formData.get("expertise")),
      certification: teks(formData.get("certification")),
      bio: teks(formData.get("bio")),
      is_active: aktif,
    } as never)
    .eq("id", id);

  if (error) return { ok: false, message: `Gagal menyimpan perubahan: ${error.message}` };

  await supabase.from("audit_logs").insert({
    actor: profile.id,
    action: "trainer.update",
    entity: "trainers",
    entity_id: id,
    detail: { full_name: fullName, is_active: aktif },
  } as never);

  revalidatePath("/pelatih");
  return { ok: true, message: `Data pelatih "${fullName}" diperbarui.` };
}

/**
 * Hapus pelatih. Ditolak bila sudah pernah ditugaskan — gunakan nonaktif.
 * Aturan ini menjaga laporan JPL dan laporan pelatih per kegiatan tetap utuh.
 */
export async function hapusPelatih(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const { supabase, profile } = await getSession();
  if (!isAdminRole(profile.role)) {
    return { ok: false, message: "Hanya administrator yang boleh menghapus pelatih." };
  }

  const id = String(formData.get("id") ?? "").trim();
  if (!id) return { ok: false, message: "Pelatih tidak dikenal." };

  const [{ count: tugas }, { count: sesi }] = await Promise.all([
    supabase
      .from("kegiatan_trainers")
      .select("trainer_id", { count: "exact", head: true })
      .eq("trainer_id", id),
    supabase.from("sessions").select("id", { count: "exact", head: true }).eq("trainer_id", id),
  ]);

  const total = (tugas ?? 0) + (sesi ?? 0);
  if (total > 0) {
    return {
      ok: false,
      message: `Pelatih ini sudah punya ${tugas ?? 0} penugasan dan ${sesi ?? 0} sesi mengajar. Nonaktifkan saja agar riwayat tetap utuh.`,
    };
  }

  const { data: lama } = await supabase
    .from("trainers")
    .select("full_name")
    .eq("id", id)
    .maybeSingle();

  const { error } = await supabase.from("trainers").delete().eq("id", id);
  if (error) return { ok: false, message: `Gagal menghapus: ${error.message}` };

  await supabase.from("audit_logs").insert({
    actor: profile.id,
    action: "trainer.delete",
    entity: "trainers",
    entity_id: id,
    detail: { full_name: lama?.full_name ?? null },
  } as never);

  revalidatePath("/pelatih");
  return { ok: true, message: `Pelatih "${lama?.full_name ?? ""}" dihapus.` };
}

/**
 * Daftar pelatih untuk mengisi daftar hadir/kehadiran di halaman kegiatan
 * tidak memerlukan aksi khusus; fungsi di bawah hanya membantu menautkan
 * pelatih ke profil pengguna agar ia bisa masuk dan melihat kegiatannya.
 */
export async function tautkanProfilPelatih(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const { supabase, profile } = await getSession();
  if (!isAdminRole(profile.role)) {
    return { ok: false, message: "Hanya administrator yang boleh menautkan profil." };
  }

  const id = String(formData.get("id") ?? "").trim();
  const profileId = teks(formData.get("profile_id"));
  if (!id) return { ok: false, message: "Pelatih tidak dikenal." };

  const { error } = await supabase
    .from("trainers")
    .update({ profile_id: profileId } as never)
    .eq("id", id);
  if (error) {
    if (error.code === "23505") {
      return { ok: false, message: "Profil tersebut sudah tertaut ke pelatih lain." };
    }
    return { ok: false, message: error.message };
  }

  revalidatePath("/pelatih");
  return {
    ok: true,
    message: profileId ? "Profil pengguna ditautkan ke pelatih." : "Tautan profil dilepas.",
  };
}
