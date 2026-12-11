import "server-only";

/**
 * Penyiapan folder Drive untuk satu kegiatan.
 *
 * Fungsi ini sengaja diletakkan di luar berkas `"use server"` supaya TIDAK
 * bisa dipanggil langsung dari browser: ia menerima `SupabaseClient` dari
 * pemanggil yang sudah memverifikasi hak akses. Dipakai oleh
 * `buatFolderKegiatan` (aksi admin) dan `createKegiatan` (otomatis setelah
 * kegiatan baru tersimpan).
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { DRIVE_INDUK, DOKUMEN_BAKU, SUBFOLDER, namaFolderKegiatan } from "@/lib/drive/baku";
import { bagikanFolder, buatFolder, driveSiap, salinFile } from "@/lib/drive/google";

export type HasilSiapkan =
  | { ok: true; pesan: string; folderId: string; jumlahDokumen: number }
  | { ok: false; pesan: string; diam?: boolean };

export async function siapkanFolderDrive(
  kegiatanId: string,
  supabase: SupabaseClient
): Promise<HasilSiapkan> {
  const { data: keg } = await supabase
    .from("kegiatan")
    .select("id, name, code, start_date, drive_folder_id")
    .eq("id", kegiatanId)
    .maybeSingle();

  if (!keg) return { ok: false, pesan: "Kegiatan tidak ditemukan." };
  const k = keg as unknown as { name: string; code: string | null; start_date: string | null; drive_folder_id: string | null };
  if (k.drive_folder_id) return { ok: false, pesan: "Folder Drive kegiatan ini sudah ada.", diam: true };
  if (!driveSiap()) {
    return {
      ok: false,
      pesan: "kredensial Google Drive belum dipasang di server.",
      diam: true,
    };
  }

  const tahun = k.start_date ? String(k.start_date).slice(0, 4) : null;
  const namaFolder = namaFolderKegiatan(k.name, k.code ?? "KEG", tahun);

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

    const catatan = gagal.length ? ` ${gagal.length} dokumen gagal disalin: ${gagal[0]}` : "";
    return {
      ok: true,
      folderId: folder.id,
      jumlahDokumen: tersalin.length,
      pesan: `Folder Drive dibuat: ${tersalin.length} dokumen tersalin ke ${SUBFOLDER.length} subfolder.${catatan}`,
    };
  } catch (e) {
    return {
      ok: false,
      pesan: `Gagal membuat folder Drive: ${e instanceof Error ? e.message : "tidak diketahui"}`,
    };
  }
}
