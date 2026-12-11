/**
 * Kolom worksheet input nilai — mengikuti susunan sel template di Google Drive.
 *
 * Prinsip: penginput melihat SATU tabel per lembar (seperti Excel), bukan
 * deretan form. Baris = peserta (atau tanggal/aspek), kolom = apa yang diisi.
 * Setiap sel yang diisi akan disimpan sebagai satu baris tabel nilai, sehingga
 * rekap, Nilai Akhir, dan tabulasi tetap berjalan tanpa perubahan.
 *
 * Template acuan (folder Drive PMI Kota Cilegon):
 *  - Rekap KAP.xlsx                  → sheet "KAP"     (tanggal × P/S/K + Sub Total)
 *  - Template Perhitungan skala sikap → 5 indikator per tanggal + Total
 *  - Template Rekap Nilai.xlsx        → PRE TEST / POST TEST / TES MATERI / SIMULASI
 *  - Tabulasi Perhitungan Evaluasi Harian → Hari pertama/kedua (5 butir + 13 indikator)
 *  - Tabulasi Perhitungan Evaluasi Akhir  → 10 butir
 */

export type JenisWorksheet =
  | "kap"
  | "sikap"
  | "pretest"
  | "posttest"
  | "harian"
  | "simulasi"
  | "akhir"
  | "harian_umum"
  | "harian_pelatih";

/** Jenis yang disimpan ke tabel `evaluations` (butir berskala 1–4). */
export function jenisEvaluasi(jenis: JenisWorksheet) {
  return jenis === "harian_umum" || jenis === "harian_pelatih" || jenis === "akhir";
}

export const JUDUL_WORKSHEET: Record<JenisWorksheet, string> = {
  kap: "DAFTAR PERKEMBANGAN KAP",
  harian_umum: "EVALUASI HARIAN — UMUM",
  harian_pelatih: "EVALUASI HARIAN — FASILITATOR",
  sikap: "NILAI SIKAP HARIAN",
  pretest: "PRE TEST",
  posttest: "POST TEST",
  harian: "ANALISIS TES HARIAN",
  simulasi: "NILAI SIMULASI",
  akhir: "TABULASI EVALUASI",
};

export const KETERANGAN_WORKSHEET: Record<JenisWorksheet, string> = {
  kap: "Satu baris per peserta, satu kolom per tanggal. Isi Pengetahuan, Sikap, dan Keterampilan pada kolom tanggal yang sama.",
  harian_umum:
    "Lima butir sheet \"Hari pertama/kedua\" pada Tabulasi Perhitungan Evaluasi Harian: keadaan hari ini, pelayanan panitia, fasilitas, keefisienan waktu, pemahaman materi. Skor 4–1; jumlah dan persentase dihitung otomatis.",
  harian_pelatih:
    "Tiga belas indikator fasilitator (Penguasaan Materi … Kerjasama Antar Tim Pengajar). Satu baris per fasilitator; kolom Kesimpulan dihitung otomatis.",
  sikap: "Lima indikator per tanggal. Kolom Total dihitung otomatis (rata-rata, seperti template).",
  pretest: "Nilai pre test satu kolom — sama seperti kolom PRE TEST pada sheet Nilai Akhir.",
  posttest: "Nilai post test satu kolom — dipakai untuk persentase kenaikan Pre & Post Test.",
  harian: "Satu baris per peserta: skor 1–4 per kolom materi, SKOR dan N dihitung otomatis, KET = REMIDI bila di bawah SMK.",
  simulasi: "Simulasi praktik: nilai 0–100 (atau skor 1–4) per simulasi.",
  akhir: "Skor 1–4 setiap butir. Persentase Sangat Baik/Baik/Cukup/Buruk dan Kesimpulan mengikuti sheet Tabulasi.",
};

/** Skala baku evaluasi: 4 = Sangat Baik … 1 = Buruk. */
export const SKALA_EVALUASI = [
  { nilai: 4, label: "Sangat Baik", singkat: "SB" },
  { nilai: 3, label: "Baik", singkat: "B" },
  { nilai: 2, label: "Cukup", singkat: "C" },
  { nilai: 1, label: "Buruk", singkat: "K" },
] as const;

/**
 * Baca satu sel jadi skor. Menerima angka ("3") maupun singkatan template
 * ("SB", "B", "C", "K"), karena panitia biasanya mengetik singkatan.
 */
export function skorSel(sel: string | null | undefined): number | null {
  if (sel === null || sel === undefined) return null;
  const bersih = String(sel).trim();
  if (!bersih) return null;

  const angka = Number(bersih.replace(",", "."));
  if (!Number.isNaN(angka) && /^-?\d+([.,]\d+)?$/.test(bersih)) return angka;

  const kode = bersih.toUpperCase();
  if (kode === "SB" || kode.startsWith("SANGAT")) return 4;
  if (kode === "B" || kode === "BAIK") return 3;
  if (kode === "C" || kode === "CUKUP") return 2;
  if (kode === "K" || kode === "BURUK" || kode === "KURANG") return 1;
  return null;
}

/** Simbol kolom spreadsheet: 0 → A, 25 → Z, 26 → AA. */
export function kolomExcel(index: number) {
  let n = index + 1;
  let hasil = "";
  while (n > 0) {
    const sisa = (n - 1) % 26;
    hasil = String.fromCharCode(65 + sisa) + hasil;
    n = Math.floor((n - 1) / 26);
  }
  return hasil;
}

/**
 * Tanggal template: "12/08" seperti kode materi di template.
 *
 * Sengaja memakai aritmetika UTC atas komponen tanggal, bukan Date lokal:
 * sandbox/server berjalan di UTC sehingga `new Date("2026-12-12T00:00+07")
 * .getDate()` akan mundur sehari. Tanggal di sini adalah tanggal kalender WIB,
 * jadi komponennya dibaca apa adanya.
 */
export function tanggalPendek(iso: string) {
  const cocok = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!cocok) return iso;
  return `${cocok[3]}/${cocok[2]}`;
}

/** Geser tanggal ISO (YYYY-MM-DD) sebanyak n hari tanpa terpengaruh zona waktu. */
export function geserTanggal(iso: string, hari: number) {
  const cocok = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!cocok) return iso;
  const d = new Date(Date.UTC(Number(cocok[1]), Number(cocok[2]) - 1, Number(cocok[3]) + hari));
  return d.toISOString().slice(0, 10);
}

/** Rentang tanggal yang muncul di template: awal kegiatan s/d hari ini. */
export function rentangTanggal(mulai: string | null, jumlah = 21) {
  const awal = mulai ? mulai.slice(0, 10) : hariIniWib();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(awal)) return [];
  return Array.from({ length: jumlah }, (_, i) => geserTanggal(awal, i));
}

/** Tanggal hari ini menurut WIB (bukan UTC server). */
export function hariIniWib() {
  const wib = new Date(Date.now() + 7 * 3600 * 1000);
  return wib.toISOString().slice(0, 10);
}

/** Rentang tanggal untuk header kolom: hanya tanggal yang punya data + hari ini. */
export function tanggalKolom(mulai: string | null, dipakai: string[], jumlah = 14) {
  const dasar = rentangTanggal(mulai, jumlah);
  const ada = new Set(dipakai);
  const hasil = dasar.map((t, i) => {
    // Hari pertama selalu ditampilkan supaya penginput tahu harus mengisi apa.
    if (i === 0) return t;
    return ada.has(t) ? t : null;
  });
  const kompak = hasil.filter((t): t is string => Boolean(t));
  const hariIni = hariIniWib();
  if (!kompak.includes(hariIni)) kompak.push(hariIni);
  return Array.from(new Set(kompak)).sort();
}
