"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/server";
import type { ActionState } from "@/app/actions/diklat";

/**
 * Pengelolaan akun operator unit oleh administrator.
 *
 * Kenapa memakai service role:
 * membuat baris di `auth.users` hanya mungkin lewat Admin API Supabase, dan
 * kunci itu tidak boleh sampai ke browser. Karena itu Server Action ini
 * berjalan di server, membuat pengguna auth lebih dulu, lalu menulis profil
 * dengan `role = 'operator'` dan `unit_id` tertentu.
 *
 * Bila penulisan profil gagal setelah akun auth tercipta, akun auth dihapus
 * kembali — supaya tidak ada "akun hantu" yang tidak punya profil dan tidak
 * bisa diubah dari UI mana pun.
 */

function teks(v: FormDataEntryValue | null) {
  const t = String(v ?? "").trim();
  return t ? t : null;
}

/** Kata sandi awal yang aman dibaca melalui WhatsApp/telepon, mudah diganti. */
function kataSandiAwal() {
  const huruf = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const angka = "23456789";
  const acak = (sumber: string, n: number) =>
    Array.from({ length: n }, () => sumber[Math.floor(Math.random() * sumber.length)]).join("");
  return `${acak(huruf, 4)}-${acak(angka, 4)}`;
}

export async function buatAkunOperator(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  await requireAdmin();

  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const fullName = String(formData.get("full_name") ?? "").trim();
  const phone = teks(formData.get("phone"));
  const unitId = String(formData.get("unit_id") ?? "").trim();
  const sandiManual = teks(formData.get("password"));

  if (!fullName) return { ok: false, message: "Nama lengkap wajib diisi." };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false, message: "Format email tidak valid." };
  }
  if (!unitId) {
    return {
      ok: false,
      message: "Pilih unit penyelenggara. Tanpa unit, akun operator tidak bisa mengelola kegiatan apa pun.",
    };
  }
  if (sandiManual && sandiManual.length < 8) {
    return { ok: false, message: "Kata sandi minimal 8 karakter." };
  }

  const sandi = sandiManual ?? kataSandiAwal();
  const admin = await createAdminClient();

  // Unit harus ada lebih dulu; memeriksanya di sini memberi pesan yang jelas
  // dibanding galat foreign key dari basis data.
  const { data: unit } = await admin
    .from("units")
    .select("id, name, organization_id")
    .eq("id", unitId)
    .maybeSingle();
  if (!unit) return { ok: false, message: "Unit penyelenggara tidak ditemukan." };

  const { data: dibuat, error: galatAuth } = await admin.auth.admin.createUser({
    email,
    password: sandi,
    email_confirm: true,
    user_metadata: { full_name: fullName, role: "operator" },
  });

  if (galatAuth || !dibuat?.user) {
    const pesan = galatAuth?.message ?? "tidak diketahui";
    return {
      ok: false,
      message: /already|registered|exists/i.test(pesan)
        ? `Email ${email} sudah terdaftar. Gunakan email lain atau ubah peran pengguna tersebut.`
        : `Gagal membuat akun: ${pesan}`,
    };
  }

  const userId = dibuat.user.id;
  const { error: galatProfil } = await admin.from("profiles").upsert(
    {
      id: userId,
      email,
      full_name: fullName,
      phone,
      role: "operator",
      organization_id: unit.organization_id,
      unit_id: unit.id,
      is_active: true,
      updated_at: new Date().toISOString(),
    } as never,
    { onConflict: "id" }
  );

  if (galatProfil) {
    await admin.auth.admin.deleteUser(userId).catch(() => {});
    return { ok: false, message: `Akun batal dibuat: ${galatProfil.message}` };
  }

  await admin.from("audit_logs").insert({
    action: "operator.create",
    entity: "profiles",
    entity_id: userId,
    detail: { email, full_name: fullName, unit: unit.name },
  } as never);

  revalidatePath("/pengguna");
  return {
    ok: true,
    message: `Akun operator ${fullName} (${email}) aktif untuk unit ${unit.name}. Kata sandi: ${sandi} — salin sekarang, tidak ditampilkan lagi.`,
  };
}

export async function ubahOperator(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  await requireAdmin();

  const id = String(formData.get("id") ?? "").trim();
  const fullName = String(formData.get("full_name") ?? "").trim();
  const phone = teks(formData.get("phone"));
  const unitId = String(formData.get("unit_id") ?? "").trim();
  const aktif = String(formData.get("is_active") ?? "1") === "1";

  if (!id) return { ok: false, message: "Pengguna tidak dikenal." };
  if (!fullName) return { ok: false, message: "Nama lengkap wajib diisi." };
  if (!unitId) return { ok: false, message: "Unit penyelenggara wajib dipilih." };

  const admin = await createAdminClient();
  const { data: unit } = await admin
    .from("units")
    .select("id, name, organization_id")
    .eq("id", unitId)
    .maybeSingle();
  if (!unit) return { ok: false, message: "Unit penyelenggara tidak ditemukan." };

  const { error } = await admin
    .from("profiles")
    .update({
      full_name: fullName,
      phone,
      unit_id: unit.id,
      organization_id: unit.organization_id,
      is_active: aktif,
      updated_at: new Date().toISOString(),
    } as never)
    .eq("id", id);
  if (error) return { ok: false, message: error.message };

  await admin.from("audit_logs").insert({
    action: "operator.update",
    entity: "profiles",
    entity_id: id,
    detail: { full_name: fullName, unit: unit.name, is_active: aktif },
  } as never);

  revalidatePath("/pengguna");
  return { ok: true, message: `Data operator ${fullName} diperbarui.` };
}

/** Nonaktifkan (bukan hapus) supaya jejak kegiatan yang ia buat tetap utuh. */
export async function nonaktifkanOperator(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  await requireAdmin();
  const id = String(formData.get("id") ?? "").trim();
  if (!id) return { ok: false, message: "Pengguna tidak dikenal." };

  const admin = await createAdminClient();
  const { data: profil } = await admin
    .from("profiles")
    .select("role, full_name")
    .eq("id", id)
    .maybeSingle();
  if (!profil) return { ok: false, message: "Pengguna tidak ditemukan." };
  if (profil.role !== "operator") {
    return {
      ok: false,
      message: "Hanya akun operator yang bisa dinonaktifkan dari sini. Untuk peran lain, ubah peran terlebih dahulu.",
    };
  }

  const { error } = await admin
    .from("profiles")
    .update({ is_active: false } as never)
    .eq("id", id);
  if (error) return { ok: false, message: error.message };

  // Akun auth ikut diblokir agar tidak bisa masuk walau tahu kata sandinya.
  try {
    await admin.auth.admin.updateUserById(id, { ban_duration: "876000h" });
  } catch {
    /* pemblokiran auth bersifat pelengkap; penonaktifan profil sudah berlaku */
  }

  await admin.from("audit_logs").insert({
    action: "operator.deactivate",
    entity: "profiles",
    entity_id: id,
    detail: { full_name: profil.full_name },
  } as never);

  revalidatePath("/pengguna");
  return {
    ok: true,
    message: `Operator ${profil.full_name} dinonaktifkan. Riwayat kegiatannya tetap tersimpan.`,
  };
}

/** Aktifkan kembali operator yang pernah dinonaktifkan. */
export async function aktifkanOperator(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  await requireAdmin();
  const id = String(formData.get("id") ?? "").trim();
  if (!id) return { ok: false, message: "Pengguna tidak dikenal." };

  const admin = await createAdminClient();
  const { data: profil } = await admin
    .from("profiles")
    .select("full_name")
    .eq("id", id)
    .maybeSingle();
  if (!profil) return { ok: false, message: "Pengguna tidak ditemukan." };

  const { error } = await admin
    .from("profiles")
    .update({ is_active: true } as never)
    .eq("id", id);
  if (error) return { ok: false, message: error.message };

  try {
    await admin.auth.admin.updateUserById(id, { ban_duration: "none" });
  } catch {
    /* abaikan — profil sudah aktif */
  }

  revalidatePath("/pengguna");
  return { ok: true, message: `Operator ${profil.full_name} diaktifkan kembali.` };
}

/** Kirim ulang kata sandi baru bila operator lupa (dicetak sekali di layar). */
export async function resetSandiOperator(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  await requireAdmin();
  const id = String(formData.get("id") ?? "").trim();
  if (!id) return { ok: false, message: "Pengguna tidak dikenal." };

  const sandi = kataSandiAwal();
  const admin = await createAdminClient();
  const { error } = await admin.auth.admin.updateUserById(id, { password: sandi });
  if (error) return { ok: false, message: `Gagal menyetel kata sandi: ${error.message}` };

  await admin.from("audit_logs").insert({
    action: "operator.reset_password",
    entity: "profiles",
    entity_id: id,
    detail: {},
  } as never);

  return {
    ok: true,
    message: `Kata sandi baru: ${sandi} — salin dan serahkan ke operator. Tidak ditampilkan lagi setelah halaman ditutup.`,
  };
}
