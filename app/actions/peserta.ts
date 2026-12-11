"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { notify } from "@/lib/notifications";
import type { ActionState } from "@/app/actions/diklat";
import type { RegistrationStatus } from "@/lib/supabase/types";

/**
 * CRUD peserta untuk SATU kegiatan.
 *
 * Sengaja dibatasi ke peran admin (`requireAdmin` = super_admin/admin), bukan
 * seluruh staf: pelatih dan verifikator boleh menilai, tetapi tidak boleh
 * menambah/menghapus peserta. Pembatasan yang sama juga ditegakkan di
 * PostgreSQL lewat policy `reg_admin_write` (lihat migrasi 0011), sehingga
 * aturan tetap berlaku walau aksi dipanggil di luar UI.
 */

const STATUS_VALID: RegistrationStatus[] = ["submitted", "verified", "accepted", "rejected"];

function bersih(v: FormDataEntryValue | null) {
  const t = String(v ?? "").trim();
  return t ? t : null;
}

/** Nomor pendaftaran berurutan per kegiatan: REG-<kode>-<urut>. */
async function nomorBerikut(
  supabase: Awaited<ReturnType<typeof requireAdmin>>["supabase"],
  kegiatanId: string
) {
  const { count } = await supabase
    .from("registrations")
    .select("id", { count: "exact", head: true })
    .eq("kegiatan_id", kegiatanId);

  const urut = (count ?? 0) + 1;
  return `REG-${new Date().getFullYear()}-${String(urut).padStart(3, "0")}`;
}

export async function createPeserta(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const { supabase, profile } = await requireAdmin();

  const kegiatanId = String(formData.get("kegiatan_id") ?? "").trim();
  const fullName = String(formData.get("full_name") ?? "").trim();
  if (!kegiatanId) return { ok: false, message: "Kegiatan tidak dikenal." };
  if (!fullName) return { ok: false, message: "Nama lengkap wajib diisi." };

  const email = bersih(formData.get("email"));
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false, message: "Format email tidak valid." };
  }

  const statusRaw = String(formData.get("status") ?? "accepted");
  const status = (STATUS_VALID.includes(statusRaw as RegistrationStatus) ? statusRaw : "accepted") as RegistrationStatus;

  const regNo = bersih(formData.get("reg_no")) ?? (await nomorBerikut(supabase, kegiatanId));

  const payload = {
    kegiatan_id: kegiatanId,
    reg_no: regNo,
    full_name: fullName,
    nik: bersih(formData.get("nik")),
    gender: bersih(formData.get("gender")),
    birth_place: bersih(formData.get("birth_place")),
    birth_date: bersih(formData.get("birth_date")),
    address: bersih(formData.get("address")),
    phone: bersih(formData.get("phone")),
    email,
    education: bersih(formData.get("education")),
    institution: bersih(formData.get("institution")),
    origin: bersih(formData.get("origin")),
    status,
    verified_by: status === "verified" || status === "accepted" ? profile.id : null,
    verified_at: status === "verified" || status === "accepted" ? new Date().toISOString() : null,
  };

  const { data, error } = await supabase
    .from("registrations")
    .insert(payload as never)
    .select("id")
    .maybeSingle();

  if (error) {
    if (error.code === "23505") return { ok: false, message: "Nomor pendaftaran sudah dipakai." };
    return { ok: false, message: `Gagal menambah peserta: ${error.message}` };
  }

  await supabase.from("audit_logs").insert({
    actor: profile.id,
    action: "registration.create",
    entity: "registrations",
    entity_id: data?.id ?? null,
    detail: { kegiatan_id: kegiatanId, full_name: fullName, status },
  });

  revalidatePath("/peserta");
  revalidatePath(`/kegiatan/${kegiatanId}`);
  revalidatePath("/dashboard");
  return { ok: true, message: `Peserta "${fullName}" ditambahkan.` };
}

export async function updatePeserta(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const { supabase, profile } = await requireAdmin();

  const id = String(formData.get("id") ?? "").trim();
  const fullName = String(formData.get("full_name") ?? "").trim();
  if (!id) return { ok: false, message: "Peserta tidak dikenal." };
  if (!fullName) return { ok: false, message: "Nama lengkap wajib diisi." };

  const email = bersih(formData.get("email"));
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false, message: "Format email tidak valid." };
  }

  const { data: sebelum } = await supabase
    .from("registrations")
    .select("kegiatan_id, status")
    .eq("id", id)
    .maybeSingle();

  if (!sebelum) return { ok: false, message: "Peserta tidak ditemukan." };

  const update = {
    full_name: fullName,
    nik: bersih(formData.get("nik")),
    gender: bersih(formData.get("gender")),
    birth_place: bersih(formData.get("birth_place")),
    birth_date: bersih(formData.get("birth_date")),
    address: bersih(formData.get("address")),
    phone: bersih(formData.get("phone")),
    email,
    education: bersih(formData.get("education")),
    institution: bersih(formData.get("institution")),
    origin: bersih(formData.get("origin")),
    reg_no: bersih(formData.get("reg_no")),
    updated_at: new Date().toISOString(),
  };

  const { error } = await supabase.from("registrations").update(update as never).eq("id", id);
  if (error) {
    if (error.code === "23505") return { ok: false, message: "Nomor pendaftaran sudah dipakai." };
    return { ok: false, message: `Gagal menyimpan: ${error.message}` };
  }

  await supabase.from("audit_logs").insert({
    actor: profile.id,
    action: "registration.update",
    entity: "registrations",
    entity_id: id,
    detail: { full_name: fullName },
  });

  revalidatePath("/peserta");
  revalidatePath(`/kegiatan/${sebelum.kegiatan_id}`);
  return { ok: true, message: `Data "${fullName}" diperbarui.` };
}

export async function deletePeserta(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const { supabase, profile } = await requireAdmin();

  const id = String(formData.get("id") ?? "").trim();
  if (!id) return { ok: false, message: "Peserta tidak dikenal." };

  const { data: reg } = await supabase
    .from("registrations")
    .select("kegiatan_id, full_name, profile_id")
    .eq("id", id)
    .maybeSingle();

  if (!reg) return { ok: false, message: "Peserta tidak ditemukan." };

  const { error } = await supabase.from("registrations").delete().eq("id", id);
  if (error) return { ok: false, message: `Gagal menghapus: ${error.message}` };

  if (reg.profile_id) {
    await notify(supabase, {
      recipientId: reg.profile_id,
      kind: "danger",
      title: "Pendaftaran Anda dibatalkan panitia",
      body: `Pendaftaran ${reg.full_name} pada kegiatan ini telah dihapus oleh panitia. Hubungi PMI Kota Cilegon bila keliru.`,
      href: "/kegiatan",
      entity: "registrations",
    });
  }

  await supabase.from("audit_logs").insert({
    actor: profile.id,
    action: "registration.delete",
    entity: "registrations",
    entity_id: id,
    detail: { kegiatan_id: reg.kegiatan_id, full_name: reg.full_name },
  });

  revalidatePath("/peserta");
  revalidatePath(`/kegiatan/${reg.kegiatan_id}`);
  revalidatePath("/dashboard");
  return { ok: true, message: `Peserta "${reg.full_name}" dihapus.` };
}
