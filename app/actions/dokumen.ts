"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getSession, isStaffRole } from "@/lib/auth";
import { notify } from "@/lib/notifications";
import type { ActionState } from "@/app/actions/diklat";

const BUCKET = "dokumen-register";
const MAX_SIZE = 20 * 1024 * 1024; // 20 MB

const ALLOWED_MIME = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
]);

function slugify(name: string) {
  return name
    .toLowerCase()
    .replace(/\.[^.]+$/, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 60) || "dokumen";
}

function extensionOf(name: string) {
  const m = name.match(/\.([a-z0-9]{1,8})$/i);
  return m ? m[1].toLowerCase() : "bin";
}

/**
 * Unggah berkas dokumen register untuk satu item checklist kegiatan.
 * Berkas disimpan di bucket privat `dokumen-register` dengan path
 * {kegiatan_id}/{kode}/{timestamp}-{slug}.{ext}; status menjadi `uploaded`.
 */
export async function uploadComplianceFile(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const s = await getSession();
  if (!isStaffRole(s.profile.role)) return { ok: false, message: "Tidak berwenang." };

  const kegiatanId = String(formData.get("kegiatan_id") ?? "");
  const code = String(formData.get("checklist_code") ?? "");
  const file = formData.get("file");

  if (!kegiatanId || !code) return { ok: false, message: "Data kegiatan/dokumen tidak lengkap." };
  if (!(file instanceof File) || file.size === 0) return { ok: false, message: "Pilih berkas terlebih dahulu." };
  if (file.size > MAX_SIZE) return { ok: false, message: "Ukuran berkas melebihi 20 MB." };
  if (file.type && !ALLOWED_MIME.has(file.type)) {
    return { ok: false, message: "Format berkas tidak didukung. Gunakan PDF, Word, Excel, atau gambar." };
  }

  const ext = extensionOf(file.name);
  const path = `${kegiatanId}/${code}/${Date.now()}-${slugify(file.name)}.${ext}`;
  const buffer = Buffer.from(await file.arrayBuffer());

  const { error: uploadError } = await s.supabase.storage.from(BUCKET).upload(path, buffer, {
    contentType: file.type || "application/octet-stream",
    upsert: true,
  });

  if (uploadError) {
    return { ok: false, message: `Gagal mengunggah: ${uploadError.message}` };
  }

  // Hapus berkas lama (jika ada dan berbeda) agar bucket tidak menumpuk.
  const { data: existing } = await s.supabase
    .from("compliance_documents")
    .select("file_url, id")
    .eq("kegiatan_id", kegiatanId)
    .eq("checklist_code", code)
    .maybeSingle();

  const now = new Date().toISOString();
  const payload = {
    kegiatan_id: kegiatanId,
    checklist_code: code,
    status: "uploaded" as const,
    file_url: path,
    file_name: file.name.slice(0, 180),
    file_mime: file.type || null,
    file_size: file.size,
    uploaded_by: s.profile.id,
    uploaded_at: now,
    notes: null,
  };

  const { error: dbError } = await s.supabase
    .from("compliance_documents")
    .upsert(payload, { onConflict: "kegiatan_id,checklist_code" });

  if (dbError) return { ok: false, message: dbError.message };

  if (existing?.file_url && existing.file_url !== path) {
    await s.supabase.storage.from(BUCKET).remove([existing.file_url]);
  }

  await s.supabase.from("audit_logs").insert({
    actor: s.profile.id,
    action: "compliance.upload",
    entity: "compliance_documents",
    entity_id: existing?.id ?? null,
    detail: { checklist_code: code, file_name: file.name, size: file.size },
  });

  await notify(s.supabase, {
    roleAudience: "provinsi",
    kind: "info",
    title: "Dokumen register baru diunggah",
    body: `${file.name} siap diverifikasi untuk kegiatan terkait.`,
    href: "/verifikasi",
    entity: "compliance_documents",
  });

  revalidatePath("/dokumen");
  revalidatePath("/verifikasi");
  return { ok: true, message: `Berkas "${file.name}" berhasil diunggah.` };
}

/** Buat tautan unduh sementara (15 menit) untuk berkas dokumen. */
export async function getDocumentDownloadUrl(
  kegiatanId: string,
  code: string
): Promise<{ ok: boolean; url?: string; message?: string }> {
  const s = await getSession();
  if (!isStaffRole(s.profile.role)) return { ok: false, message: "Tidak berwenang." };

  const { data: doc } = await s.supabase
    .from("compliance_documents")
    .select("file_url, file_name")
    .eq("kegiatan_id", kegiatanId)
    .eq("checklist_code", code)
    .maybeSingle();

  if (!doc?.file_url) return { ok: false, message: "Berkas belum diunggah." };

  const { data, error } = await s.supabase.storage
    .from(BUCKET)
    .createSignedUrl(doc.file_url, 60 * 15);

  if (error || !data?.signedUrl) {
    return { ok: false, message: error?.message ?? "Gagal membuat tautan unduhan." };
  }

  return { ok: true, url: data.signedUrl };
}

/** Hapus berkas dan kosongkan status dokumen kembali ke `missing`. */
export async function deleteComplianceFile(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const s = await getSession();
  if (!isStaffRole(s.profile.role)) return { ok: false, message: "Tidak berwenang." };

  const kegiatanId = String(formData.get("kegiatan_id") ?? "");
  const code = String(formData.get("checklist_code") ?? "");

  const { data: doc } = await s.supabase
    .from("compliance_documents")
    .select("id, file_url")
    .eq("kegiatan_id", kegiatanId)
    .eq("checklist_code", code)
    .maybeSingle();

  if (!doc) return { ok: false, message: "Dokumen tidak ditemukan." };

  if (doc.file_url) {
    await s.supabase.storage.from(BUCKET).remove([doc.file_url]);
  }

  const { error } = await s.supabase
    .from("compliance_documents")
    .update({
      status: "missing",
      file_url: null,
      file_name: null,
      file_mime: null,
      file_size: null,
      uploaded_by: null,
      uploaded_at: null,
      verified_by: null,
      verified_at: null,
    })
    .eq("id", doc.id);

  if (error) return { ok: false, message: error.message };

  await s.supabase.from("audit_logs").insert({
    actor: s.profile.id,
    action: "compliance.delete",
    entity: "compliance_documents",
    entity_id: doc.id,
    detail: { checklist_code: code },
  });

  revalidatePath("/dokumen");
  return { ok: true, message: "Berkas dihapus dan status kembali ke belum ada." };
}
