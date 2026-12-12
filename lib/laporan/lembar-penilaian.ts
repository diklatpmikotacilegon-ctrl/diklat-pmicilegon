import "server-only";
import {
  type Konteks,
  type HasilTabulasi,
  bulat,
  jumlah,
  komentarUnik,
  labelRange,
  kunciMateri,
  rerata,
  ringkasanTabulasi,
  tanggalHari,
  tanggalPanjang,
  tanggalPendek,
  tanggalUnik,
  tabulasi,
} from "./penilaian";
import { alamat, hurufKolom, type Gaya, type Lembar, type Sel } from "./xlsx";

/**
 * Penyusun lembar laporan penilaian.
 *
 * Susunan baris/kolom diambil dari lima berkas di folder "TRANSKIP NILAI"
 * (Drive), diukur sel per sel, bukan dikira-kira:
 *
 *   1. Rekap KAP.xlsx               → KAP (judul 1–3, kepala 5–7, data 8–27)
 *                                     KAP_rekap (judul 1–3, kepala 5, data 7–…)
 *   2. Template Perhitungan skala   → Nilai Sikap-detail (kepala 5–7, data 8–…)
 *      sikap.xlsx                    Nilai Sikap-rekap (kepala 5, data 6–…)
 *   3. TRANSKIP NILAI … .xlsx       → Nilai Akhir (judul 1–3, kepala 5–9,
 *                                     data 10–…, rerata 24, SMK 26)
 *   4. Tabulasi … Evaluasi Harian   → Evaluasi Harian (umum 5 butir + 13
 *                                     indikator pelatih per pertemuan)
 *   5. Tabulasi … Evaluasi Akhir    → Evaluasi Akhir (10 butir, prosentase,
 *                                     nilai, range, pertanyaan penerapan)
 *
 * Yang berbeda dari template, semuanya karena data aplikasi memang berbeda:
 *  • Bobot nilai akhir memakai 40% P / 20% S / 40% K — sama dengan
 *    `compute_final_scores` dan `SCORE_WEIGHTS`; template Drive menulis
 *    0,3 / 0,3 untuk S dan K. Selisihnya dicatat pada lembar "Catatan",
 *    dan nilai akhir tidak pernah dihitung ulang di sini: diambil dari
 *    `v_final_scores` supaya laporan = layar = basis data.
 *  • Isi sel berupa nilai jadi, bukan rumus. Berkas laporan harus menunjukkan
 *    angka yang sama di perangkat mana pun.
 *  • Sel tanpa data dibiarkan kosong, bukan 0. Nol berarti "dinilai nol".
 *  • Cacat template tidak disalin: `AVERAGE(Q:T)`, `AVERAGE(I:AA)`,
 *    `SUM(AF23:AF23)/14`, `(B6+C6+D6++E6)`, dan `#REF!` pada KAP_rekap.
 */

// ------------------------------------------------------------
// Gaya
// ------------------------------------------------------------

const JUDUL: Gaya = { tebal: true, ukuran: 14, rata: "center" };
const SUBJUDUL: Gaya = { tebal: true, ukuran: 11 };
const KEPALA: Gaya = { tebal: true, rata: "center", garis: true, latar: "E2E8F0", bungkus: true };
const KEPALA_KECIL: Gaya = { tebal: true, ukuran: 9, rata: "center", garis: true, latar: "EDF2F7", bungkus: true };
const SEL: Gaya = { garis: true };
const ANGKA: Gaya = { garis: true, rata: "center", format: "0.00" };
const ANGKA_BULAT: Gaya = { garis: true, rata: "center", format: "0" };

/** Isi sel angka; undefined/null/NaN → null (kosong, bukan 0). */
function n(v: number | null | undefined): Sel {
  return v === null || v === undefined || !Number.isFinite(v) ? null : Math.round(v * 100) / 100;
}

/** Baris ketiga judul — sama bentuknya dengan template ("CILEGON, …"). */
function barisTempat(k: Konteks): string {
  const kota = (k.kota || "").trim().toUpperCase() || "CILEGON";
  return `${kota}, ${tanggalPanjang(k.kegiatan.start_date) || "—"}`;
}

/** Judul dua baris pertama (sama untuk semua lembar). */
function judulLembar(judul: string, k: Konteks): Sel[][] {
  return [
    [judul],
    [`${(k.pelatihan?.name ?? "DIKLAT").toUpperCase()}${k.kota ? ` UNIT ${k.kota.toUpperCase()}` : ""}`],
    [barisTempat(k)],
  ];
}

/** Peserta urut abjad — sama seperti urutan daftar di layar. */
function urutPeserta(k: Konteks): Konteks["peserta"] {
  return [...k.peserta].sort((a, b) => a.full_name.localeCompare(b.full_name, "id"));
}

/** Gaya tipis untuk seluruh baris data. */
function gayaBaris(gaya: Record<string, Gaya>, baris: number, panjang: number, kolomTeks: number) {
  for (let c = 0; c < panjang; c++) gaya[alamat(baris, c)] = c < kolomTeks ? SEL : ANGKA;
}

// ============================================================
// 1. REKAP KAP  →  "KAP" + "KAP_rekap"
// ============================================================

const ASPEK = [
  { kunci: "pengetahuan" as const, label: "Pengetahuan" },
  { kunci: "sikap" as const, label: "Sikap" },
  { kunci: "keterampilan" as const, label: "Keterampilan" },
];

/** Peta KAP: reg|tanggal|aspek → skor. */
function petaKap(k: Konteks) {
  const peta = new Map<string, number>();
  for (const r of k.kap) {
    if (!r.registration_id || !r.date || !r.aspect) continue;
    if (typeof r.score !== "number") continue;
    peta.set(`${r.registration_id}|${r.date.slice(0, 10)}|${r.aspect}`, r.score);
  }
  return peta;
}

/**
 * Sheet KAP — template: 4 kolom identitas, lalu 3 blok aspek × 6 kolom
 * (5 tanggal + Sub Total). Sub Total = AVERAGE kolom tanggal aspek itu.
 */
export function lembarKap(k: Konteks): Lembar {
  const peserta = urutPeserta(k);
  const tanggal = tanggalUnik(k.kap.map((r) => r.date)).slice(0, 5);
  const peta = petaKap(k);

  const data: Sel[][] = judulLembar("LIST PERKEMBANGAN KAP", k);
  data.push([]); // baris 4 kosong seperti template

  // Kepala tiga baris: baris 5 judul blok, baris 6 tanggal, baris 7 nama aspek.
  const b5: Sel[] = ["No PIN", "Nama", "P / L", "Utusan"];
  const b6: Sel[] = ["", "", "", ""];
  const b7: Sel[] = ["", "", "", ""];
  for (const a of ASPEK) {
    b5.push("TANGGAL");
    for (let i = 1; i < 5; i++) b5.push("");
    b5.push("Sub Total");
    for (let i = 0; i < 5; i++) b6.push(tanggalHari(tanggal[i]) ?? "");
    b6.push("");
    b7.push(a.label);
    for (let i = 1; i < 5; i++) b7.push("");
    b7.push("");
  }
  data.push(b5, b6, b7);

  const gaya: Record<string, Gaya> = {};
  const gabung: string[] = [];
  const totalKolom = 4 + ASPEK.length * 6;

  for (let r = 0; r < 3; r++) {
    gabung.push(`A${r + 1}:${alamat(r, totalKolom - 1)}`);
    gaya[alamat(r, 0)] = JUDUL;
  }

  // Identitas digabung vertikal baris 5–7.
  for (let c = 0; c < 4; c++) {
    gabung.push(`${alamat(4, c)}:${alamat(6, c)}`);
    gaya[alamat(4, c)] = KEPALA;
  }
  for (let blok = 0; blok < ASPEK.length; blok++) {
    const mulai = 4 + blok * 6;
    // "TANGGAL" menutupi 5 kolom tanggal; nama aspek ada di baris 7.
    gabung.push(`${alamat(4, mulai)}:${alamat(4, mulai + 4)}`);
    gaya[alamat(4, mulai)] = KEPALA;
    gabung.push(`${alamat(4, mulai + 5)}:${alamat(6, mulai + 5)}`);
    gaya[alamat(4, mulai + 5)] = KEPALA;
    for (let c = mulai; c < mulai + 6; c++) gaya[alamat(6, c)] = KEPALA_KECIL;
    for (let c = mulai; c < mulai + 5; c++) gaya[alamat(5, c)] = KEPALA_KECIL;
  }

  let baris = data.length;
  for (const p of peserta) {
    const isi: Sel[] = [p.reg_no ?? "", p.full_name, p.gender === "P" ? "P" : p.gender === "L" ? "L" : "", p.origin ?? ""];
    for (const a of ASPEK) {
      const nilaiTanggal: (number | null)[] = [];
      for (let i = 0; i < 5; i++) {
        const t = tanggal[i];
        const v = t ? (peta.get(`${p.id}|${t}|${a.kunci}`) ?? null) : null;
        nilaiTanggal.push(v);
        isi.push(n(v));
      }
      isi.push(n(rerata(nilaiTanggal))); // Sub Total = AVERAGE, bukan SUM
    }
    data.push(isi);
    gayaBaris(gaya, baris, isi.length, 4);
    baris += 1;
  }

  const kolom: Record<string, number> = { A: 8, B: 30, C: 6, D: 20 };
  for (let i = 0; i < totalKolom - 4; i++) kolom[hurufKolom(4 + i)] = (i + 1) % 6 === 0 ? 11 : 7;

  return { nama: "KAP", data, gaya, gabung, kolom, tinggi: { 4: 22, 5: 30, 6: 24 }, beku: 7 };
}

/**
 * Sheet KAP_rekap — template: No | NAMA | PMI | P | K | S | RATA2.
 *
 * Perhatikan urutan P, K, S pada template (bukan P, S, K) — disalin apa adanya
 * supaya kolomnya sama dengan berkas yang selama ini dipakai.
 */
export function lembarKapRekap(k: Konteks): Lembar {
  const peserta = urutPeserta(k);
  const tanggal = tanggalUnik(k.kap.map((r) => r.date)).slice(0, 5);
  const peta = petaKap(k);

  const data: Sel[][] = judulLembar("LIST PERKEMBANGAN KAP", k);
  data.push([]);
  data.push(["No.", "NAMA", "PMI", "P", "K", "S", "RATA2"]);

  const gaya: Record<string, Gaya> = {};
  const gabung = ["A1:G1", "A2:G2", "A3:G3"];
  for (let r = 0; r < 3; r++) gaya[alamat(r, 0)] = JUDUL;
  for (let c = 0; c < 7; c++) gaya[alamat(4, c)] = KEPALA;

  let baris = data.length;
  let no = 1;
  for (const p of peserta) {
    const aspek = (kunci: string) => rerata(tanggal.map((t) => peta.get(`${p.id}|${t}|${kunci}`) ?? null));
    const P = aspek("pengetahuan");
    const K = aspek("keterampilan");
    const S = aspek("sikap");
    data.push([no++, p.full_name, p.origin ?? "", n(P), n(K), n(S), n(rerata([P, S, K]))]);
    gayaBaris(gaya, baris, 7, 3);
    baris += 1;
  }

  return { nama: "KAP_rekap", data, gaya, gabung, kolom: { A: 6, B: 32, C: 26, D: 10, E: 10, F: 10, G: 10 }, beku: 5 };
}

// ============================================================
// 2. NILAI SIKAP  →  "Nilai Sikap-detail" + "Nilai Sikap-rekap"
// ============================================================

const ITEM_SIKAP = [
  { kunci: "disiplin" as const, label: "disiplin" },
  { kunci: "kesopanan" as const, label: "Kesopanan" },
  { kunci: "motivasi" as const, label: "Motivasi" },
  { kunci: "kerjasama" as const, label: "Kerjasama" },
  { kunci: "kreativitas" as const, label: "Kreativitas" },
];

/** reg|tanggal → baris sikap. */
function petaSikap(k: Konteks) {
  const peta = new Map<string, Konteks["sikap"][number]>();
  for (const r of k.sikap) {
    if (!r.registration_id || !r.date) continue;
    peta.set(`${r.registration_id}|${r.date.slice(0, 10)}`, r);
  }
  return peta;
}

/**
 * Detail: satu blok 6 kolom per tanggal (5 indikator + Total = SUM), maksimal
 * 6 blok seperti template (23–29 April).
 */
export function lembarSikapDetail(k: Konteks): Lembar {
  const peserta = urutPeserta(k);
  const tanggal = tanggalUnik(k.sikap.map((r) => r.date)).slice(0, 6);
  const peta = petaSikap(k);
  const petaKolom = new Map(tanggal.map((t, i) => [t, i]));

  const data: Sel[][] = judulLembar("NILAI SIKAP", k);
  data.push([]);

  // Baris 5: blok "No PIN / Nama / Utusan" + label tanggal; baris 6: tanggal;
  // baris 7: nama indikator.
  const b5: Sel[] = ["No PIN", "Nama", "Utusan"];
  const b6: Sel[] = ["", "", ""];
  const b7: Sel[] = ["", "", ""];
  for (const t of tanggal) {
    b5.push("TANGGAL");
    for (let i = 1; i < 6; i++) b5.push("");
    b6.push(tanggalPanjang(t));
    for (let i = 1; i < 6; i++) b6.push("");
    for (const it of ITEM_SIKAP) b7.push(it.label);
    b7.push("Total");
  }
  data.push(b5, b6, b7);

  const gaya: Record<string, Gaya> = {};
  const gabung: string[] = [];
  const totalKolom = 3 + tanggal.length * 6;

  for (let r = 0; r < 3; r++) {
    gabung.push(`A${r + 1}:${alamat(r, Math.max(totalKolom - 1, 2))}`);
    gaya[alamat(r, 0)] = JUDUL;
  }
  for (let c = 0; c < 3; c++) {
    gabung.push(`${alamat(4, c)}:${alamat(6, c)}`);
    gaya[alamat(4, c)] = KEPALA;
  }
  for (let blok = 0; blok < tanggal.length; blok++) {
    const mulai = 3 + blok * 6;
    gabung.push(`${alamat(4, mulai)}:${alamat(4, mulai + 5)}`);
    gaya[alamat(4, mulai)] = KEPALA;
    gabung.push(`${alamat(5, mulai)}:${alamat(5, mulai + 5)}`);
    gaya[alamat(5, mulai)] = KEPALA_KECIL;
    for (let c = mulai; c < mulai + 6; c++) gaya[alamat(6, c)] = KEPALA_KECIL;
  }

  let baris = data.length;
  for (const p of peserta) {
    const isi: Sel[] = [p.reg_no ?? "", p.full_name, p.origin ?? ""];
    for (const t of tanggal) {
      const r = peta.get(`${p.id}|${t}`);
      const nilai = ITEM_SIKAP.map((it) => (r ? (r[it.kunci] ?? null) : null));
      for (const v of nilai) isi.push(n(v));
      // Total = SUM kelima indikator (template), bukan rata-rata.
      isi.push(n(jumlah(nilai)));
    }
    data.push(isi);
    gayaBaris(gaya, baris, isi.length, 3);
    baris += 1;
  }
  void petaKolom;

  const kolom: Record<string, number> = { A: 8, B: 30, C: 20 };
  for (let i = 0; i < tanggal.length * 6; i++) kolom[hurufKolom(3 + i)] = 9;

  return { nama: "Nilai Sikap-detail", data, gaya, gabung, kolom, tinggi: { 4: 22, 5: 30, 6: 26 }, beku: 7 };
}

/**
 * Rekap: Total per tanggal + RATA2.
 *
 * Template mengambil Total tiap tanggal dari sheet detail (J8, P8, …) lalu
 * merata-ratakannya. Di sini Total dihitung dari indikator yang sama, jadi
 * hasilnya identik tanpa bergantung pada urutan lembar.
 */
export function lembarSikapRekap(k: Konteks): Lembar {
  const peserta = urutPeserta(k);
  const tanggal = tanggalUnik(k.sikap.map((r) => r.date)).slice(0, 8);
  const peta = petaSikap(k);

  const data: Sel[][] = judulLembar("NILAI SIKAP", k);
  data.push([]);
  data.push(["", "NAMA", "PMI", ...tanggal.map((t) => tanggalHari(t) ?? tanggalPendek(t)), "RATA2"]);

  const gaya: Record<string, Gaya> = {};
  const gabung = [`A1:${alamat(0, 3 + tanggal.length)}`, `A2:${alamat(1, 3 + tanggal.length)}`, `A3:${alamat(2, 3 + tanggal.length)}`];
  for (let r = 0; r < 3; r++) gaya[alamat(r, 0)] = JUDUL;
  for (let c = 0; c < 4 + tanggal.length; c++) gaya[alamat(4, c)] = KEPALA;

  let baris = data.length;
  let no = 1;
  for (const p of peserta) {
    const nilai = tanggal.map((t) => {
      const r = peta.get(`${p.id}|${t}`);
      if (!r) return null;
      if (typeof r.total === "number") return r.total;
      return jumlah([r.disiplin, r.kesopanan, r.motivasi, r.kerjasama, r.kreativitas]);
    });
    data.push([no++, p.full_name, p.origin ?? "", ...nilai.map((v) => n(v)), n(rerata(nilai))]);
    gayaBaris(gaya, baris, 4 + tanggal.length, 3);
    baris += 1;
  }

  const kolom: Record<string, number> = { A: 6, B: 32, C: 24 };
  for (let i = 0; i < tanggal.length; i++) kolom[hurufKolom(3 + i)] = 9;
  kolom[hurufKolom(3 + tanggal.length)] = 10;

  return { nama: "Nilai Sikap-rekap", data, gaya, gabung, kolom, beku: 5 };
}

// ============================================================
// 3. TRANSKRIP NILAI  →  "Nilai Akhir"
// ============================================================

/**
 * Kolom kiri (A–G): NO Sert., No PIN, Nama, Prodi, PRE, POST, % kenaikan.
 * Kolom tes materi H–Z dibagi tiga kelompok (A/B/C) pada template; di sini
 * kolomnya mengikuti kode materi yang benar-benar ada di jadwal kegiatan,
 * lalu kolom AA–AL tetap seperti template.
 */
export function lembarTranskrip(k: Konteks): Lembar {
  const peserta = urutPeserta(k);

  const pre = new Map<string, number>();
  const post = new Map<string, number>();
  const harian = new Map<string, number>();
  for (const t of k.tes) {
    if (!t.registration_id || typeof t.score !== "number") continue;
    if (t.kind === "pretest") pre.set(t.registration_id, t.score);
    else if (t.kind === "posttest") post.set(t.registration_id, t.score);
    else if (t.kind === "daily") {
      const kunci = kunciMateri(t.material_code);
      if (!kunci) continue;
      harian.set(`${t.registration_id}|${kunci}`, t.score);
    }
  }

  const simulasi = new Map<string, Map<number, number>>();
  for (const s of k.simulasi) {
    if (!s.registration_id || typeof s.score !== "number" || typeof s.sim_no !== "number") continue;
    const m = simulasi.get(s.registration_id) ?? new Map<number, number>();
    m.set(s.sim_no, s.score);
    simulasi.set(s.registration_id, m);
  }

  const skor = new Map(k.skor.map((s) => [s.registration_id, s]));
  const sert = new Map(
    k.sertifikat.filter((s) => s.registration_id).map((s) => [s.registration_id as string, s])
  );

  const materi = k.materi.slice(0, 20);
  const kodeMateri = materi.map((m) => m.kode);
  const jumlahHarian = Math.max(kodeMateri.length, 1);

  const data: Sel[][] = judulLembar("REKAP NILAI", k);
  data.push([]);

  const idxMateri = 7; // H
  const idxRerataP = idxMateri + jumlahHarian; // AA bila 20 materi
  const idxSim1 = idxRerataP + 1;
  const idxSim2 = idxRerataP + 2;
  const idxTotalK = idxRerataP + 3;
  const idxTotalS = idxRerataP + 4;
  const idxNilai = idxRerataP + 5;
  const idxP = idxRerataP + 6;
  const idxS = idxRerataP + 7;
  const idxK = idxRerataP + 8;
  const idxTotal = idxRerataP + 9;
  const idxKet = idxRerataP + 10;
  const kolomTerakhir = idxKet;

  // Kepala tabel, mengikuti tata letak template per kolom:
  //   5  judul blok (NO Sert. … KET, judul tes materi, NILAI KTRMPLN, Nilai Akhir)
  //   6  sub-judul (Simulasi 1/2, P, S, K, TOTAL)
  //   7  kode materi
  //   8  nama materi
  //   9  bobot P/S/K/TOTAL
  const b5: Sel[] = new Array(kolomTerakhir + 1).fill(null);
  b5[0] = "NO Sert.";
  b5[1] = "No PIN";
  b5[2] = "Nama";
  b5[3] = "Prodi";
  b5[4] = "PRE TEST";
  b5[5] = "POST TEST";
  b5[6] = "% Kenaikan Pre & Post Test";
  b5[idxRerataP] = "Rata-Rata Nilai Pengetahuan";
  b5[idxSim1] = "NILAI KTRMPLN";
  b5[idxTotalK] = "Total Nilai Rata-rata KTRMPLN  ";
  b5[idxTotalS] = "Total Nilai Rata-rata SIKAP";
  b5[idxNilai] = "Nilai Akhir";
  b5[idxKet] = "KET";
  // Judul blok tes materi pada sel pertama bloknya — tanpa ini, penggabungan
  // H5:… dimulai dari sel kosong dan judulnya tidak muncul di Excel.
  b5[idxMateri] = jumlahHarian > 1 ? "TES MATERI" : (materi[0]?.nama ?? "TES MATERI");

  const b6: Sel[] = new Array(kolomTerakhir + 1).fill(null);
  b6[1] = "Skala 4";
  b6[2] = "Skala 3";
  b6[3] = "Skala 2";
  b6[4] = "Skala 1";
  b6[5] = "Sangat Baik";
  b6[6] = "Baik";
  b6[7] = "Cukup";
  b6[8] = "Buruk";
  b6[9] = "Baik";
  b6[10] = "Kurang Baik";
  b6[idxSim1] = "Simulasi 1";
  b6[idxSim2] = "Simulasi 2";
  b6[idxP] = "P";
  b6[idxS] = "S";
  b6[idxK] = "K";
  b6[idxTotal] = "TOTAL";

  const b7: Sel[] = new Array(kolomTerakhir + 1).fill(null);
  materi.forEach((m, i) => {
    b7[idxMateri + i] = m.kode;
  });

  const b8: Sel[] = new Array(kolomTerakhir + 1).fill(null);
  materi.forEach((m, i) => {
    b8[idxMateri + i] = m.nama;
  });

  const b9: Sel[] = new Array(kolomTerakhir + 1).fill(null);
  b9[idxP] = 0.4;
  b9[idxS] = 0.2;
  b9[idxK] = 0.4;
  b9[idxTotal] = 1;

  data.push(b5, b6, b7, b8, b9);

  const gaya: Record<string, Gaya> = {};
  const gabung: string[] = [];
  for (let r = 0; r < 3; r++) {
    gabung.push(`A${r + 1}:${alamat(r, kolomTerakhir)}`);
    gaya[alamat(r, 0)] = JUDUL;
  }

  // Kolom kiri digabung vertikal baris 5–6.
  for (const c of [0, 1, 2, 3, 4, 5, 6]) {
    gabung.push(`${alamat(4, c)}:${alamat(5, c)}`);
    gaya[alamat(4, c)] = KEPALA;
  }
  // Blok tes materi: judul baris 5, kode baris 7, nama baris 8.
  gabung.push(`${alamat(4, idxMateri)}:${alamat(4, idxMateri + jumlahHarian - 1)}`);
  gaya[alamat(4, idxMateri)] = KEPALA;
  for (let i = 0; i < jumlahHarian; i++) gaya[alamat(6, idxMateri + i)] = KEPALA_KECIL;
  for (let i = 0; i < jumlahHarian; i++) gaya[alamat(7, idxMateri + i)] = { ...SEL, ukuran: 8, bungkus: true };

  // NILAI KTRMPLN membungkus Simulasi 1 & 2.
  gabung.push(`${alamat(4, idxSim1)}:${alamat(4, idxSim2)}`);
  gaya[alamat(4, idxSim1)] = KEPALA;
  for (const c of [idxRerataP, idxTotalK, idxTotalS, idxNilai, idxKet]) gaya[alamat(4, c)] = KEPALA;

  // Nilai Akhir membungkus P/S/K/TOTAL; bobotnya ada di baris 9.
  gabung.push(`${alamat(4, idxNilai)}:${alamat(4, idxKet - 1)}`);
  for (const c of [idxSim1, idxSim2]) gaya[alamat(5, c)] = KEPALA_KECIL;
  for (const c of [idxP, idxS, idxK, idxTotal]) {
    gaya[alamat(5, c)] = KEPALA_KECIL;
    gaya[alamat(8, c)] = KEPALA_KECIL;
  }
  gaya[alamat(8, idxTotal)] = { ...KEPALA_KECIL, format: "0" };

  let baris = data.length;
  for (const p of peserta) {
    const s = skor.get(p.id);
    const pre1 = pre.get(p.id) ?? null;
    const post1 = post.get(p.id) ?? null;
    const naik =
      typeof pre1 === "number" && pre1 !== 0 && typeof post1 === "number"
        ? ((post1 - pre1) / pre1) * 100
        : null;

    const isi: Sel[] = [
      sert.get(p.id)?.cert_number ?? "",
      p.reg_no ?? "",
      p.full_name,
      p.institution ?? p.origin ?? "",
      n(pre1),
      n(post1),
      n(naik),
    ];
    const nilaiHarian: (number | null)[] = [];
    for (const m of materi) {
      const v = harian.get(`${p.id}|${m.kunci}`) ?? null;
      nilaiHarian.push(v);
      isi.push(n(v));
    }
    for (let i = materi.length; i < jumlahHarian; i++) isi.push(null);

    const mSim = simulasi.get(p.id);
    const sim1 = mSim?.get(1) ?? null;
    const sim2 = mSim?.get(2) ?? null;

    // Rata-rata pengetahuan = AVERAGE(H:Z) pada template.
    const rerataP = rerata(nilaiHarian);
    // Total keterampilan = AB + AC (rata-rata simulasi) — sama seperti template.
    const totalK = rerata([sim1, sim2]);

    // Nilai akhir diambil dari v_final_scores bila ada; kalau belum dihitung,
    // dihitung dengan bobot aplikasi 40/20/40 dan ditandai di lembar Catatan.
    const P = s?.knowledge_score ?? rerataP;
    const S = s?.attitude_score ?? null;
    const K = s?.skill_score ?? totalK;
    const akhir =
      s?.final_score ??
      (typeof P === "number" && typeof S === "number" && typeof K === "number"
        ? bulat(P * 0.4 + S * 0.2 + K * 0.4)
        : null);

    isi.push(
      n(rerataP),
      n(sim1),
      n(sim2),
      n(totalK),
      n(S),
      n(akhir),
      n(typeof P === "number" ? P * 0.4 : null),
      n(typeof S === "number" ? S * 0.2 : null),
      n(typeof K === "number" ? K * 0.4 : null),
      n(akhir),
      s ? (s.is_passed ? "LULUS" : "TIDAK LULUS") : null
    );

    data.push(isi);
    gayaBaris(gaya, baris, isi.length, 4);
    baris += 1;
  }

  // Rata-rata kelas — template: SUM(…)/jumlah peserta. Dihitung dari angka yang
  // tampil agar hasilnya sama dengan yang bisa dilihat pembaca.
  const barisAwalData = 9; // indeks 0-based baris data pertama
  const kolomRerata = [
    idxRerataP, idxSim1, idxSim2, idxTotalK, idxTotalS, idxNilai, idxP, idxS, idxK, idxTotal,
  ];
  const awalRerata = data.length;
  const barisRerata: Sel[] = new Array(kolomTerakhir + 1).fill(null);
  // Label ada di kolom D (Prodi) seperti template baris 24, bukan menimpa angka.
  barisRerata[3] = "Nilai Rata-rata kelas";
  for (const c of kolomRerata) {
    const nilaiKolom = data
      .slice(barisAwalData, barisAwalData + peserta.length)
      .map((r) => r[c])
      .filter((v): v is number => typeof v === "number");
    barisRerata[c] = nilaiKolom.length ? n(rerata(nilaiKolom)) : null;
  }
  data.push(barisRerata);
  for (let c = 0; c <= kolomTerakhir; c++) gaya[alamat(awalRerata, c)] = { ...SEL, tebal: true };
  gaya[alamat(awalRerata, 3)] = { ...SEL, tebal: true, rata: "right" };

  // Standar Minimum Kelulusan.
  data.push([]);
  const barisSmk = data.length;
  data.push([null, null, null, "Standar Minimum Kelulusan (SMK)", n(k.smk), null, null, n(k.smk)]);
  gaya[alamat(barisSmk, 3)] = { ...SEL, tebal: true, rata: "right" };
  gaya[alamat(barisSmk, 4)] = { ...ANGKA, tebal: true };
  gaya[alamat(barisSmk, 7)] = { ...ANGKA, tebal: true };

  // Daftar materi di bawah tabel: kode + nama, seperti baris 8 template.
  if (k.materi.length) {
    data.push([]);
    const awalMateri = data.length;
    data.push(["DAFTAR MATERI"]);
    gaya[alamat(awalMateri, 0)] = SUBJUDUL;
    k.materi.slice(0, 20).forEach((m, i) => {
      const r = awalMateri + 1 + i;
      data.push([m.kode, m.nama]);
      gaya[alamat(r, 0)] = { ...SEL, tebal: true, rata: "center" };
      gaya[alamat(r, 1)] = SEL;
      data[r] = [m.kode, m.nama];
    });
  }

  const kolom: Record<string, number> = {};
  for (let i = 0; i <= kolomTerakhir; i++) {
    kolom[hurufKolom(i)] = i === 2 ? 30 : i < 4 ? 16 : i === idxMateri ? 9 : 10;
  }

  return { nama: "Nilai Akhir", data, gaya, gabung, kolom, tinggi: { 4: 34, 5: 26, 6: 24 }, beku: 9 };
}

// ============================================================
// 4. TABULASI EVALUASI  →  "Evaluasi Harian" + "Evaluasi Akhir"
// ============================================================

/**
 * Satu blok tabulasi — susunannya sama dengan sheet "Hari pertama" template:
 * kepala dua baris (digabung), butir per skala, baris Jumlah, lalu
 * Prosentase (%), Nilai, dan Range sebagai teks hasil IF bertingkat.
 *
 * Semua indeks baris dihitung dari `data.length` saat sel digabung, bukan dari
 * penghitung terpisah — supaya gabungan sel tidak pernah bergeser satu baris.
 */
function blokTabulasi(
  data: Sel[][],
  gaya: Record<string, Gaya>,
  gabung: string[],
  judul: string,
  baris: HasilTabulasi[],
  opsi?: { label?: string; catatan?: string[] }
): void {
  data.push([judul]);
  gaya[alamat(data.length - 1, 0)] = SUBJUDUL;

  if (opsi?.label) {
    data.push([opsi.label]);
    gaya[alamat(data.length - 1, 0)] = SEL;
  }

  const rKepala = data.length;
  data.push(["Butir Pernyataan", "Jumlah Responden", null, null, null, "Total Persentase (dalam %)", null, null, null, "Kesimpulan", null]);
  data.push([null, "Skala 4", "Skala 3", "Skala 2", "Skala 1", "Sangat Baik", "Baik", "Cukup", "Buruk", "Baik", "Kurang Baik"]);
  for (let c = 0; c < 11; c++) {
    gaya[alamat(rKepala, c)] = KEPALA_KECIL;
    gaya[alamat(rKepala + 1, c)] = KEPALA_KECIL;
  }
  gabung.push(`${alamat(rKepala, 0)}:${alamat(rKepala + 1, 0)}`);
  gabung.push(`${alamat(rKepala, 1)}:${alamat(rKepala, 4)}`);
  gabung.push(`${alamat(rKepala, 5)}:${alamat(rKepala, 8)}`);
  gabung.push(`${alamat(rKepala, 9)}:${alamat(rKepala, 10)}`);

  const totalSkala: [number, number, number, number] = [0, 0, 0, 0];
  for (const b of baris) {
    const [s4, s3, s2, s1] = b.skala;
    totalSkala[0] += s4;
    totalSkala[1] += s3;
    totalSkala[2] += s2;
    totalSkala[3] += s1;
    const r = data.length;
    if (!b.jumlah) {
      // Tidak ada jawaban: hanya skala yang diisi 0 (memang nol responden),
      // persentase dibiarkan kosong karena tidak ada yang bisa dibagi.
      data.push([b.butir, s4, s3, s2, s1, null, null, null, null, null, null]);
    } else {
      const pct = (v: number) => bulat((v / b.jumlah) * 100, 2);
      const sangat = pct(s4);
      const baik = pct(s3);
      const cukup = pct(s2);
      const buruk = pct(s1);
      data.push([
        b.butir, s4, s3, s2, s1,
        n(sangat), n(baik), n(cukup), n(buruk),
        n(sangat !== null && baik !== null ? bulat(sangat + baik, 2) : null),
        n(cukup !== null && buruk !== null ? bulat(cukup + buruk, 2) : null),
      ]);
    }
    for (let c = 0; c < 11; c++) gaya[alamat(r, c)] = c === 0 ? SEL : ANGKA_BULAT;
  }

  const rJumlah = data.length;
  data.push(["Jumlah", totalSkala[0], totalSkala[1], totalSkala[2], totalSkala[3], null, null, null, null, null, null]);
  for (let c = 0; c < 11; c++) gaya[alamat(rJumlah, c)] = { ...SEL, tebal: true, latar: "F1F5F9" };

  // Prosentase (%) = rata-rata (Sangat Baik + Baik) tiap butir; Nilai = ÷ 40.
  // Rumus ini sama dengan J17/J18 template.
  const ringkas = ringkasanTabulasi(baris);
  for (const [label, nilai, labelRangeTeks] of [
    ["Prosentase (%)", [ringkas.persenBaik, ringkas.persenKurang], null],
    ["Nilai", [ringkas.nilaiBaik, ringkas.nilaiKurang], null],
    ["Range:", null, [labelRange(ringkas.nilaiBaik), labelRange(ringkas.nilaiKurang)]],
  ] as const) {
    const r = data.length;
    const isi: Sel[] = [label, ...new Array(8).fill(null)];
    if (nilai) isi.push(n(nilai[0]), n(nilai[1]));
    else isi.push(labelRangeTeks?.[0] ?? null, labelRangeTeks?.[1] ?? null);
    data.push(isi);
    gaya[alamat(r, 0)] = { ...SEL, tebal: true };
    if (nilai) {
      gaya[alamat(r, 9)] = ANGKA;
      gaya[alamat(r, 10)] = ANGKA;
    } else {
      gaya[alamat(r, 9)] = { ...SEL, tebal: true, rata: "center" };
      gaya[alamat(r, 10)] = { ...SEL, tebal: true, rata: "center" };
    }
  }

  if (opsi?.catatan?.length) {
    data.push([]);
    data.push(["Kritik dan saran peserta"]);
    gaya[alamat(data.length - 1, 0)] = SUBJUDUL;
    opsi.catatan.forEach((isi, i) => {
      data.push([`${i + 1}. ${isi}`]);
    });
  }

  data.push([]);
}

/**
 * Evaluasi Harian — template memisahkan dua blok:
 *   • Umum (5 butir: keadaan, pelayanan panitia, fasilitas, waktu, pemahaman).
 *   • Pelatih Harian (13 indikator) dengan judul "Nama Pelatih:" dan "Materi:".
 *
 * Template mengulang blok pelatih untuk tiap pertemuan. Di sini blok diulang
 * per pelatih yang mengampu sesi, karena form `harian_pelatih` di aplikasi
 * menyimpan `subject_trainer_id` — jadi angkanya memang milik pelatih itu.
 */
export function lembarEvaluasiHarian(k: Konteks): Lembar {
  const data: Sel[][] = [];
  const gaya: Record<string, Gaya> = {};
  const gabung: string[] = [];

  data.push(["Tabulasi Perhitungan Evaluasi"]);
  gaya[alamat(0, 0)] = JUDUL;
  gabung.push("A1:K1");
  data.push([`${k.kegiatan.name}${k.kegiatan.batch ? ` — ${k.kegiatan.batch}` : ""}`]);
  gaya[alamat(1, 0)] = SUBJUDUL;
  gabung.push("A2:K2");
  data.push([]);

  const umum = tabulasi(k.evaluasi, "harian_umum");
  blokTabulasi(data, gaya, gabung, "Evaluasi Harian — Umum", umum);

  // Kelompokkan jawaban pelatih per subject_trainer_id.
  const idPelatih = [
    ...new Set(
      k.evaluasi
        .filter((e) => e.form_type === "harian_pelatih" && e.subject_trainer_id)
        .map((e) => e.subject_trainer_id as string)
    ),
  ];
  const namaPelatih = new Map<string, string>();
  for (const s of k.sesi) if (s.trainer_id && s.trainer_nama) namaPelatih.set(s.trainer_id, s.trainer_nama);

  if (!idPelatih.length) {
    // Tidak ada evaluasi pelatih: satu blok kosong supaya bentuk tabel tetap
    // sama dengan template dan pembaca tahu kolomnya kosong, bukan hilang.
    blokTabulasi(data, gaya, gabung, "Pelatih Harian", tabulasi(k.evaluasi, "harian_pelatih"), {
      label: "Nama Pelatih : —    Materi : —",
    });
  } else {
    for (const id of idPelatih) {
      const nama = namaPelatih.get(id) ?? "Pelatih";
      const materiPelatih = [
        ...new Set(k.sesi.filter((s) => s.trainer_id === id && s.material_name).map((s) => s.material_name as string)),
      ];
      const jawabanPelatih = k.evaluasi.filter((e) => e.form_type === "harian_pelatih" && e.subject_trainer_id === id);
      blokTabulasi(data, gaya, gabung, "Pelatih Harian", tabulasi(jawabanPelatih, "harian_pelatih"), {
        label: `Nama Pelatih : ${nama}    Materi : ${materiPelatih.join(", ") || "—"}`,
        catatan: komentarUnik(jawabanPelatih, "harian_pelatih", 20),
      });
    }
  }

  return {
    nama: "Evaluasi Harian",
    data,
    gaya,
    gabung,
    kolom: { A: 54, B: 8, C: 8, D: 8, E: 8, F: 10, G: 9, H: 9, I: 9, J: 9, K: 11 },
  };
}

/**
 * Evaluasi Akhir — 10 butir, Projentase, Nilai, Range, lalu pertanyaan
 * penerapan (Ya/Tidak/Ragu-Ragu) dan daftar alasan.
 */
export function lembarEvaluasiAkhir(k: Konteks): Lembar {
  const data: Sel[][] = [];
  const gaya: Record<string, Gaya> = {};
  const gabung: string[] = [];

  data.push(["TABULASI PERHITUNGAN EVALUASI AKHIR"]);
  gaya[alamat(0, 0)] = JUDUL;
  gabung.push("A1:K1");
  data.push([`${k.kegiatan.name}${k.kegiatan.batch ? ` — ${k.kegiatan.batch}` : ""}`]);
  gaya[alamat(1, 0)] = SUBJUDUL;
  gabung.push("A2:K2");
  data.push([]);

  const butir = tabulasi(k.evaluasi, "akhir");
  blokTabulasi(data, gaya, gabung, "Evaluasi Akhir", butir);

  // Pertanyaan penerapan. Formulir aplikasi belum punya butir Ya/Tidak/Ragu,
  // jadi kolomnya ditampilkan lengkap dengan judul template tetapi isinya
  // kosong — lebih jujur daripada mengisi angka karangan.
  data.push([]);
  let baris = data.length;
  data.push(["PERTANYAAN", null, null, null, null, "JUMLAH RESPONDEN", null, null, "TOTAL PERSENTASE", null, null]);
  data.push([
    "Apakah anda akan menerapkan Pengetahuan dan Keterampilan yang di dapat selama pelatihan ini?",
    null, null, null, null, "Ya", "Tidak", "Ragu-Ragu", "Ya", "Tidak", "Ragu-Ragu",
  ]);
  for (let c = 0; c < 11; c++) {
    gaya[alamat(baris, c)] = KEPALA_KECIL;
    gaya[alamat(baris + 1, c)] = KEPALA_KECIL;
  }
  gabung.push(`${alamat(baris, 0)}:${alamat(baris + 1, 0)}`);
  gabung.push(`${alamat(baris, 1)}:${alamat(baris, 4)}`);
  gabung.push(`${alamat(baris, 5)}:${alamat(baris, 7)}`);
  gabung.push(`${alamat(baris, 8)}:${alamat(baris, 10)}`);
  baris += 2;
  data.push(["Jumlah jawaban", null, null, null, null, null, null, null, null, null, null]);
  gaya[alamat(baris, 0)] = SEL;
  baris += 1;

  const alasan = komentarUnik(k.evaluasi, "akhir", 40);
  if (alasan.length) {
    baris += 1;
    data.push(["Alasan:"]);
    gaya[alamat(baris, 0)] = SUBJUDUL;
    baris += 1;
    alasan.forEach((isi, i) => {
      data.push([`${i + 1}. ${isi}`]);
    });
  }

  return {
    nama: "Evaluasi Akhir",
    data,
    gaya,
    gabung,
    kolom: { A: 58, B: 8, C: 8, D: 8, E: 8, F: 10, G: 9, H: 9, I: 9, J: 9, K: 11 },
  };
}

// ============================================================
// LEMBAR CATATAN — transparansi metode
// ============================================================

/**
 * Catatan: dari mana angka berasal, apa yang berbeda dari template, kueri mana
 * yang gagal, dan — untuk laporan per penilai — data siapa yang dihitung.
 * Laporan resmi tanpa ini mudah disalahpahami sebagai hasil hitung penuh
 * padahal ada sel kosong.
 */
export function lembarCatatan(k: Konteks, tambahan?: string[]): Lembar {
  const baris: Sel[][] = [
    ["CATATAN LAPORAN"],
    [],
    ["Kegiatan", k.kegiatan.name],
    ["Batch", k.kegiatan.batch ?? "—"],
    ["Jenis pelatihan", k.pelatihan?.name ?? "—"],
    ["Wilayah", k.kota || "—"],
    ["Periode", `${tanggalPanjang(k.kegiatan.start_date) || "—"} – ${tanggalPanjang(k.kegiatan.end_date) || "—"}`],
    ["Jumlah peserta", k.peserta.length],
    ["Standar Minimum Kelulusan (SMK)", k.smk],
    ["Penilai", k.penilai ? `${k.penilai.nama}${k.penilai.email ? ` (${k.penilai.email})` : ""}` : "Semua penilai (laporan kegiatan)"],
    [],
    ["RUMUS YANG DIPAKAI"],
    ["Nilai Akhir", "40% Pengetahuan + 20% Sikap + 40% Keterampilan (SCORE_WEIGHTS aplikasi)"],
    ["Sumber Nilai Akhir", "v_final_scores / compute_final_scores — angka yang sama dengan layar dan basis data"],
    ["KAP — Sub Total", "Rata-rata (AVERAGE) nilai satu aspek pada 5 tanggal, bukan jumlah"],
    ["Sikap — Total harian", "Jumlah (SUM) 5 indikator, mengikuti template"],
    ["Tes harian", "Rata-rata (AVERAGE) seluruh nilai tes materi"],
    ["Keterampilan", "Simulasi 1 + Simulasi 2 (rata-rata kedua simulasi)"],
    ["Kelulusan", "Nilai Akhir ≥ SMK"],
    ["Tabulasi evaluasi", "Persentase = jumlah skala ÷ total jawaban butir × 100; Nilai = Prosentase ÷ 40"],
    [],
    ["PERBEDAAN DENGAN TEMPLATE DRIVE"],
    ["Bobot Nilai Akhir", "Template menulis 0,4 / 0,3 / 0,3. Laporan ini memakai 0,4 / 0,2 / 0,4 agar sama dengan aplikasi dan basis data."],
    ["Sub Total KAP", "Template hanya menjumlah 4 dari 5 kolom (AVERAGE(Q:T)); di sini kelima tanggal ikut dihitung."],
    ["Rumus simulasi", "Template memakai AVERAGE(I:AA) yang melewatkan kolom H; di sini seluruh tes materi dihitung."],
    ["Isi sel", "Semua angka adalah nilai jadi, bukan rumus — tampil sama di perangkat mana pun."],
    ["Sel kosong", "Sel kosong berarti datanya belum ada, bukan bernilai nol."],
    [],
    ["LEMBAR YANG DISERTAKAN"],
    ["Rekap KAP", "KAP (rincian per tanggal) + KAP_rekap (ringkasan P/K/S)"],
    ["Nilai Sikap", "Nilai Sikap-detail (per tanggal) + Nilai Sikap-rekap"],
    ["Transkrip", "Nilai Akhir — PRE/POST, tes materi, simulasi, nilai akhir, SMK"],
    ["Evaluasi", "Evaluasi Harian + Evaluasi Akhir"],
  ];

  if (tambahan?.length) {
    baris.push([], ["CATATAN TAMBAHAN"]);
    for (const t of tambahan) baris.push([t]);
  }

  if (k.galat.length) {
    baris.push([], ["KUERI YANG GAGAL"]);
    for (const g of k.galat) baris.push([g]);
  } else {
    baris.push([], ["Status data", "Semua kueri berhasil dibaca."]);
  }

  baris.push([], ["Dibuat", tanggalPanjang(new Date().toISOString().slice(0, 10))]);

  const gaya: Record<string, Gaya> = { [alamat(0, 0)]: JUDUL };
  for (let r = 0; r < baris.length; r++) {
    const teks = String(baris[r][0] ?? "");
    if (/^[A-Z][A-Z\s()/]+$/.test(teks) && teks.length > 3) gaya[alamat(r, 0)] = SUBJUDUL;
    if (baris[r].length > 1) gaya[alamat(r, 0)] = { ...SEL, tebal: true };
  }

  return { nama: "Catatan", data: baris, gaya, kolom: { A: 34, B: 96 } };
}
