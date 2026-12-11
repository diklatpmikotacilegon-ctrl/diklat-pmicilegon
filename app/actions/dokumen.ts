"use server";

import { revalidatePath } from "next/cache";
import { getSession, isStaffRole } from "@/lib/auth";
import { createStorageClient } from "@/lib/supabase/storage";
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
 * Siapkan unggahan berkas dokumen register.
 *
 * Peramban mengunggah berkas LANGSUNG ke Supabase Storage memakai signed
 * upload URL, bukan lewat Server Action. Alasannya: body Server Action dibatasi
 * oleh framework, dan berkas 20 MB tidak akan pernah sampai ke server. Dengan
 * jalur ini batas unggah hanya ditentukan bucket (20 MB).
 *
 * Fungsi ini hanya memvalidasi hak akses + jenis/ukuran berkas, lalu
 * mengembalikan path tujuan dan token unggah.
 */
export async function prepareComplianceUpload(input: {
  kegiatanId: string;
  code: string;
  fileName: string;
  fileSize: number;
  fileType: string;
}): Promise<
  | { ok: true; path: string; token: string; url: string }
  | { ok: false; message: string }
> {
  const s = await getSession();
  if (!isStaffRole(s.profile.role)) return { ok: false, message: "Tidak berwenang." };

  const { kegiatanId, code, fileName, fileSize, fileType } = input;
  if (!kegiatanId || !code) return { ok: false, message: "Data kegiatan/dokumen tidak lengkap." };
  if (!fileSize) return { ok: false, message: "Berkas kosong atau tidak terbaca." };
  if (fileSize > MAX_SIZE) return { ok: false, message: "Ukuran berkas melebihi 20 MB." };
  if (fileType && !ALLOWED_MIME.has(fileType)) {
    return { ok: false, message: "Format berkas tidak didukung. Gunakan PDF, Word, Excel, atau gambar." };
  }

  const ext = extensionOf(fileName);
  const path = `${kegiatanId}/${code}/${Date.now()}-${slugify(fileName)}.${ext}`;

  const storage = await createStorageClient();
  const { data, error } = await storage.storage.from(BUCKET).createSignedUploadUrl(path);

  if (error || !data) {
    return { ok: false, message: `Gagal menyiapkan unggahan: ${error?.message ?? "tanpa keterangan"}` };
  }

  return { ok: true, path: data.path, token: data.token, url: data.signedUrl };
}

/** Catat berkas yang sudah terunggah langsung ke Storage ke tabel dokumen. */
export async function finalizeComplianceUpload(input: {
  kegiatanId: string;
  code: string;
  path: string;
  fileName: string;
  fileSize: number;
  fileType: string;
}): Promise<ActionState> {
  const s = await getSession();
  if (!isStaffRole(s.profile.role)) return { ok: false, message: "Tidak berwenang." };

  const { kegiatanId, code, path, fileName, fileSize, fileType } = input;
  if (!kegiatanId || !code || !path) return { ok: false, message: "Data unggahan tidak lengkap." };

  // Hanya izinkan path yang memang milik kegiatan ini agar sesi tidak bisa
  // dikaburkan untuk menulis path kegiatan lain.
  if (!path.startsWith(`${kegiatanId}/${code}/`)) {
    return { ok: false, message: "Path unggahan tidak sesuai." };
  }

  const { data: existing } = await s.supabase
    .from("compliance_documents")
    .select("file_url, id")
    .eq("kegiatan_id", kegiatanId)
    .eq("checklist_code", code)
    .maybeSingle();

  const payload = {
    kegiatan_id: kegiatanId,
    checklist_code: code,
    status: "uploaded" as const,
    file_url: path,
    file_name: fileName.slice(0, 180),
    file_mime: fileType || null,
    file_size: fileSize,
    uploaded_by: s.profile.id,
    uploaded_at: new Date().toISOString(),
    notes: null,
  };

  const { error: dbError } = await s.supabase
    .from("compliance_documents")
    .upsert(payload, { onConflict: "kegiatan_id,checklist_code" });

  if (dbError) {
    // Jangan tinggalkan berkas yatim bila pencatatan gagal.
    await s.supabase.storage.from(BUCKET).remove([path]);
    return { ok: false, message: `Berkas terunggah tetapi gagal dicatat: ${dbError.message}` };
  }

  if (existing?.file_url && existing.file_url !== path) {
    await s.supabase.storage.from(BUCKET).remove([existing.file_url]);
  }

  await s.supabase.from("audit_logs").insert({
    actor: s.profile.id,
    action: "compliance.upload",
    entity: "compliance_documents",
    entity_id: existing?.id ?? null,
    detail: { checklist_code: code, file_name: fileName, size: fileSize },
  });

  await notify(s.supabase, {
    roleAudience: "provinsi",
    kind: "info",
    title: "Dokumen register baru diunggah",
    body: `${fileName} siap diverifikasi untuk kegiatan terkait.`,
    href: "/verifikasi",
    entity: "compliance_documents",
  });

  revalidatePath("/dokumen");
  revalidatePath("/verifikasi");
  return { ok: true, message: `Berkas "${fileName}" berhasil diunggah.` };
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
