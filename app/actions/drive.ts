"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin, requireStaff } from "@/lib/auth";
import type { ActionState } from "@/app/actions/diklat";
import { DRIVE_INDUK, DOKUMEN_BAKU, SUBFOLDER, namaFolderKegiatan } from "@/lib/drive/baku";
import { bagikanFolder, buatFolder, driveSiap, salinFile } from "@/lib/drive/google";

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
 * Buat folder kegiatan di Drive lengkap dengan dokumen baku.
 *
 * Alur:
 *   1. buat folder `<nama kegiatan> (<kode> · <tahun>)` di folder DATA;
 *   2. buat tiga subfolder baku (ADM, TRANSKIP NILAI, LAPORAN);
 *   3. salin setiap dokumen baku ke subfolder yang sesuai;
 *   4. simpan id/tautan folder + daftar file ke database.
 *
 * Bila kredensial Google belum dipasang, fungsi berhenti dengan pesan jelas
 * (bukan error 500) sehingga panitia tahu harus menempuh jalur manual.
 */
export async function buatFolderKegiatan(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase } = await requireAdmin();
  const kegiatanId = String(fd.get("kegiatan_id") ?? "").trim();
  if (!kegiatanId) return { ok: false, message: "Kegiatan tidak dikenal." };

  const { data: keg } = await supabase
    .from("kegiatan")
    .select("id, name, code, start_date, drive_folder_id, drive_folder_manual")
    .eq("id", kegiatanId)
    .maybeSingle();

  if (!keg) return { ok: false, message: "Kegiatan tidak ditemukan." };
  if (keg.drive_folder_id) {
    return { ok: false, message: "Folder Drive kegiatan ini sudah ada — gunakan “Perbarui tautan” bila perlu." };
  }
  if (!driveSiap()) {
    return {
      ok: false,
      message:
        "Kredensial Google Drive belum dipasang di server. Buat folder manual lalu tempel tautannya, atau hubungi admin teknis untuk memasang service account.",
    };
  }

  const tahun = keg.start_date ? String(keg.start_date).slice(0, 4) : null;
  const namaFolder = namaFolderKegiatan(keg.name, keg.code, tahun);

  try {
    const folder = await buatFolder(namaFolder, DRIVE_INDUK.data);

    const idSub: Record<string, string> = {};
    for (const sub of SUBFOLDER) {
      const f = await buatFolder(sub.nama, folder.id);
      idSub[sub.key] = f.id;
    }

    // Salin dokumen baku. Kegagalan satu dokumen tidak membatalkan semuanya —
    // dicatat agar panitia bisa menyalin manual dokumen yang gagal saja.
    const gagal: string[] = [];
    const tersalin: {
      kegiatan_id: string;
      kunci: string;
      nama: string;
      subfolder: string;
      file_id: string;
      web_view_link: string | null;
    }[] = [];

    for (const dok of DOKUMEN_BAKU) {
      if (!dok.fileId) continue;
      try {
        const hasil = await salinFile(dok.fileId, idSub[dok.subfolder], dok.nama);
        tersalin.push({
          kegiatan_id: kegiatanId,
          kunci: dok.key,
          nama: dok.nama,
          subfolder: dok.subfolder,
          file_id: hasil.id,
          web_view_link: hasil.webViewLink ?? null,
        });
      } catch (e) {
        gagal.push(`${dok.nama}${e instanceof Error ? ` (${e.message.slice(0, 80)})` : ""}`);
      }
    }

    if (tersalin.length) {
      const { error } = await supabase.from("kegiatan_drive_files").upsert(tersalin as never, {
        onConflict: "kegiatan_id,kunci",
      });
      if (error) gagal.push(`catatan database: ${error.message}`);
    }

    // Folder dibagikan "siapa pun yang punya tautan" (baca) agar penginput
    // tanpa akun bisa membuka; naikkan ke writer lewat UI bila perlu.
    await bagikanFolder(folder.id, { publik: true, peran: "reader" }).catch(() => null);

    await supabase
      .from("kegiatan")
      .update({
        drive_folder_id: folder.id,
        drive_folder_url: folder.webViewLink ?? `https://drive.google.com/drive/folders/${folder.id}`,
        drive_folder_manual: false,
      } as never)
      .eq("id", kegiatanId);

    revalidatePath(`/kegiatan/${kegiatanId}`);
    const catatan = gagal.length ? ` ${gagal.length} dokumen gagal disalin: ${gagal[0]}` : "";
    return {
      ok: true,
      message: `Folder Drive dibuat: ${tersalin.length} dokumen tersalin ke ${SUBFOLDER.length} subfolder.${catatan}`,
    };
  } catch (e) {
    return {
      ok: false,
      message: `Gagal membuat folder Drive: ${e instanceof Error ? e.message : "tidak diketahui"}`,
    };
  }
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
