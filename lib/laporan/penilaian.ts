import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { ITEM_FORM, kodeButir, type FormEvaluasiBaku } from "@/lib/penilaian";

/**
 * Bahan penyusun laporan penilaian.
 *
 * Ada dua cara memuat yang dipakai halaman unduhan:
 *
 *   • `muatPenilaian(supabase, kegiatanId)`  → laporan satu kegiatan, semua penilai.
 *   • `muatPenilai(supabase, kegiatanId)`    → daftar penilai yang punya data,
 *                                              untuk laporan per penilai.
 *
 * Semua kueri dijalankan sekali, lalu tiap penyusun lembar memakai hasil yang
 * sama. Kueri yang gagal dicatat di `galat` dan ditampilkan pada lembar
 * "Catatan" — bukan ditelan diam-diam seolah datanya nol.
 */

export type BarisPeserta = {
  id: string;
  reg_no: string | null;
  full_name: string;
  gender: string | null;
  origin: string | null;
  institution: string | null;
};

export type SkorAkhir = {
  registration_id: string;
  knowledge_score: number | null;
  attitude_score: number | null;
  skill_score: number | null;
  final_score: number | null;
  threshold: number | null;
  is_passed: boolean | null;
  grade: string | null;
};

export type NilaiKap = {
  registration_id: string | null;
  date: string | null;
  aspect: string | null;
  score: number | null;
  assessor_id: string | null;
  notes: string | null;
};

export type NilaiSikap = {
  registration_id: string | null;
  date: string | null;
  disiplin: number | null;
  kesopanan: number | null;
  motivasi: number | null;
  kerjasama: number | null;
  kreativitas: number | null;
  total: number | null;
  assessor_id: string | null;
};

export type NilaiTes = {
  registration_id: string | null;
  kind: string | null;
  date: string | null;
  material_code: string | null;
  score: number | null;
  correct: number | null;
  total_questions: number | null;
};

export type NilaiSimulasi = {
  registration_id: string | null;
  sim_no: number | null;
  score: number | null;
  assessor_id: string | null;
};

export type BarisEvaluasi = {
  form_type: string | null;
  date: string | null;
  subject_trainer_id: string | null;
  evaluator_registration_id: string | null;
  answers: { code?: string; score?: number }[] | null;
  comment: string | null;
  day_no: number | null;
};

/** Satu orang yang menilai — profil staf yang tercatat pada `assessor_id`. */
export type Penilai = {
  id: string;
  nama: string;
  email: string | null;
};

export type Konteks = {
  kegiatan: {
    id: string;
    name: string;
    batch: string | null;
    start_date: string | null;
    end_date: string | null;
    training_id: string | null;
  };
  pelatihan: { name: string | null; sk_percentage: number | null } | null;
  /** Standar Minimum Kelulusan; 75 bila tidak diatur pada jenis pelatihan. */
  smk: number;
  /** Bila laporan disaring per penilai, berisi orangnya; null = semua penilai. */
  penilai: Penilai | null;
  peserta: BarisPeserta[];
  skor: SkorAkhir[];
  kap: NilaiKap[];
  sikap: NilaiSikap[];
  tes: NilaiTes[];
  simulasi: NilaiSimulasi[];
  evaluasi: BarisEvaluasi[];
  sertifikat: { registration_id: string | null; cert_number: string | null; pin_number: string | null }[];
  /** Materi terjadwal, urut sesuai sesi. `kode` = label kolom (A1, A2, …). */
  materi: { kode: string; nama: string; kunci: string }[];
  /** Sesi terjadwal — dipakai blok "Pelatih Harian" pada tabulasi evaluasi. */
  sesi: {
    day_no: number | null;
    session_no: number | null;
    date: string | null;
    material_code: string | null;
    material_name: string | null;
    trainer_id: string | null;
    trainer_nama: string | null;
  }[];
  /** Nama pelatih per tanggal (YYYY-MM-DD). */
  pelatihPerHari: Map<string, string[]>;
  /** Kota/daerah PMI, dipakai pada baris judul. */
  kota: string;
  /** Kueri yang gagal — ditampilkan pada lembar "Catatan" agar tidak senyap. */
  galat: string[];
};

type HasilKueri = { error: { message: string } | null };

const KOLOM_KEGIATAN = "id, name, batch, start_date, end_date, training_id";

/**
 * Ambil seluruh bahan laporan satu kegiatan.
 *
 * `saring` hanya dipakai untuk laporan per penilai: bila diisi, hanya data
 * milik penilai itu yang dibaca. Penyaringannya dilakukan di server basis data,
 * bukan setelah data diambil, supaya angka per penilai tidak pernah tercampur.
 */
export async function muatPenilaian(
  supabase: SupabaseClient,
  kegiatanId: string,
  saring?: Penilai | null,
  profileId?: string | null
): Promise<Konteks | null> {
  const galat: string[] = [];
  const assessor = saring?.id ?? null;

  const { data: keg, error: eKeg } = await supabase
    .from("kegiatan")
    .select(KOLOM_KEGIATAN)
    .eq("id", kegiatanId)
    .maybeSingle();
  if (eKeg || !keg) return null;

  // Penyaring `assessor_id` hanya pada tabel yang memang menyimpannya.
  const kapQ = supabase
    .from("kap_records")
    .select("registration_id, date, aspect, score, assessor_id, notes")
    .eq("kegiatan_id", kegiatanId);
  const sikapQ = supabase
    .from("attitude_scores")
    .select("registration_id, date, disiplin, kesopanan, motivasi, kerjasama, kreativitas, total, assessor_id")
    .eq("kegiatan_id", kegiatanId);
  const simQ = supabase
    .from("simulation_scores")
    .select("registration_id, sim_no, score, assessor_id")
    .eq("kegiatan_id", kegiatanId);

  const [pelatihan, unit, peserta, skor, kap, sikap, tes, simulasi, evaluasi, sertifikat, sesi] =
    await Promise.all([
      keg.training_id
        ? supabase.from("trainings").select("name, sk_percentage").eq("id", keg.training_id).maybeSingle()
        : Promise.resolve({ data: null, error: null }),
      // Baris judul memakai nama unit organisasi staf yang mengunduh; bila
      // profilnya tidak menunjuk unit, dipakai nama organisasi.
      supabase
        .from("profiles")
        .select("unit_id, organization_id")
        .eq("id", profileId)
        .maybeSingle(),
      supabase
        .from("registrations")
        .select("id, reg_no, full_name, gender, origin, institution")
        .eq("kegiatan_id", kegiatanId)
        .order("reg_no"),
      supabase
        .from("v_final_scores")
        .select("registration_id, knowledge_score, attitude_score, skill_score, final_score, threshold, is_passed, grade")
        .eq("kegiatan_id", kegiatanId),
      assessor ? kapQ.eq("assessor_id", assessor).order("date") : kapQ.order("date"),
      assessor ? sikapQ.eq("assessor_id", assessor).order("date") : sikapQ.order("date"),
      supabase
        .from("test_results")
        .select("registration_id, kind, date, material_code, score, correct, total_questions")
        .eq("kegiatan_id", kegiatanId),
      assessor ? simQ.eq("assessor_id", assessor) : simQ,
      supabase
        .from("evaluations")
        .select("form_type, date, subject_trainer_id, evaluator_registration_id, answers, comment, day_no")
        .eq("kegiatan_id", kegiatanId),
      supabase.from("certificates").select("registration_id, cert_number, pin_number").eq("kegiatan_id", kegiatanId),
      supabase
        .from("sessions")
        .select("day_no, session_no, date, material_code, material_name, trainer_id")
        .eq("kegiatan_id", kegiatanId)
        .order("day_no")
        .order("session_no"),
    ]);

  const periksa = (label: string, hasil: HasilKueri) => {
    if (hasil.error) galat.push(`${label}: ${hasil.error.message}`);
  };
  periksa("Jenis pelatihan", pelatihan);
  periksa("Profil staf", unit);
  periksa("Peserta", peserta);
  periksa("Nilai akhir", skor);
  periksa("KAP", kap);
  periksa("Sikap", sikap);
  periksa("Tes", tes);
  periksa("Simulasi", simulasi);
  periksa("Evaluasi", evaluasi);
  periksa("Sertifikat", sertifikat);
  periksa("Jadwal", sesi);

  const daftarSesi = (sesi.data ?? []) as {
    day_no: number | null;
    session_no: number | null;
    date: string | null;
    material_code: string | null;
    material_name: string | null;
    trainer_id: string | null;
  }[];

  // Nama pelatih untuk judul blok "Pelatih Harian".
  const idPelatih = [...new Set(daftarSesi.map((s) => s.trainer_id).filter((v): v is string => Boolean(v)))];
  const namaPelatih = new Map<string, string>();
  if (idPelatih.length) {
    const { data: tr, error: eTr } = await supabase.from("trainers").select("id, full_name").in("id", idPelatih);
    if (eTr) galat.push(`Pelatih: ${eTr.message}`);
    for (const t of tr ?? []) namaPelatih.set(t.id, t.full_name);
  }

  const pelatihPerHari = new Map<string, string[]>();
  for (const s of daftarSesi) {
    if (!s.date) continue;
    const nama = s.trainer_id ? namaPelatih.get(s.trainer_id) : null;
    if (!nama) continue;
    const tgl = s.date.slice(0, 10);
    const ada = pelatihPerHari.get(tgl) ?? [];
    if (!ada.includes(nama)) ada.push(nama);
    pelatihPerHari.set(tgl, ada);
  }

  // Materi terjadwal untuk kolom tes harian pada transkrip.
  //
  // `test_results.material_code` diisi aplikasi sebagai "<nama materi> · <kode>"
  // (lihat app/actions/penilaian.ts), jadi kunci pencocokan yang dapat
  // diandalkan adalah NAMA materi. Label kolomnya tetap mengikuti pola template
  // (A1, A2, … per kelompok materi), bukan kode SKKNI yang panjang.
  const materi = new Map<string, { nama: string; kode: string }>();
  let urut = 0;
  for (const s of daftarSesi) {
    const nama = kunciMateri(s.material_name || s.material_code);
    if (!nama || materi.has(nama)) continue;
    const label = hurufMateri(urut);
    urut += 1;
    materi.set(nama, { nama: (s.material_name ?? "").trim() || nama, kode: label });
  }

  const skPersen = (pelatihan.data as { sk_percentage?: number | null } | null)?.sk_percentage ?? null;

  // Nama kota/unit untuk judul: unit → organisasi → kata pertama nama kegiatan.
  const profil = (unit.data ?? null) as { unit_id?: string | null; organization_id?: string | null } | null;
  const rujukan = profil?.unit_id ?? profil?.organization_id ?? null;
  let kota = "";
  if (rujukan && profil?.unit_id) {
    const { data: u } = await supabase.from("units").select("name").eq("id", profil.unit_id).maybeSingle();
    kota = (u as { name?: string } | null)?.name ?? "";
  }
  if (!kota && rujukan && profil?.organization_id) {
    const { data: o } = await supabase.from("organizations").select("name").eq("id", profil.organization_id).maybeSingle();
    kota = (o as { name?: string } | null)?.name ?? "";
  }

  return {
    kegiatan: keg,
    pelatihan: (pelatihan.data as { name: string | null; sk_percentage: number | null } | null) ?? null,
    kota: kota || (keg.name ?? "").split(/\s+/).slice(-2).join(" "),
    smk: Number(skPersen ?? 75) || 75,
    penilai: saring ?? null,
    peserta: (peserta.data ?? []) as BarisPeserta[],
    skor: (skor.data ?? []) as SkorAkhir[],
    kap: (kap.data ?? []) as NilaiKap[],
    sikap: (sikap.data ?? []) as NilaiSikap[],
    tes: (tes.data ?? []) as NilaiTes[],
    simulasi: (simulasi.data ?? []) as NilaiSimulasi[],
    evaluasi: (evaluasi.data ?? []) as BarisEvaluasi[],
    sertifikat: (sertifikat.data ?? []) as Konteks["sertifikat"],
    materi: [...materi.entries()].map(([kunci, m]) => ({ kunci, nama: m.nama, kode: m.kode })),
    sesi: daftarSesi.map((s) => ({
      ...s,
      trainer_nama: s.trainer_id ? (namaPelatih.get(s.trainer_id) ?? null) : null,
    })),
    pelatihPerHari,
    galat,
  };
}

/**
 * Daftar penilai yang benar-benar punya catatan pada satu kegiatan.
 *
 * Sumbernya `assessor_id` pada kap_records, attitude_scores, dan
 * simulation_scores — tiga tabel yang menyimpan siapa yang menilai. Bila tidak
 * ada satu pun baris terisi, hasilnya kosong dan halaman unduhan akan
 * menjelaskan bahwa laporan per penilai belum bisa dibuat.
 */
export async function muatPenilai(
  supabase: SupabaseClient,
  kegiatanId: string
): Promise<{ penilai: (Penilai & { kap: number; sikap: number; simulasi: number })[]; galat: string[] }> {
  const galat: string[] = [];
  const hitung = new Map<string, { kap: number; sikap: number; simulasi: number }>();
  const tambah = (id: string | null, kolom: "kap" | "sikap" | "simulasi") => {
    if (!id) return;
    const isi = hitung.get(id) ?? { kap: 0, sikap: 0, simulasi: 0 };
    isi[kolom] += 1;
    hitung.set(id, isi);
  };

  const [kap, sikap, simulasi] = await Promise.all([
    supabase.from("kap_records").select("assessor_id").eq("kegiatan_id", kegiatanId),
    supabase.from("attitude_scores").select("assessor_id").eq("kegiatan_id", kegiatanId),
    supabase.from("simulation_scores").select("assessor_id").eq("kegiatan_id", kegiatanId),
  ]);
  if (kap.error) galat.push(`KAP: ${kap.error.message}`);
  if (sikap.error) galat.push(`Sikap: ${sikap.error.message}`);
  if (simulasi.error) galat.push(`Simulasi: ${simulasi.error.message}`);

  for (const r of (kap.data ?? []) as { assessor_id: string | null }[]) tambah(r.assessor_id, "kap");
  for (const r of (sikap.data ?? []) as { assessor_id: string | null }[]) tambah(r.assessor_id, "sikap");
  for (const r of (simulasi.data ?? []) as { assessor_id: string | null }[]) tambah(r.assessor_id, "simulasi");

  if (!hitung.size) return { penilai: [], galat };

  const id = [...hitung.keys()];
  const { data: profil, error } = await supabase.from("profiles").select("id, full_name, email").in("id", id);
  if (error) galat.push(`Profil penilai: ${error.message}`);

  const nama = new Map((profil ?? []).map((p: { id: string; full_name: string; email: string | null }) => [p.id, p]));
  return {
    penilai: id
      .map((pid) => {
        const p = nama.get(pid);
        return {
          id: pid,
          nama: p?.full_name ?? "Tanpa nama",
          email: p?.email ?? null,
          ...(hitung.get(pid) ?? { kap: 0, sikap: 0, simulasi: 0 }),
        };
      })
      .sort((a, b) => a.nama.localeCompare(b.nama, "id")),
    galat,
  };
}

/**
 * Kunci pencocokan materi dari `test_results.material_code`.
 *
 * Aplikasi menyimpan "Materi A · 1234" (nama di depan), sedangkan impor lama
 * memakai "A1 · Nama Materi" (kode di depan). Keduanya harus menghasilkan kunci
 * yang sama, jadi bagian nama dikenali dari mana pun ia berada:
 *   • bila ada "·", ambil bagian yang BUKAN kode pendek;
 *   • tanpa "·", pakai seluruh teks; kode pendek ("A1") dibiarkan apa adanya.
 */
export function kunciMateri(bruto: string | null | undefined): string {
  if (!bruto) return "";
  const bagian = bruto.split("·").map((v) => v.trim()).filter(Boolean);
  if (bagian.length > 1) {
    const nama = bagian.find((v) => v.length > 4 && !/^[A-Z]{1,3}\d{1,2}$/.test(v));
    if (nama) return nama.toLowerCase();
    return bagian[bagian.length - 1].toLowerCase();
  }
  return bagian[0]?.toLowerCase() ?? "";
}

/** Label kolom materi mengikuti pola template: A1…A8, B1…B8, C1…. */
export function hurufMateri(urut: number): string {
  const kelompok = "ABCDEFGHIJ".charAt(Math.floor(urut / 8)) || "Z";
  return `${kelompok}${(urut % 8) + 1}`;
}

// ============================================================
// Bantuan hitung — dipakai bersama beberapa lembar
// ============================================================

/** Rata-rata aman: null bila tidak ada angka (bukan NaN/0). */
export function rerata(nilai: (number | null | undefined)[]): number | null {
  const ada = nilai.filter((v): v is number => typeof v === "number" && Number.isFinite(v));
  if (!ada.length) return null;
  return ada.reduce((a, v) => a + v, 0) / ada.length;
}

/** Jumlah aman: null bila tidak ada angka (bukan 0). */
export function jumlah(nilai: (number | null | undefined)[]): number | null {
  const ada = nilai.filter((v): v is number => typeof v === "number" && Number.isFinite(v));
  if (!ada.length) return null;
  return ada.reduce((a, v) => a + v, 0);
}

/** Bulatkan ke `digit` desimal seperti tampilan aplikasi. */
export function bulat(v: number | null, digit = 2): number | null {
  if (v === null || !Number.isFinite(v)) return null;
  const f = 10 ** digit;
  return Math.round(v * f) / f;
}

const NAMA_BULAN = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

/** "2026-04-24" → "24 April 2026". */
export function tanggalPanjang(iso: string | null | undefined): string {
  if (!iso) return "";
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!m) return iso;
  return `${Number(m[3])} ${NAMA_BULAN[Number(m[2]) - 1] ?? m[2]} ${m[1]}`;
}

/** "2026-04-24" → "24/04". */
export function tanggalPendek(iso: string | null | undefined): string {
  if (!iso) return "";
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!m) return iso ?? "";
  return `${m[3]}/${m[2]}`;
}

/** "2026-04-24" → nomor hari seperti template KAP (12, 13, …). */
export function tanggalHari(iso: string | null | undefined): number | null {
  if (!iso) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!m) return null;
  return Number(m[3]);
}

/** Seluruh tanggal unik dari kumpulan baris, urut naik. */
export function tanggalUnik(rows: (string | null)[]): string[] {
  return [...new Set(rows.filter((d): d is string => Boolean(d)).map((d) => d.slice(0, 10)))].sort();
}

/**
 * Peta jawaban evaluasi.
 *
 * Kunci pertama adalah **penilai** (evaluator_registration_id) bila laporan
 * per penilai diminta; untuk laporan kegiatan, kunci pertama tetap evaluator
 * sehingga satu peserta hanya dihitung sekali walau mengisi beberapa hari.
 */
export function petaJawaban(
  evaluasi: BarisEvaluasi[],
  form: FormEvaluasiBaku
): Map<string, Map<string, number>> {
  const peta = new Map<string, Map<string, number>>();
  for (const e of evaluasi) {
    if (e.form_type !== form) continue;
    const reg = e.evaluator_registration_id;
    if (!reg) continue;
    const isi = peta.get(reg) ?? new Map<string, number>();
    const answers = Array.isArray(e.answers) ? e.answers : [];
    for (const a of answers) {
      if (a?.code && typeof a.score === "number") isi.set(a.code, a.score);
    }
    peta.set(reg, isi);
  }
  return peta;
}

export type HasilTabulasi = {
  butir: string;
  skala: [number, number, number, number];
  jumlah: number;
};

/**
 * Hitung tabulasi satu form evaluasi — mengikuti "Tabulasi Perhitungan
 * Evaluasi": jumlah responden per skala 4/3/2/1, persentase, lalu kesimpulan.
 *
 * Bila `penilai` diisi (evaluator_registration_id), hanya jawaban peserta itu
 * yang dihitung — inilah dasar laporan tabulasi per penilai.
 */
export function tabulasi(
  evaluasi: BarisEvaluasi[],
  form: FormEvaluasiBaku,
  penilai?: string | null
): HasilTabulasi[] {
  const semua = petaJawaban(evaluasi, form);
  const jawaban = penilai ? new Map([...semua].filter(([reg]) => reg === penilai)) : semua;
  const butir = ITEM_FORM[form];

  return butir.map((label, i) => {
    const kode = kodeButir(form, i);
    const skala: [number, number, number, number] = [0, 0, 0, 0]; // [4,3,2,1]
    for (const isi of jawaban.values()) {
      const v = isi.get(kode);
      if (typeof v !== "number") continue;
      if (v >= 4) skala[0] += 1;
      else if (v === 3) skala[1] += 1;
      else if (v === 2) skala[2] += 1;
      else if (v >= 1) skala[3] += 1;
    }
    return { butir: label, skala, jumlah: skala.reduce((a, v) => a + v, 0) };
  });
}

/** Komentar unik untuk satu form — dipakai blok kritik/saran. */
export function komentarUnik(evaluasi: BarisEvaluasi[], form: string, batas = 40): string[] {
  return [
    ...new Set(
      evaluasi
        .filter((e) => e.form_type === form && e.comment?.trim())
        .map((e) => e.comment!.trim())
    ),
  ].slice(0, batas);
}

/**
 * Ringkasan nilai — rumus persis kolom J/K template evaluasi:
 * Prosentase = rata-rata (Sangat Baik + Baik) tiap butir, Nilai = Prosentase / 40.
 */
export function ringkasanTabulasi(butir: HasilTabulasi[]) {
  const adaJawaban = butir.some((b) => b.jumlah > 0);
  if (!adaJawaban) return { persenBaik: null, persenKurang: null, nilaiBaik: null, nilaiKurang: null };
  const fraksi = (b: HasilTabulasi, skala: [number, number]) => {
    if (!b.jumlah) return null;
    return ((b.skala[skala[0]] + b.skala[skala[1]]) / b.jumlah) * 100;
  };
  const daftarBaik = butir.map((b) => fraksi(b, [0, 1])).filter((v): v is number => v !== null);
  const daftarKurang = butir.map((b) => fraksi(b, [2, 3])).filter((v): v is number => v !== null);
  const persenBaik = rerata(daftarBaik);
  const persenKurang = rerata(daftarKurang);
  return {
    persenBaik: bulat(persenBaik, 2),
    persenKurang: bulat(persenKurang, 2),
    nilaiBaik: persenBaik === null ? null : bulat(persenBaik / 40, 4),
    nilaiKurang: persenKurang === null ? null : bulat(persenKurang / 40, 4),
  };
}

/** Label range nilai, sama dengan IF bertingkat pada template. */
export function labelRange(nilai: number | null): string | null {
  if (nilai === null) return null;
  if (nilai <= 1) return "Buruk";
  if (nilai <= 2) return "Cukup";
  if (nilai <= 3) return "Baik";
  return "Sangat Baik";
}
