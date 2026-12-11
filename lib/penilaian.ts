/**
 * Definisi instrumen penilaian — mengikuti template di Google Drive
 * (folder "TRANSKIP NILAI" dan "DIKLAT UNIVAL 2026").
 *
 * Semua definisi di sini dipakai BERSAMA oleh form staf dan form publik
 * (token). Satu sumber kebenaran supaya struktur nilai yang diinput panitia
 * dan penginput tanpa akun tidak pernah berbeda.
 */

export type JenisPenilaian = "kap" | "pretest" | "posttest" | "harian" | "simulasi" | "sikap" | "akhir";

/**
 * Cakupan yang boleh dipilih saat membuat tugas ber-token.
 * "semua" berarti seluruh jenis. Daftar ini dipakai BERSAMA oleh
 * panel pembuatan tugas dan validasi server (`buatTugasNilai`) supaya
 * pilihan di form tidak pernah ditolak oleh validasinya sendiri.
 *
 * Catatan: JANGAN memakai `PREFIX_FORM` di sini — itu kode butir evaluasi
 * (harian_umum/harian_pelatih/akhir/perilaku), bukan cakupan tugas.
 */
export const SCOPE_TUGAS = [
  "kap",
  "pretest",
  "posttest",
  "harian",
  "simulasi",
  "sikap",
  "akhir",
  "semua",
] as const;

export type ScopeTugas = (typeof SCOPE_TUGAS)[number];

export function isScopeTugas(nilai: string): nilai is ScopeTugas {
  return (SCOPE_TUGAS as readonly string[]).includes(nilai);
}

/** Label dropdown cakupan tugas. */
export const SCOPE_LABEL: Record<ScopeTugas, string> = {
  kap: "Nilai KAP (pengetahuan, sikap, keterampilan)",
  pretest: "Pre Test",
  posttest: "Post Test",
  harian: "Tes Materi Harian",
  simulasi: "Nilai Simulasi",
  sikap: "Skor Sikap Harian",
  akhir: "Evaluasi Harian & Evaluasi Akhir",
  semua: "Semua jenis penilaian",
};

export const JENIS_LABEL: Record<JenisPenilaian, string> = {
  kap: "Nilai KAP (Pengetahuan, Sikap, Keterampilan)",
  pretest: "Pre Test",
  posttest: "Post Test",
  harian: "Tes Materi Harian",
  simulasi: "Nilai Simulasi",
  sikap: "Skor Sikap Harian",
  akhir: "Evaluasi Akhir",
};

export const JENIS_DESKRIPSI: Record<JenisPenilaian, string> = {
  kap: "Rekap KAP per hari — dasar perhitungan Nilai Akhir (bobot 40/20/40).",
  pretest: "Nilai tes awal sebelum materi (Template Rekap Nilai kolom PRE TEST).",
  posttest: "Nilai tes akhir setelah materi; dipakai untuk persentase kenaikan.",
  harian: "Tes materi per topik beserta analisis butir (Rekap KAP / Template Rekap Nilai).",
  simulasi: "Nilai simulasi praktik (Simulasi 1, Simulasi 2, …).",
  sikap: "Skor sikap harian: disiplin, kesopanan, motivasi, kerjasama, kreativitas.",
  akhir: "Evaluasi harian (umum 5 butir & fasilitator 13 indikator) serta evaluasi akhir 10 butir — skala Likert 1–4 sesuai Tabulasi Perhitungan Evaluasi.",
};

/** Aspek KAP — bobot mengikuti SCORE_WEIGHTS (40% P, 20% S, 40% K). */
export const KAP_ASPECTS = [
  { key: "pengetahuan" as const, label: "Pengetahuan", bobot: 0.4 },
  { key: "sikap" as const, label: "Sikap", bobot: 0.2 },
  { key: "keterampilan" as const, label: "Keterampilan", bobot: 0.4 },
];

/** Item skala sikap — Template Perhitungan skala sikap.xlsx */
export const SIKAP_ITEMS = [
  { key: "disiplin" as const, label: "Disiplin" },
  { key: "kesopanan" as const, label: "Kesopanan / sopan santun" },
  { key: "motivasi" as const, label: "Motivasi belajar" },
  { key: "kerjasama" as const, label: "Kerjasama dalam kelompok" },
  { key: "kreativitas" as const, label: "Kreativitas / inisiatif" },
];

/**
 * Item evaluasi kepuasan (skala Likert 1–4).
 * 1 = Buruk, 2 = Cukup, 3 = Baik, 4 = Sangat Baik — sesuai kolom
 * "Skala 4/3/2/1" pada Tabulasi Perhitungan Evaluasi.
 */
export const SKALA_OPTIONS = [
  { value: 4, label: "Sangat Baik" },
  { value: 3, label: "Baik" },
  { value: 2, label: "Cukup" },
  { value: 1, label: "Buruk" },
];

export const EVALUASI_HARIAN_UMUM = [
  "Bagaimana keadaan Anda hari ini?",
  "Bagaimana pelayanan panitia hari ini?",
  "Bagaimana fasilitas yang disediakan oleh panitia selama pelatihan?",
  "Bagaimana keefisienan waktu yang diterapkan oleh panitia?",
  "Bagaimana pemahaman Anda terkait materi yang disampaikan oleh instruktur selama pelatihan?",
];

export const EVALUASI_HARIAN_PELATIH = [
  "Penguasaan Materi",
  "Pengelolaan Waktu",
  "Sistematika Penyajian",
  "Penggunaan Metode dan Alat Bantu",
  "Penggunaan Media, Alat Bantu dan Slide Power Point",
  "Empati, Gaya dan Sikap terhadap Peserta",
  "Penggunaan Bahasa dan Volume Suara",
  "Pemberian Motivasi Belajar kepada Peserta",
  "Pencapaian Tujuan Pembelajaran Umum",
  "Kesempatan Tanya Jawab",
  "Kemampuan Penyajian",
  "Kerapihan Pakaian",
  "Kerjasama Antar Tim Pengajar",
];

export const EVALUASI_AKHIR = [
  "Bagaimana perasaan Anda selama pelatihan?",
  "Bagaimana kesesuaian materi yang diberikan dengan kebutuhan Anda?",
  "Bagaimana manajemen waktu yang ada di pelatihan ini?",
  "Bagaimana tingkat pemahaman Anda terhadap materi yang disampaikan selama pelatihan ini?",
  "Bagaimana pelayanan yang diberikan oleh panitia selama pelatihan?",
  "Bagaimana kesesuaian materi dan keterampilan yang dimiliki dengan cara penyampaiannya?",
  "Bagaimana metode yang digunakan dalam menyampaikan materi?",
  "Bagaimana pengaturan waktu dalam pelatihan ini?",
  "Bagaimana pemilihan dan partisipasi peserta dalam pelatihan ini?",
  "Bagaimana pelaksanaan secara keseluruhan?",
];

/**
 * Evaluasi perilaku (6–12 bulan setelah pelatihan) — sesuai
 * "Contoh Lembar Evaluasi Perilaku.docx".
 */
export const EVALUASI_PERILAKU = [
  "Pengetahuan dan presentasi",
  "Kemampuan menyampaikan informasi secara persuasif",
  "Perhatian kepada audiens/peserta",
  "Kemampuan menciptakan dan menggunakan alat bantu belajar",
  "Kepercayaan diri (pada saat presentasi)",
  "Meningkatkan nilai tambah kapasitas orang lain",
];

export const PERILAKU_OPTIONS = [
  { value: 4, label: "Semua" },
  { value: 3, label: "Lebih dari cukup" },
  { value: 2, label: "Cukup" },
  { value: 1, label: "Sedikit" },
  { value: 0, label: "Tidak berubah" },
];

/** Indikator penilaian pelatih (13 item) — dipakai Evaluasi Harian Pelatih. */
export const INDIKATOR_PELATIH = EVALUASI_HARIAN_PELATIH;

/** Label kolom untuk tabulasi/ekspor. */
export function labelJenis(j: string) {
  return JENIS_LABEL[j as JenisPenilaian] ?? j;
}

// ============================================================
// Kode form baku (mengikuti template di Drive)
// ============================================================
/**
 * Setiap template di Drive punya kode butir sendiri. Kalau semua form memakai
 * `q1..qN`, jawaban evaluasi akhir (q1–q10) dan fasilitator (q1–q13) akan
 * tertukar saat ditabulasi. Prefix di bawah menjaga keduanya terpisah —
 * inilah format baku yang dipakai untuk tabulasi.
 *
 *   u1..u5    Evaluasi Harian — Umum       (5 butir)
 *   p1..p13   Evaluasi Harian — Fasilitator (13 indikator)
 *   a1..a10   Evaluasi Akhir               (10 pertanyaan)
 *   b1..b6    Evaluasi Perilaku            (6 butir)
 */
export type FormEvaluasiBaku = "harian_umum" | "harian_pelatih" | "akhir" | "perilaku";

export const PREFIX_FORM: Record<FormEvaluasiBaku, string> = {
  harian_umum: "u",
  harian_pelatih: "p",
  akhir: "a",
  perilaku: "b",
};

export const LABEL_FORM: Record<FormEvaluasiBaku, string> = {
  harian_umum: "Evaluasi Harian — Umum",
  harian_pelatih: "Evaluasi Harian — Fasilitator",
  akhir: "Evaluasi Akhir",
  perilaku: "Evaluasi Perilaku",
};

/** Judul kolom hasil tabulasi (mengikuti sheet \"Tabulasi Perhitungan …\"). */
export const RINGKASAN_FORM: Record<FormEvaluasiBaku, string> = {
  harian_umum: "Sangat Baik / Baik / Cukup / Buruk",
  harian_pelatih: "Sangat Baik / Baik / Cukup / Buruk",
  akhir: "Sangat Baik / Baik / Cukup / Buruk",
  perilaku: "Semua / Lebih dari cukup / Cukup / Sedikit / Tidak berubah",
};

/** Butir baku untuk setiap form, sudah berurutan sesuai template. */
export const ITEM_FORM: Record<FormEvaluasiBaku, string[]> = {
  harian_umum: EVALUASI_HARIAN_UMUM,
  harian_pelatih: EVALUASI_HARIAN_PELATIH,
  akhir: EVALUASI_AKHIR,
  perilaku: EVALUASI_PERILAKU,
};

export function kodeButir(form: FormEvaluasiBaku, index: number) {
  return `${PREFIX_FORM[form]}${index + 1}`;
}

/** Kembalikan kode butir + teksnya berdasarkan kode jawaban tersimpan. */
export function bacaKodeButir(code: string): { form: FormEvaluasiBaku; index: number } | null {
  const cocok = (Object.keys(PREFIX_FORM) as FormEvaluasiBaku[]).find((f) => code.startsWith(PREFIX_FORM[f]));
  if (!cocok) return null;
  const nomor = Number(code.slice(PREFIX_FORM[cocok].length));
  if (!Number.isInteger(nomor) || nomor < 1) return null;
  return { form: cocok, index: nomor - 1 };
}

/**
 * Skala baku evaluasi harian/akhir: 4 = Sangat Baik … 1 = Buruk.
 * `null` berarti kolom kosong di template (jawaban tidak dipaksa lengkap),
 * sedangkan `0` hanya dipakai pada evaluasi perilaku (\"Tidak berubah\").
 */
export const SKALA_BAKU = [
  { value: 4, label: "Sangat Baik" },
  { value: 3, label: "Baik" },
  { value: 2, label: "Cukup" },
  { value: 1, label: "Buruk" },
] as const;

export function skalaUntuk(form: FormEvaluasiBaku) {
  return form === "perilaku" ? PERILAKU_OPTIONS : SKALA_BAKU;
}

/** Jumlah butir baku per form — dipakai validasi server. */
export const JUMLAH_BUTIR: Record<FormEvaluasiBaku, number> = {
  harian_umum: EVALUASI_HARIAN_UMUM.length,
  harian_pelatih: EVALUASI_HARIAN_PELATIH.length,
  akhir: EVALUASI_AKHIR.length,
  perilaku: EVALUASI_PERILAKU.length,
};

/**
 * Nilai sikap baku: rata-rata lima item, dibulatkan seperti template
 * (contoh di sheet \"Nilai Sikap-rekap\": 230/7 = 32,857…).
 */
export function totalSikap(item: Record<string, number | null | undefined>) {
  const isi = Object.values(item).filter((v): v is number => v !== null && v !== undefined);
  if (!isi.length) return 0;
  return Math.round((isi.reduce((a, b) => a + b, 0) / isi.length) * 100) / 100;
}
