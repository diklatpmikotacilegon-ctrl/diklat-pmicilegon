"use server";

import { revalidatePath } from "next/cache";
import {
  bolehHapusKegiatan,
  bolehUbahKegiatan,
  getSession,
  isAdminRole,
  isOperatorRole,
} from "@/lib/auth";
import type { ActionState } from "@/app/actions/diklat";

/**
 * CRUD kegiatan yang dipakai bersama oleh admin dan operator unit.
 *
 * Aturan siapa-boleh-apa sengaja diletakkan di satu tempat:
 *
 *  − admin/super_admin : seluruh kegiatan;
 *  − operator          : hanya kegiatan yang ia buat pada unitnya sendiri;
 *  − staf lain         : hanya boleh mengubah kegiatan (bukan membuat/menghapus
 *                        kegiatan orang lain), karena lingkup kerja mereka
 *                        adalah isi kegiatan, bukan pengadaannya.
 *
 * Semua guard di sini adalah lapis kedua. Lapis pertama ada di PostgreSQL
 * (policy `kegiatan_operator_*` + `can_manage_kegiatan`), sehingga permintaan
 * langsung ke API tetap tertahan walau UI dilewati.
 */

function teks(v: FormDataEntryValue | null) {
  const t = String(v ?? "").trim();
  return t ? t : null;
}

async function guardKegiatan(kegiatanId: string) {
  const s = await getSession();
  const { data: keg } = await s.supabase
    .from("kegiatan")
    .select("id, name, code, created_by, unit_id, status, training_id")
    .eq("id", kegiatanId)
    .maybeSingle();

  if (keg && !bolehUbahKegiatan(s.profile, keg)) throw new Error("Tidak berwenang");
  if (!keg) throw new Error("Kegiatan tidak ditemukan");
  return { ...s, kegiatan: keg };
}

/**
 * Buat kegiatan.
 *
 * Membedakan dua jenis masukan yang selama ini tercampur:
 *   1. `unit_id` berisi id unit yang sudah ada → pakai unit itu;
 *   2. `unit_baru` berisi nama unit baru → buat unit dulu, lalu pakai.
 *
 * Untuk operator, unit dan `created_by` SELALU dipaksa ke unit/akun dirinya.
 * Tanpa pemaksaan itu, operator bisa "menitipkan" kegiatan ke unit lain dan
 * keluar dari lingkup yang seharusnya.
 */
export async function createKegiatanV2(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const s = await getSession();
  const { profile, supabase } = s;

  if (!isAdminRole(profile.role) && !isOperatorRole(profile.role)) {
    return { ok: false, message: "Hanya admin atau operator unit yang boleh membuat kegiatan." };
  }
  if (isOperatorRole(profile.role) && !profile.unit_id) {
    return {
      ok: false,
      message:
        "Akun operator Anda belum terhubung ke unit penyelenggara. Minta admin menghubungkannya di halaman Pengguna.",
    };
  }

  const name = String(formData.get("name") ?? "").trim();
  const training_id = String(formData.get("training_id") ?? "").trim();
  if (!name) return { ok: false, message: "Nama kegiatan wajib diisi." };
  if (!training_id) return { ok: false, message: "Jenis Diklat wajib dipilih." };

  const startDate = teks(formData.get("start_date"));
  const endDate = teks(formData.get("end_date"));
  if (startDate && endDate && endDate < startDate) {
    return { ok: false, message: "Tanggal selesai tidak boleh sebelum tanggal mulai." };
  }

  const mode = teks(formData.get("mode")) ?? "offline";
  if (!["offline", "online", "hybrid"].includes(mode)) {
    return { ok: false, message: "Metode pelaksanaan tidak dikenal." };
  }

  const target = Number(formData.get("target_participants") ?? 0);
  const targetAman = Number.isFinite(target) && target > 0 ? Math.trunc(target) : 30;

  // ------- unit penyelenggara: pilih yang ada ATAU buat baru -------
  let unitId = teks(formData.get("unit_id"));
  const unitBaru = teks(formData.get("unit_baru"));

  if (isOperatorRole(profile.role) && unitBaru) {
    // Diam-diam mengabaikan permintaan ini membuat operator mengira unitnya
    // berubah padahal tidak. Tolak dengan penjelasan.
    return {
      ok: false,
      message:
        "Operator hanya boleh menyelenggarakan kegiatan untuk unitnya sendiri. Minta admin membuat unit baru lewat halaman ini.",
    };
  }

  if (isOperatorRole(profile.role)) {
    unitId = profile.unit_id;
  } else if (unitBaru) {
    const jenisUnit = teks(formData.get("unit_baru_jenis")) ?? "lainnya";
    if (!["universitas", "sekolah", "markas", "lainnya"].includes(jenisUnit)) {
      return { ok: false, message: "Jenis penyelenggara tidak dikenal." };
    }

    // Kode unit dibutuhkan sebagai kunci unik. Dibuat dari singkatan nama +
    // tahun bila admin tidak mengisinya, dan diberi akhiran angka bila bentrok
    // — alih-alih menggagalkan seluruh pembuatan kegiatan hanya karena kode.
    const kodeMentah =
      teks(formData.get("unit_baru_kode")) ??
      `${unitBaru
        .replace(/[^A-Za-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")
        .slice(0, 18)
        .toUpperCase()}-${new Date().getFullYear()}`;

    let kode = kodeMentah;
    for (let i = 2; i <= 20; i++) {
      const { data: bentrok } = await supabase
        .from("units")
        .select("id")
        .eq("code", kode)
        .maybeSingle();
      if (!bentrok) break;
      kode = `${kodeMentah}-${i}`;
    }

    const { data: unitDibuat, error: galatUnit } = await supabase
      .from("units")
      .insert({
        code: kode,
        name: unitBaru,
        // `organization_id` mengikuti organisasi penyelenggara (PMI Kota
        // Cilegon) agar unit baru langsung muncul pada induk yang benar.
        organization_id: profile.organization_id,
        type: jenisUnit as never,
        contact_person: teks(formData.get("unit_baru_kontak")),
        phone: teks(formData.get("unit_baru_telepon")),
        email: teks(formData.get("unit_baru_email")),
        address: teks(formData.get("unit_baru_alamat")),
        is_active: true,
        created_by: profile.id,
      } as never)
      .select("id, name")
      .maybeSingle();

    if (galatUnit) {
      if (galatUnit.code === "23505") {
        return { ok: false, message: "Kode unit penyelenggara sudah dipakai. Isi kode lain." };
      }
      return { ok: false, message: `Gagal membuat unit penyelenggara: ${galatUnit.message}` };
    }
    unitId = (unitDibuat as { id?: string } | null)?.id ?? null;
  }

  if (!unitId) {
    return {
      ok: false,
      message:
        "Unit penyelenggara wajib dipilih (atau buat penyelenggara baru). Kegiatan tanpa unit tidak bisa diakses operator.",
    };
  }

  const code = teks(formData.get("code")) ?? `KEG-${new Date().getFullYear()}-${Date.now().toString(36).slice(-5).toUpperCase()}`;

  const { data: baru, error } = await supabase
    .from("kegiatan")
    .insert({
      training_id,
      organization_id: profile.organization_id,
      unit_id: unitId,
      code,
      name,
      batch: teks(formData.get("batch")),
      start_date: startDate,
      end_date: endDate,
      location: teks(formData.get("location")),
      mode: mode as never,
      status: "registration",
      target_participants: targetAman,
      pic_name: teks(formData.get("pic_name")),
      pic_phone: teks(formData.get("pic_phone")),
      notes: teks(formData.get("notes")),
      created_by: profile.id,
    } as never)
    .select("id")
    .maybeSingle();

  if (error) {
    if (error.code === "23505") {
      return { ok: false, message: "Kode kegiatan sudah dipakai. Gunakan kode lain." };
    }
    if (error.code === "42501") {
      return {
        ok: false,
        message:
          "Basis data menolak penyimpanan (izin akses). Pastikan unit penyelenggara sama dengan unit akun Anda, lalu coba lagi.",
      };
    }
    return { ok: false, message: `Gagal menyimpan kegiatan: ${error.message}` };
  }

  const idBaru = (baru as { id?: string } | null)?.id;
  if (idBaru) {
    // Folder Drive bersifat bonus: kegagalan Drive tidak membatalkan kegiatan
    // yang sudah sah tersimpan (pola yang sama dengan `createKegiatan`).
    try {
      const { siapkanFolderDrive } = await import("@/lib/drive/siapkan");
      await siapkanFolderDrive(idBaru, supabase);
    } catch {
      /* diabaikan dengan sengaja */
    }
  }

  await supabase.from("audit_logs").insert({
    actor: profile.id,
    action: "kegiatan.create",
    entity: "kegiatan",
    entity_id: idBaru ?? null,
    detail: { name, unit_id: unitId, unit_baru: unitBaru, code },
  } as never);

  revalidatePath("/kegiatan");
  revalidatePath("/dashboard");
  revalidatePath("/pengguna");
  return {
    ok: true,
    message: unitBaru
      ? `Kegiatan "${name}" dibuat bersama penyelenggara baru "${unitBaru}".`
      : `Kegiatan "${name}" berhasil dibuat.`,
  };
}

/** Ubah kegiatan. Operator hanya boleh mengubah kegiatannya sendiri. */
export async function updateKegiatan(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const id = String(formData.get("id") ?? "").trim();
  if (!id) return { ok: false, message: "Kegiatan tidak dikenal." };

  const { supabase, profile, kegiatan } = await guardKegiatan(id);
  if (!bolehUbahKegiatan(profile, kegiatan)) {
    return { ok: false, message: "Anda tidak berwenang mengubah kegiatan ini." };
  }

  const name = String(formData.get("name") ?? "").trim();
  if (!name) return { ok: false, message: "Nama kegiatan wajib diisi." };

  const startDate = teks(formData.get("start_date"));
  const endDate = teks(formData.get("end_date"));
  if (startDate && endDate && endDate < startDate) {
    return { ok: false, message: "Tanggal selesai tidak boleh sebelum tanggal mulai." };
  }

  const statusRaw = teks(formData.get("status"));
  const STATUS = [
    "planning",
    "registration",
    "selection",
    "ongoing",
    "grading",
    "certifying",
    "completed",
    "failed",
    "cancelled",
  ];
  if (statusRaw && !STATUS.includes(statusRaw)) {
    return { ok: false, message: "Status kegiatan tidak dikenal." };
  }

  // Alasan wajib diisi saat menandai gagal/dibatalkan — tanpa alasan,
  // laporan dan notifikasi hanya berbunyi "gagal" tanpa bisa ditindaklanjuti.
  const gagal = statusRaw === "failed" || statusRaw === "cancelled";
  const alasan = teks(formData.get("failure_reason"));
  if (gagal && !alasan) {
    return {
      ok: false,
      message: "Isi alasan kegagalan/pembatalan agar tercatat pada laporan.",
    };
  }

  const target = Number(formData.get("target_participants") ?? 0);
  const patch: Record<string, unknown> = {
    name,
    batch: teks(formData.get("batch")),
    start_date: startDate,
    end_date: endDate,
    location: teks(formData.get("location")),
    pic_name: teks(formData.get("pic_name")),
    pic_phone: teks(formData.get("pic_phone")),
    notes: teks(formData.get("notes")),
    target_participants: Number.isFinite(target) && target > 0 ? Math.trunc(target) : 30,
  };

  if (statusRaw) {
    patch.status = statusRaw;
    patch.failure_reason = gagal ? alasan : null;
    patch.failed_at = statusRaw === "failed" ? new Date().toISOString() : null;
  }

  const { error } = await supabase.from("kegiatan").update(patch as never).eq("id", id);
  if (error) return { ok: false, message: `Gagal menyimpan perubahan: ${error.message}` };

  await supabase.from("audit_logs").insert({
    actor: profile.id,
    action: statusRaw === "failed" ? "kegiatan.failed" : "kegiatan.update",
    entity: "kegiatan",
    entity_id: id,
    detail: { name, status: statusRaw ?? null, alasan: gagal ? alasan : null },
  } as never);

  revalidatePath("/kegiatan");
  revalidatePath(`/kegiatan/${id}`);
  revalidatePath("/dashboard");
  return {
    ok: true,
    message:
      statusRaw === "failed"
        ? `Kegiatan ditandai GAGAL. Alasan tersimpan: ${alasan}`
        : statusRaw === "cancelled"
          ? `Kegiatan dibatalkan. Alasan tersimpan: ${alasan}`
          : `Perubahan kegiatan "${name}" tersimpan.`,
  };
}

/** Hapus kegiatan beserta seluruh data turunannya (cascade di basis data). */
export async function hapusKegiatan(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const id = String(formData.get("id") ?? "").trim();
  if (!id) return { ok: false, message: "Kegiatan tidak dikenal." };

  const { supabase, profile, kegiatan } = await guardKegiatan(id);
  if (!bolehHapusKegiatan(profile, kegiatan)) {
    return { ok: false, message: "Anda tidak berwenang menghapus kegiatan ini." };
  }

  // Kegiatan yang sudah punya sertifikat tidak dihapus diam-diam: arsip
  // kelulusan harus tetap bisa diaudit. Selesaikan lewat pembatalan.
  const { count } = await supabase
    .from("certificates")
    .select("id", { count: "exact", head: true })
    .eq("kegiatan_id", id);
  if ((count ?? 0) > 0) {
    return {
      ok: false,
      message: `Kegiatan ini sudah menerbitkan ${count} sertifikat sehingga tidak boleh dihapus. Tandai "Dibatalkan"/"Gagal" agar arsipnya tetap utuh.`,
    };
  }

  const { error } = await supabase.from("kegiatan").delete().eq("id", id);
  if (error) return { ok: false, message: `Gagal menghapus: ${error.message}` };

  await supabase.from("audit_logs").insert({
    actor: profile.id,
    action: "kegiatan.delete",
    entity: "kegiatan",
    entity_id: id,
    detail: { name: kegiatan.name, code: kegiatan.code },
  } as never);

  revalidatePath("/kegiatan");
  revalidatePath("/dashboard");
  return { ok: true, message: `Kegiatan "${kegiatan.name}" dihapus.` };
}

/** Ubah cepat status kegiatan dari daftar (tanpa membuka dialog penuh). */
export async function ubahStatusKegiatan(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const id = String(formData.get("id") ?? "").trim();
  const status = String(formData.get("status") ?? "").trim();
  const alasan = teks(formData.get("failure_reason"));
  if (!id) return { ok: false, message: "Kegiatan tidak dikenal." };

  const { supabase, profile, kegiatan } = await guardKegiatan(id);
  if (!bolehUbahKegiatan(profile, kegiatan)) {
    return { ok: false, message: "Anda tidak berwenang mengubah status kegiatan ini." };
  }

  const VALID = [
    "planning",
    "registration",
    "selection",
    "ongoing",
    "grading",
    "certifying",
    "completed",
    "failed",
    "cancelled",
  ];
  if (!VALID.includes(status)) return { ok: false, message: "Status kegiatan tidak dikenal." };
  if ((status === "failed" || status === "cancelled") && !alasan) {
    return { ok: false, message: `Isi alasan sebelum menandai kegiatan ${status === "failed" ? "gagal" : "batal"}.` };
  }

  const { error } = await supabase
    .from("kegiatan")
    .update({
      status,
      failure_reason: status === "failed" || status === "cancelled" ? alasan : null,
      failed_at: status === "failed" ? new Date().toISOString() : null,
    } as never)
    .eq("id", id);
  if (error) return { ok: false, message: error.message };

  await supabase.from("audit_logs").insert({
    actor: profile.id,
    action: "kegiatan.status",
    entity: "kegiatan",
    entity_id: id,
    detail: { status, alasan },
  } as never);

  revalidatePath("/kegiatan");
  revalidatePath(`/kegiatan/${id}`);
  revalidatePath("/dashboard");
  return { ok: true, message: `Status kegiatan diperbarui.` };
}
