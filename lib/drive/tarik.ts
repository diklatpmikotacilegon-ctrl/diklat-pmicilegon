import "server-only";

/**
 * Inti "input di Drive → sistem" untuk data peserta.
 *
 * Dipakai dua jalur:
 *   1. server action `tarikPesertaDrive` (admin menekan tombol per kegiatan);
 *   2. endpoint cron `/api/drive/sinkron` (menyapu semua kegiatan aktif).
 *
 * Berkas sengaja bukan `"use server"` agar tidak bisa dipanggil langsung dari
 * browser; klien Supabase yang sudah terautentikasi/berwenang dioper masuk.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import {
  driveSiap,
  eksporCsv,
  eksporCsvPublik,
  infoFile,
  unduhFile,
} from "@/lib/drive/google";
import { bacaCsv, bacaXlsx, cariHeader } from "@/lib/drive/xlsx";

export type HasilTarik = { ok: boolean; pesan: string; baru?: number; ubah?: number };

// Kolom jenis kelamin ditulis berbeda-beda antar template: "L/P", "JK",
// atau "Jenis Kelamin". Salah satunya cukup; yang lain tetap dikenali.
const KUNCI = ["nama", "nik", "hp", "email", "instansi", "alamat", "lahir", "l/p", "kelamin", "jk"];

/** Pilih berkas sumber: yang ditandai `tabel_peserta`, atau spreadsheet pertama. */
export async function pilihBerkasPeserta(
  kegiatanId: string,
  supabase: SupabaseClient
): Promise<{ fileId: string; nama: string } | null> {
  const { data } = await supabase
    .from("kegiatan_drive_files")
    .select("kunci, nama, file_id")
    .eq("kegiatan_id", kegiatanId);

  const baris = (data ?? []) as { kunci: string; nama: string; file_id: string | null }[];
  const khusus = baris.find((b) => b.kunci === "tabel_peserta" && b.file_id);
  if (khusus?.file_id) return { fileId: khusus.file_id, nama: khusus.nama };
  const lain = baris.find((b) => b.file_id && /xlsx|xls|csv|peserta/i.test(b.nama));
  return lain?.file_id ? { fileId: lain.file_id, nama: lain.nama } : null;
}

export async function tarikPesertaDariDrive(
  kegiatanId: string,
  supabase: SupabaseClient,
  opts: { fileId?: string; hanyaTabelBaku?: boolean } = {}
): Promise<HasilTarik> {
  let fileId = opts.fileId ?? "";
  let namaBerkas = "Spreadsheet";

  if (!fileId) {
    const pilihan = await pilihBerkasPeserta(kegiatanId, supabase);
    if (!pilihan) {
      return {
        ok: false,
        pesan: opts.hanyaTabelBaku
          ? "Belum ada tabel peserta di folder Drive."
          : "Pilih dulu berkas spreadsheet yang berisi tabel peserta.",
      };
    }
    fileId = pilihan.fileId;
    namaBerkas = pilihan.nama;
  }

  // Dua jenis berkas harus dilayani:
  //  - Google Sheets asli  → diekspor CSV oleh Drive (unduh mentah akan gagal);
  //  - .xlsx hasil unggahan → diunduh apa adanya lalu dibaca container ZIP-nya.
  let lembar: { nama: string; baris: string[][] }[];
  try {
    if (driveSiap()) {
      const meta = await infoFile(fileId);
      if (meta.mimeType === "application/vnd.google-apps.spreadsheet") {
        const teks = await eksporCsv(fileId);
        lembar = [{ nama: meta.name, baris: bacaCsv(teks) }];
      } else {
        lembar = bacaXlsx(await unduhFile(fileId));
      }
    } else {
      // Tanpa kredensial: hanya Sheets yang dibagikan publik yang bisa dibaca.
      lembar = [{ nama: "Spreadsheet", baris: bacaCsv(await eksporCsvPublik(fileId)) }];
    }
  } catch (e) {
    return { ok: false, pesan: e instanceof Error ? e.message : "Gagal membaca file Drive." };
  }

  const pilih = lembar.find((l) => cariHeader(l.baris, KUNCI) !== null);
  if (!pilih) {
    return {
      ok: false,
      pesan:
        "Tabel peserta tidak ditemukan. Pastikan ada baris header berisi kolom NAMA (dan sebaiknya NIK/HP) di spreadsheet.",
    };
  }
  const header = cariHeader(pilih.baris, KUNCI)!;
  const ambil = (baris: string[], kunci: string) => {
    const j = header.kolom[kunci];
    return j !== undefined ? (baris[j] ?? "").trim() : "";
  };

  // Spreadsheet memperlakukan "0812…" dan NIK sebagai angka, sehingga nol di
  // depan hilang dan NIK bisa berubah jadi notasi ilmiah. Rapikan di sini agar
  // nomor HP tetap bisa dihubungi dan NIK tetap 16 digit.
  const rapikanHp = (v: string) => {
    const digit = v.replace(/[^0-9+]/g, "");
    if (!digit) return null;
    if (digit.startsWith("+62")) return "0" + digit.slice(3);
    if (digit.startsWith("62")) return "0" + digit.slice(2);
    if (/^8\d{7,12}$/.test(digit)) return "0" + digit;
    return digit;
  };
  const rapikanNik = (v: string) => {
    const digit = v.replace(/\D/g, "");
    // Notasi ilmiah (3.67101010101000E+15) tidak bisa dipulihkan. Nilai
    // seperti itu dipakai hanya bila tidak mengandung "E": lebih baik
    // mencocokkan lewat nama daripada menimpa peserta yang salah.
    if (!digit || /e\+/i.test(v)) return null;
    return digit;
  };

  const dataBaris = pilih.baris.slice(header.indeks + 1).filter((b) => ambil(b, "nama").length >= 2);
  if (dataBaris.length === 0) {
    return { ok: false, pesan: `Lembar “${pilih.nama}” tidak memuat satu pun peserta.` };
  }

  const { data: lama } = await supabase
    .from("registrations")
    .select("id, reg_no, full_name, nik")
    .eq("kegiatan_id", kegiatanId);
  const daftarLama = (lama ?? []) as unknown as { id: string; reg_no: string | null; full_name: string; nik: string | null }[];
  const perNik = new Map(daftarLama.filter((r) => r.nik).map((r) => [r.nik!, r]));
  const perNama = new Map(daftarLama.map((r) => [r.full_name.trim().toLowerCase(), r]));

  let baru = 0;
  let ubah = 0;
  let nomor = daftarLama.reduce((a, r) => Math.max(a, Number(r.reg_no?.replace(/\D/g, "") ?? 0)), 0);

  for (const b of dataBaris) {
    const nama = ambil(b, "nama");
    const nik = rapikanNik(ambil(b, "nik"));
    const cocok = (nik ? perNik.get(nik) : undefined) ?? perNama.get(nama.toLowerCase());
    const kelamin = ambil(b, "l/p") || ambil(b, "kelamin") || ambil(b, "jk");
    const gender = /^(p|perempuan|wanita|f)$/i.test(kelamin) ? "P" : /^(l|laki|pria|m)$/i.test(kelamin) ? "L" : null;

    const isian = {
      full_name: nama,
      nik,
      gender,
      phone: rapikanHp(ambil(b, "hp")),
      email: ambil(b, "email") || null,
      institution: ambil(b, "instansi") || null,
      address: ambil(b, "alamat") || null,
    } as never;

    if (cocok) {
      const { error } = await supabase.from("registrations").update(isian).eq("id", cocok.id);
      if (!error) ubah++;
    } else {
      nomor++;
      const { error } = await supabase.from("registrations").insert({
        ...(isian as object),
        kegiatan_id: kegiatanId,
        reg_no: String(nomor).padStart(3, "0"),
        status: "pending",
      } as never);
      if (!error) baru++;
    }
  }

  return {
    ok: true,
    baru,
    ubah,
    pesan: `${namaBerkas}: ${baru} peserta baru, ${ubah} diperbarui.`,
  };
}

