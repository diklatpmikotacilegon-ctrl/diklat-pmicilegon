/**
 * Definisi instrumen penilaian — mengikuti template di Google Drive
 * (folder "TRANSKIP NILAI" dan "DIKLAT UNIVAL 2026").
 *
 * Semua definisi di sini dipakai BERSAMA oleh form staf dan form publik
 * (token). Satu sumber kebenaran supaya struktur nilai yang diinput panitia
 * dan penginput tanpa akun tidak pernah berbeda.
 */

export type JenisPenilaian = "kap" | "pretest" | "posttest" | "harian" | "simulasi" | "sikap" | "akhir";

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
  akhir: "Evaluasi akhir pelatihan skala Likert 1–4 (Tabulasi Evaluasi Akhir).",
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
