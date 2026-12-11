/**
 * Peta folder & dokumen baku di Google Drive PMI Kota Cilegon.
 *
 * Sumbernya adalah folder Drive `DATA` (id `1S51uqi_iMlb6EXOSbdEmxKcEZwkJYMk0`):
 *  - DATA/                      → 9 dokumen baku lintas kegiatan
 *  - DATA/DIKLAT UNIVAL 2026/   → contoh kegiatan: ADM/, LAPORAN/, TRANSKIP NILAI/
 *
 * Semua id di bawah adalah id NYATA dari Drive, bukan karangan, sehingga
 * penyalinan template akan bekerja apa adanya begitu kredensial terpasang.
 * Bila panitia memindahkan folder, cukup perbarui nilai di sini.
 */

/** Folder induk tempat semua folder kegiatan dibuat. */
export const DRIVE_INDUK = {
  /** Folder "DATA" — berisi dokumen baku. */
  data: "1S51uqi_iMlb6EXOSbdEmxKcEZwkJYMk0",
  /** Folder "PELATIHAN PMI CILEGON APP" — induk DATA. */
  app: "1bPwkXdwGk3vnZYxXNtEn0jo8X_vTIHAL",
} as const;

export type SubfolderKegiatan = "adm" | "laporan" | "transkip";

/**
 * Subfolder yang dibuat di setiap folder kegiatan. Urutannya menentukan
 * urutan tampil di halaman kegiatan.
 */
export const SUBFOLDER: { key: SubfolderKegiatan; nama: string; keterangan: string }[] = [
  {
    key: "adm",
    nama: "ADM",
    keterangan: "Biodata peserta & fasilitator, KAK, jadwal, surat kelengkapan, katalog, info kit.",
  },
  {
    key: "transkip",
    nama: "TRANSKIP NILAI",
    keterangan: "Tabulasi evaluasi harian/akhir, rekap KAP, skala sikap, SMK, rekap nilai, transkip.",
  },
  {
    key: "laporan",
    nama: "LAPORAN",
    keterangan: "Laporan panitia dan laporan pelatih (docx).",
  },
];

export type DokumenBaku = {
  /** Kunci pendek untuk dipakai di kode & UI. */
  key: string;
  nama: string;
  /** Id file di Drive; null untuk dokumen yang perlu dibuat baru (bukan salinan). */
  fileId: string | null;
  /** Disalin ke subfolder mana di folder kegiatan. */
  subfolder: SubfolderKegiatan;
  keterangan: string;
  /**
   * Dokumen "sumber" yang tidak disalin mentah: isinya dibaca sistem lalu
   * dipakai sebagai format lembar kerja (mis. Tabulasi Perhitungan Evaluasi).
   */
  formatKerja?: boolean;
};

/**
 * Dokumen baku yang disalin ke tiap folder kegiatan, mengikuti isi folder
 * contoh `DIKLAT UNIVAL 2026` di Drive.
 */
export const DOKUMEN_BAKU: DokumenBaku[] = [
  // --- ADM ---
  {
    key: "biodata_fasil",
    nama: "biodata fasil.docx",
    fileId: "1dSW0UTuasY4thArZubWpMSD9irQpIz_1",
    subfolder: "adm",
    keterangan: "Formulir biodata fasilitator/pelatih.",
  },
  {
    key: "biodata_peserta",
    nama: "Biodata Peserta.docx",
    fileId: "12wT900m9Jg3ygH3jEqEhNemqXXp6nr8X",
    subfolder: "adm",
    keterangan: "Formulir biodata peserta pelatihan.",
  },
  {
    key: "wawancara",
    nama: "FORM WAWANCARA CALON ANGGOTA.docx",
    fileId: "1TyeHyMRZzLt7jvjB7tUBk7fYb2hTvKdP",
    subfolder: "adm",
    keterangan: "Lembar wawancara seleksi calon anggota.",
  },
  {
    key: "info_kit",
    nama: "info kit.docx",
    fileId: "1fBswBPUUiTwil17vQaKObCXph-hQb-6u",
    subfolder: "adm",
    keterangan: "Informasi perlengkapan dan ketentuan peserta.",
  },
  {
    key: "jadwal",
    nama: "Jadwal Diklat.xlsx",
    fileId: "17sKkEetit5g0mWLguI25OBaZA8G81T8U",
    subfolder: "adm",
    keterangan: "Susunan jadwal harian diklat.",
  },
  {
    key: "katalog",
    nama: "Katalog Pelatihan.docx",
    fileId: "1FJylG58chLbFu_1WECAfvZ8rBb8oNbxV",
    subfolder: "adm",
    keterangan: "Katalog jenis pelatihan PMI.",
  },
  {
    key: "kak",
    nama: "kerangka acuan DIKLAT Dasar KSR.doc",
    fileId: "18EP7NMUfuPbl7UIz3xTDYNJ_BGsF41S9",
    subfolder: "adm",
    keterangan: "Kerangka acuan (KAK) kegiatan diklat.",
  },
  {
    key: "surat_persyaratan",
    nama: "SURAT KELENGKAPAN PERSYARATAN.docx",
    fileId: "1VhQLGRCAIUhHUYO2QKZha6fKoOncPZI1",
    subfolder: "adm",
    keterangan: "Daftar kelengkapan persyaratan peserta.",
  },
  {
    key: "surat_register",
    nama: "Surat Pengatar Permohonan Register dan Kelengkapan Dokument.docx",
    fileId: "1qlTe_ndDokTtV266U1Ote066njLT9KjY",
    subfolder: "adm",
    keterangan: "Surat pengantar permohonan register ke PMI Provinsi/Pusat.",
  },
  {
    key: "uraian_tugas",
    nama: "Uraian Tugas Panitia.docx",
    fileId: "1CY0iO0b12xLvWtjdtJM_67O_YzEevnBR",
    subfolder: "adm",
    keterangan: "Pembagian tugas kepanitiaan.",
  },

  // --- TRANSKIP NILAI ---
  {
    key: "rekap_kap",
    nama: "Rekap KAP.xlsx",
    fileId: "1PiIdR3avnCsXE5y9OqnK80wrmNTHLyqC",
    subfolder: "transkip",
    keterangan: "Daftar perkembangan KAP (pengetahuan, sikap, keterampilan) per tanggal.",
    formatKerja: true,
  },
  {
    key: "evaluasi_harian",
    nama: "Tabulasi Perhitungan Evaluasi Harian.xlsx",
    fileId: "1NVR5K3XdINtMKYXKyEZChojrXYmGbu5T",
    subfolder: "transkip",
    keterangan: "Tabulasi evaluasi harian: 5 butir umum + 13 indikator fasilitator.",
    formatKerja: true,
  },
  {
    key: "evaluasi_akhir",
    nama: "Tabulasi Perhitungan Evaluasi Akhir.xlsx",
    fileId: "1Kn3_ckkV0udBGqS094G5JR30fhfSS24T",
    subfolder: "transkip",
    keterangan: "Tabulasi evaluasi akhir (10 butir).",
    formatKerja: true,
  },
  {
    key: "skala_sikap",
    nama: "Template Perhitungan skala sikap.xlsx",
    fileId: "1jO5u2J_m8h5P2jbgH9kLwsk2qKqWp774",
    subfolder: "transkip",
    keterangan: "Skala sikap harian (5 indikator per tanggal).",
    formatKerja: true,
  },
  {
    key: "smk",
    nama: "Standar Minimum Kelulusan (SMK) Pelatihan.xlsx",
    fileId: "1Xd5uuKN4zKN7dNUXVD2ReSqWM5mGm_o4",
    subfolder: "transkip",
    keterangan: "Ambang kelulusan per jenis pelatihan.",
  },
  {
    key: "soal_pretest",
    nama: "SOAL FRE TEST PESERTA PELATIHAN.docx",
    fileId: "1Jq3cKQ0NI1_rH6SVlKHsE5_oUwv_72fS",
    subfolder: "transkip",
    keterangan: "Soal pre test peserta.",
  },
  {
    key: "rekap_nilai",
    nama: "Template Rekap Nilai.xlsx",
    fileId: "1xrNdGnzZ7e3BZMI9In6RFN0K605AlZ47",
    subfolder: "transkip",
    keterangan: "Rekap nilai akhir + analisis tes harian.",
    formatKerja: true,
  },

  // --- LAPORAN ---
  {
    key: "laporan_panitia",
    nama: "laporan Panitia (contoh).docx",
    fileId: "1snisNqAnNmEYk2e86hR3U7HJXFiWCvmv",
    subfolder: "laporan",
    keterangan: "Laporan penyelenggaraan oleh panitia.",
  },
  {
    key: "laporan_pelatih",
    nama: "form laporan pelatih.docx",
    fileId: "1ODvnXCbuMH2Al-uEhYWVBuqVwl2Zqokw",
    subfolder: "laporan",
    keterangan: "Formulir laporan pelatih.",
  },
];

/**
 * Nama folder kegiatan di Drive.
 *
 * Dibuat aman untuk nama folder: tanpa karakter pemisah path, maksimal 80
 * karakter. Menyertakan kode kegiatan supaya dua kegiatan berjudul sama tidak
 * saling menimpa.
 */
export function namaFolderKegiatan(nama: string, kode: string, tahun: string | null) {
  const bersih = nama
    .replace(/[\\/:*?"<>|]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
  const akhir = [kode, tahun].filter(Boolean).join(" · ");
  return akhir ? `${bersih} (${akhir})` : bersih;
}

/** Jumlah dokumen per subfolder, untuk ringkasan di UI. */
export function hitungPerSubfolder() {
  return SUBFOLDER.map((s) => ({
    ...s,
    jumlah: DOKUMEN_BAKU.filter((d) => d.subfolder === s.key).length,
  }));
}
