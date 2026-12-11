"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin, requireStaff } from "@/lib/auth";
import type { ActionState } from "@/app/actions/diklat";

import { siapkanFolderDrive } from "@/lib/drive/siapkan";
import { daftarAnak, driveSiap, tulisCsvKeDrive } from "@/lib/drive/google";
import { tarikPesertaDariDrive } from "@/lib/drive/tarik";

const ID_FOLDER = /^[A-Za-z0-9_-]{10,}$/;
const URL_FOLDER = /^https:\/\/drive\.google\.com\/(drive\/)?folders\/([A-Za-z0-9_-]{10,})/;

/**
 * Ambil id folder dari tautan Drive yang ditempel panitia.
 *
 * Panitia biasanya menyalin URL, bukan id mentah. Menerima keduanya membuat
 * input di UI tidak perlu menjelaskan konsep "file id" ke pengguna.
 */
function idDariTautan(nilai: string) {
  const url = URL_FOLDER.exec(nilai);
  if (url) return url[2];
  if (ID_FOLDER.test(nilai)) return nilai;
  return null;
}

/**
 * Buat folder kegiatan di Drive lengkap dengan dokumen baku (aksi admin).
 *
 * Logika penyiapan ada di `lib/drive/siapkan.ts` agar bisa dipakai juga oleh
 * `createKegiatan` tanpa membuat server action kedua tanpa guard.
 */
export async function buatFolderKegiatan(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase } = await requireAdmin();
  const kegiatanId = String(fd.get("kegiatan_id") ?? "").trim();
  if (!kegiatanId) return { ok: false, message: "Kegiatan tidak dikenal." };

  const hasil = await siapkanFolderDrive(kegiatanId, supabase);

  if (hasil.ok) {
    revalidatePath(`/kegiatan/${kegiatanId}`);
    return { ok: true, message: hasil.pesan };
  }

  // Kegagalan "diam" (folder sudah ada / kredensial belum dipasang) diberi
  // pesan yang mengarahkan, bukan sekadar meneruskan teks internal.
  if (hasil.pesan.includes("sudah ada")) {
    return { ok: false, message: "Folder Drive kegiatan ini sudah ada — gunakan “Lepas tautan” lalu tautkan ulang bila perlu." };
  }
  if (hasil.pesan.includes("kredensial")) {
    return {
      ok: false,
      message:
        "Kredensial Google Drive belum dipasang di server. Buat folder manual lalu tempel tautannya, atau hubungi admin teknis untuk memasang service account.",
    };
  }
  return { ok: false, message: `Gagal membuat folder Drive: ${hasil.pesan}` };
}

/**
 * Tautkan folder Drive yang sudah dibuat panitia sendiri.
 *
 * Jalur ini tidak butuh kredensial Google, sehingga aplikasi tetap bisa
 * dipakai hari ini: panitia menyalin folder contoh, menamainya, lalu
 * menempelkan tautannya di halaman kegiatan.
 */
export async function tautkanFolderManual(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase } = await requireAdmin();
  const kegiatanId = String(fd.get("kegiatan_id") ?? "").trim();
  const tautan = String(fd.get("tautan") ?? "").trim();

  if (!kegiatanId) return { ok: false, message: "Kegiatan tidak dikenal." };
  const id = idDariTautan(tautan);
  if (!id) {
    return {
      ok: false,
      message: "Tautan folder tidak dikenal. Tempel URL folder Drive (https://drive.google.com/drive/folders/…).",
    };
  }

  const { error } = await supabase
    .from("kegiatan")
    .update({
      drive_folder_id: id,
      drive_folder_url: `https://drive.google.com/drive/folders/${id}`,
      drive_folder_manual: true,
    } as never)
    .eq("id", kegiatanId);

  if (error) return { ok: false, message: `Gagal menyimpan tautan: ${error.message}` };

  revalidatePath(`/kegiatan/${kegiatanId}`);
  return { ok: true, message: "Tautan folder Drive tersimpan." };
}

/** Hapus tautan folder (tidak menghapus apa pun di Drive). */
export async function lepasFolder(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase } = await requireAdmin();
  const kegiatanId = String(fd.get("kegiatan_id") ?? "").trim();
  if (!kegiatanId) return { ok: false, message: "Kegiatan tidak dikenal." };

  await supabase
    .from("kegiatan")
    .update({ drive_folder_id: null, drive_folder_url: null, drive_folder_manual: false } as never)
    .eq("id", kegiatanId);
  await supabase.from("kegiatan_drive_files").delete().eq("kegiatan_id", kegiatanId);

  revalidatePath(`/kegiatan/${kegiatanId}`);
  return { ok: true, message: "Tautan folder dilepas dari sistem (isi Drive tidak dihapus)." };
}

/**
 * Buat tautan tugas yang mengarahkan penginput LANGSUNG ke folder Drive.
 *
 * Tugas jenis ini tidak memakai token halaman input nilai: penginput membuka
 * folder kegiatan, mengisi spreadsheet di sana, lalu panitia menekan
 * “Tarik data” untuk memasukkannya ke sistem. Catatan tugas tetap disimpan
 * agar jejak siapa yang diberi akses tidak hilang.
 */
export async function buatTugasDrive(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase, profile } = await requireStaff();
  const kegiatanId = String(fd.get("kegiatan_id") ?? "").trim();
  const nama = String(fd.get("assignee_name") ?? "").trim();
  const jenis = String(fd.get("jenis") ?? "peserta");

  if (!kegiatanId) return { ok: false, message: "Kegiatan tidak dikenal." };
  if (nama.length < 2) return { ok: false, message: "Nama penginput wajib diisi." };

  const { data: keg } = await supabase
    .from("kegiatan")
    .select("drive_folder_id, drive_folder_url")
    .eq("id", kegiatanId)
    .maybeSingle();

  if (!keg?.drive_folder_url) {
    return { ok: false, message: "Folder Drive kegiatan belum ditautkan." };
  }

  const { error } = await supabase.from("assessment_tasks").insert({
    kegiatan_id: kegiatanId,
    assignee_name: nama,
    assignee_phone: String(fd.get("assignee_phone") ?? "").trim() || null,
    // Token acak tetap dibuat (kolomnya wajib & unik) tetapi tidak pernah
    // dibagikan: aksesnya lewat tautan Drive, bukan halaman input nilai.
    scope: "drive",
    token_hash: `${Date.now()}-${Math.random().toString(36).slice(2)}${Math.random().toString(36).slice(2)}`,
    notes: `Drive · ${jenis} · ${keg.drive_folder_url}`,
    created_by: profile.id,
  } as never);

  if (error) return { ok: false, message: `Gagal mencatat tugas: ${error.message}` };

  revalidatePath(`/kegiatan/${kegiatanId}`);
  return { ok: true, message: `Akses Drive dicatat untuk ${nama}. Bagikan tautan folder kegiatan.` };
}

/**
 * Tarik data peserta dari spreadsheet di Drive ke sistem (aksi admin).
 *
 * Panitia mengisi tabel peserta di Drive, menekan tombol ini, dan sistem
 * membaca berkasnya. Logikanya ada di `lib/drive/tarik.ts` agar endpoint cron
 * memakai jalur yang sama.
 */
export async function tarikPesertaDrive(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase } = await requireAdmin();
  const kegiatanId = String(fd.get("kegiatan_id") ?? "").trim();
  const fileId = String(fd.get("file_id") ?? "").trim();
  if (!kegiatanId || !fileId) return { ok: false, message: "Kegiatan atau file Drive tidak dikenal." };

  const hasil = await tarikPesertaDariDrive(kegiatanId, supabase, { fileId });
  if (hasil.ok) revalidatePath(`/kegiatan/${kegiatanId}`);
  return { ok: hasil.ok, message: hasil.pesan };
}

/**
 * Cermin daftar peserta ke Drive sebagai CSV.
 *
 * Menulis ulang file `peserta-sistem.csv` di subfolder ADM sehingga panitia
 * yang membuka Drive melihat data yang sama dengan sistem, tanpa harus
 * menekan ekspor mana pun.
 */
export async function cerminPesertaDrive(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase } = await requireAdmin();
  const kegiatanId = String(fd.get("kegiatan_id") ?? "").trim();
  if (!kegiatanId) return { ok: false, message: "Kegiatan tidak dikenal." };
  if (!driveSiap()) {
    return { ok: false, message: "Kredensial Google Drive belum dipasang; cermin ke Drive belum bisa ditulis." };
  }

  const { data: keg } = await supabase
    .from("kegiatan")
    .select("drive_folder_id")
    .eq("id", kegiatanId)
    .maybeSingle();
  if (!keg?.drive_folder_id) return { ok: false, message: "Folder Drive kegiatan belum ditautkan." };

  // Subfolder ADM: cari berdasarkan nama, buat bila tidak ada.
  const sub = await daftarAnak(keg.drive_folder_id);
  const adm = sub.find((f) => f.mimeType === "application/vnd.google-apps.folder" && /adm/i.test(f.name));
  const induk = adm?.id ?? keg.drive_folder_id;

  const { data: regs } = await supabase
    .from("registrations")
    .select("reg_no, full_name, nik, gender, phone, email, institution, status")
    .eq("kegiatan_id", kegiatanId)
    .order("reg_no");

  const sel = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const csv = [
    ["NO REG", "NAMA", "NIK", "L/P", "HP", "EMAIL", "INSTANSI", "STATUS"].join(","),
    ...((regs ?? []) as unknown as Record<string, unknown>[]).map((r) =>
      [r.reg_no, r.full_name, r.nik, r.gender, r.phone, r.email, r.institution, r.status].map(sel).join(",")
    ),
  ].join("\r\n");

  const { data: ada } = await supabase
    .from("kegiatan_drive_files")
    .select("file_id")
    .eq("kegiatan_id", kegiatanId)
    .eq("kunci", "peserta_sistem")
    .maybeSingle();

  const hasil = await tulisCsvKeDrive({
    fileId: ada?.file_id ?? null,
    nama: "peserta-sistem.csv",
    indukId: induk,
    csv: "\uFEFF" + csv,
  });

  await supabase.from("kegiatan_drive_files").upsert(
    {
      kegiatan_id: kegiatanId,
      kunci: "peserta_sistem",
      nama: "peserta-sistem.csv",
      subfolder: "adm",
      file_id: hasil.id,
      web_view_link: hasil.webViewLink ?? null,
    } as never,
    { onConflict: "kegiatan_id,kunci" }
  );

  revalidatePath(`/kegiatan/${kegiatanId}`);
  return { ok: true, message: `Cermin peserta ditulis ke Drive (${(regs ?? []).length} baris).` };
}
