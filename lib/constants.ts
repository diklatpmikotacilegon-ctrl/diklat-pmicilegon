import type { KegiatanStatus, RegistrationStatus, UserRole } from "@/lib/supabase/types";

export const APP_NAME = "SIMDIKLAT";
export const APP_LONG_NAME =
  "Sistem Manajemen Pendidikan dan Latihan — PMI Kota Cilegon";

export const BRAND = {
  merah: "#c73030",
  merahDark: "#a72424",
  krem: "#fdf3f3",
};

export const ROLE_LABEL: Record<UserRole, string> = {
  super_admin: "Super Admin",
  admin: "Administrator Markas",
  provinsi: "Verifikator Provinsi",
  pusat: "Verifikator Badiklat Pusat",
  pelatih: "Pelatih / Fasilitator",
  operator: "Operator Unit",
  peserta: "Peserta / Relawan",
};

export const ROLE_BADGE: Record<UserRole, string> = {
  super_admin: "bg-purple-100 text-purple-700",
  admin: "bg-pmi-100 text-pmi-700",
  provinsi: "bg-amber-100 text-amber-700",
  pusat: "bg-sky-100 text-sky-700",
  pelatih: "bg-emerald-100 text-emerald-700",
  operator: "bg-teal-100 text-teal-700",
  peserta: "bg-ink-100 text-ink-700",
};

export const KEGIATAN_STATUS: Record<
  KegiatanStatus,
  { label: string; badge: string; description: string }
> = {
  planning: {
    label: "Perencanaan",
    badge: "bg-ink-100 text-ink-600",
    description: "Menyusun TOR, jadwal, dan kebutuhan pelatihan",
  },
  registration: {
    label: "Pendaftaran",
    badge: "bg-sky-100 text-sky-700",
    description: "Pendaftaran dan verifikasi berkas peserta",
  },
  selection: {
    label: "Seleksi",
    badge: "bg-amber-100 text-amber-700",
    description: "Wawancara, kesehatan, dan seleksi administrasi",
  },
  ongoing: {
    label: "Pelaksanaan",
    badge: "bg-emerald-100 text-emerald-700",
    description: "Sesi materi, evaluasi harian, tes harian",
  },
  grading: {
    label: "Penilaian",
    badge: "bg-indigo-100 text-indigo-700",
    description: "Rekap KAP, nilai akhir, dan SMK",
  },
  certifying: {
    label: "Sertifikasi",
    badge: "bg-purple-100 text-purple-700",
    description: "Pengajuan register ke PMI Provinsi/Pusat",
  },
  completed: {
    label: "Selesai",
    badge: "bg-green-100 text-green-700",
    description: "Sertifikat terbit dan laporan disahkan",
  },
  failed: {
    label: "Gagal",
    badge: "bg-red-100 text-red-700",
    description: "Kegiatan gagal di tengah pelaksanaan — alasannya tercatat",
  },
  cancelled: {
    label: "Dibatalkan",
    badge: "bg-ink-200 text-ink-700",
    description: "Kegiatan dibatalkan sebelum/selama berjalan",
  },
};

const STATUS_FALLBACK = {
  label: "Tidak dikenal",
  badge: "bg-ink-100 text-ink-600",
  description: "Status tidak dikenali sistem",
};

/**
 * Pembacaan status yang aman. Baris basis data bisa saja berisi status yang
 * belum dikenal (mis. hasil impor manual), dan `KEGIATAN_STATUS[status]` akan
 * mengembalikan undefined sehingga render `st.badge` melempar galat.
 */
export function kegiatanStatus(status: string | null | undefined) {
  if (!status) return STATUS_FALLBACK;
  return KEGIATAN_STATUS[status as KegiatanStatus] ?? STATUS_FALLBACK;
}

export function registrationStatus(status: string | null | undefined) {
  if (!status) return { label: "Tidak dikenal", badge: "bg-ink-100 text-ink-600" };
  return REGISTRATION_STATUS[status as RegistrationStatus] ?? {
    label: "Tidak dikenal",
    badge: "bg-ink-100 text-ink-600",
  };
}

export const REGISTRATION_STATUS: Record<
  RegistrationStatus,
  { label: string; badge: string }
> = {
  draft: { label: "Draft", badge: "bg-ink-100 text-ink-600" },
  submitted: { label: "Diajukan", badge: "bg-sky-100 text-sky-700" },
  verified: { label: "Terverifikasi", badge: "bg-emerald-100 text-emerald-700" },
  rejected: { label: "Ditolak", badge: "bg-red-100 text-red-700" },
  waitlist: { label: "Cadangan", badge: "bg-amber-100 text-amber-700" },
  accepted: { label: "Diterima", badge: "bg-green-100 text-green-700" },
  cancelled: { label: "Batal", badge: "bg-ink-200 text-ink-700" },
};

/** Bobot penilaian resmi: 40% Pengetahuan + 20% Sikap + 40% Keterampilan */
export const SCORE_WEIGHTS = {
  knowledge: 0.4,
  attitude: 0.2,
  skill: 0.4,
} as const;

export const GRADE_RANGE = [
  { grade: "A", min: 85, label: "Sangat Baik" },
  { grade: "B", min: 75, label: "Baik" },
  { grade: "C", min: 65, label: "Cukup" },
  { grade: "D", min: 55, label: "Kurang" },
  { grade: "E", min: 0, label: "Sangat Kurang" },
] as const;

export const ASPECT_LABEL = {
  pengetahuan: "Pengetahuan",
  sikap: "Sikap",
  keterampilan: "Keterampilan",
} as const;

/** 5 indikator sikap sesuai template "Template Perhitungan skala sikap.xlsx" */
export const ATTITUDE_ITEMS = [
  { key: "disiplin", label: "Disiplin", max: 100 },
  { key: "kesopanan", label: "Kesopanan", max: 100 },
  { key: "motivasi", label: "Motivasi", max: 100 },
  { key: "kerjasama", label: "Kerjasama", max: 100 },
  { key: "kreativitas", label: "Kreativitas", max: 100 },
] as const;

/** 24 dokumen wajib sesuai "Surat Pengantar Register & Kelengkapan Dokument" */
export const CHECKLIST_24 = [
  { code: "DOC-01", name: "Album pelatihan", category: "adm" },
  { code: "DOC-02", name: "Analisa kebutuhan", category: "adm" },
  { code: "DOC-03", name: "Biodata fasilitator", category: "adm" },
  { code: "DOC-04", name: "Biodata peserta", category: "adm" },
  { code: "DOC-05", name: "Daftar hadir peserta", category: "adm" },
  { code: "DOC-06", name: "Daftar hadir fasilitator", category: "adm" },
  { code: "DOC-07", name: "Album pelatihan (dokumentasi)", category: "adm" },
  { code: "DOC-08", name: "Info kit", category: "adm" },
  { code: "DOC-09", name: "Jadwal pelatihan", category: "adm" },
  { code: "DOC-10", name: "Katalog pelatihan", category: "adm" },
  { code: "DOC-11", name: "Kerangka acuan (TOR)", category: "adm" },
  { code: "DOC-12", name: "Laporan pelatihan", category: "laporan" },
  { code: "DOC-13", name: "Lembar evaluasi pembelajaran", category: "laporan" },
  { code: "DOC-14", name: "Lembar evaluasi perilaku", category: "laporan" },
  { code: "DOC-15", name: "Kumpulan materi pelatihan", category: "laporan" },
  { code: "DOC-16", name: "Notulensi pelatihan", category: "laporan" },
  { code: "DOC-17", name: "Rekapitulasi KAP", category: "nilai" },
  { code: "DOC-18", name: "Rekapitulasi nilai", category: "nilai" },
  { code: "DOC-19", name: "Standar minimum kelulusan (SMK)", category: "nilai" },
  { code: "DOC-20", name: "Surat permohonan dan pemberitahuan", category: "sertifikasi" },
  { code: "DOC-21", name: "Tabulasi akhir", category: "nilai" },
  { code: "DOC-22", name: "Tabulasi evaluasi harian", category: "nilai" },
  { code: "DOC-23", name: "Tabulasi nilai sikap", category: "nilai" },
  { code: "DOC-24", name: "Uraian tugas panitia", category: "adm" },
] as const;

export const CHECKLIST_CATEGORY_LABEL: Record<string, string> = {
  adm: "Administrasi",
  laporan: "Laporan",
  nilai: "Penilaian",
  sertifikasi: "Sertifikasi",
};

/** Modul utama Diklat Dasar KSR — 70 JPL (dari Jadwal Diklat.xlsx) */
export const KSR_CURRICULUM = [
  { code: "O.842340.028.01", material_name: "Menyosialisasikan Misi dan Layanan Organisasi", jpl: 4 },
  { code: "O.842340.048.01", material_name: "Mengoptimalkan Kerja Relawan", jpl: 4 },
  { code: "P.85SOF00.017.1", material_name: "Membangun Kemampuan Berkomunikasi yang Efektif", jpl: 2 },
  { code: "P.85SOF00.019.1", material_name: "Mengembangkan Kemampuan Bekerja Sama dalam Tim", jpl: 4 },
  { code: "P.85SOF00.020.1", material_name: "Mengembangkan Kemampuan Dasar Dalam Memimpin Kelompok Kecil", jpl: 2 },
  { code: "O.842340.026.01", material_name: "Memberi Layanan Tanggap Darurat", jpl: 6 },
  { code: "O.842340.025.01", material_name: "Melakukan Pengkajian Cepat Dalam Konteks Penanggulangan Bencana", jpl: 5 },
  { code: "P.00RFL.000.002.01", material_name: "Melaksanakan Kegiatan Layanan Pemulihan Hubungan Keluarga", jpl: 2 },
  { code: "O.842340.001.01", material_name: "Melakukan Kerja Efektif Pada Sektor Penanggulangan Bencana", jpl: 2 },
  { code: "O.842340.052.01", material_name: "Melakukan Pertolongan Pertama", jpl: 22 },
  { code: "KES.001PK.001.01", material_name: "Melakukan Perawatan di Rumah", jpl: 4 },
  { code: "SJK.PM02.006.01", material_name: "Mengelola Pembelajaran di Dalam Masyarakat", jpl: 1 },
  { code: "KES.PG01.005.01", material_name: "Menerapkan Berbagai Metode Pembelajaran Dalam Upaya Promosi Kesehatan", jpl: 1 },
  { code: "M.72AKP00.009.1", material_name: "Melakukan Kegiatan Advokasi Kebijakan", jpl: 1 },
  { code: "N.78SPS02.064.1", material_name: "Melaksanakan Pelatihan Berbasis Kompetensi", jpl: 2 },
  { code: "PROG-01", material_name: "Menyusun Perencanaan dan Pelaporan Program", jpl: 2 },
  { code: "PROG-02", material_name: "Memantau dan Mengevaluasi Pelaksanaan Program", jpl: 2 },
  { code: "PROG-03", material_name: "Mempersiapkan Dokumen Laporan", jpl: 2 },
  { code: "O.842340.002.01", material_name: "Memelihara Kesehatan di Lingkungan Kerja", jpl: 2 },
] as const;

/** 13 aspek evaluasi pelatih harian (dari Tabulasi Evaluasi Harian) */
export const TRAINER_EVAL_ITEMS = [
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
] as const;

export const DAILY_EVAL_ITEMS = [
  "Bagaimana keadaan Anda hari ini?",
  "Bagaimana pelayanan panitia hari ini?",
  "Bagaimana fasilitas yang disediakan oleh panitia selama pelatihan?",
  "Bagaimana keefisienan waktu yang diterapkan oleh panitia?",
  "Bagaimana pemahaman Anda terkait materi yang disampaikan oleh instruktur selama pelatihan?",
] as const;

export const FINAL_EVAL_ITEMS = [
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
] as const;

export const INTERVIEW_ASPECTS = [
  { code: "pemahaman", label: "Pemahaman KSR & Kepalangmerahan" },
  { code: "motivasi", label: "Motivasi & Integritas" },
  { code: "komitmen", label: "Komitmen & Manajemen Waktu" },
  { code: "mental", label: "Kesiapan Mental & Tanggung Jawab" },
  { code: "komunikasi", label: "Komunikasi & Kerja Sama Tim" },
] as const;

export const ORGANIZATION_SEED = {
  cabang: "PMI Kota Cilegon",
  provinsi: "PMI Provinsi Banten",
  pusat: "Badan Diklat PMI Pusat",
};
