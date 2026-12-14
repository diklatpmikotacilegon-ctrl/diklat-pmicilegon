"use server";

import type { TugasRingkas } from "@/lib/penilaian/tugas";
import { revalidatePath } from "next/cache";
import { requireAdmin, requireStaff } from "@/lib/auth";
import { dariDatetimeLokalWib, formatDateTimeWib } from "@/lib/utils";
import type { ActionState } from "@/app/actions/diklat";
import { ITEM_FORM, kodeButir, totalSikap } from "@/lib/penilaian";
import { skorSel as skorSelWorksheet, type JenisWorksheet } from "@/lib/worksheet";
import {
  JUMLAH_BUTIR,
  PREFIX_FORM,
  bacaKodeButir,
  isScopeTugas,
  type FormEvaluasiBaku,
  type JenisPenilaian,
} from "@/lib/penilaian";

const ANGKA = (v: unknown) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

/** Ambil nilai mentah dari FormData sebagai angka yang sudah dibatasi 0–100. */
function skor(fd: FormData, key: string, max = 100) {
  const n = ANGKA(fd.get(key));
  if (n === null) return null;
  return Math.min(max, Math.max(0, n));
}

function butuhKegiatan(fd: FormData) {
  const kegiatan = String(fd.get("kegiatan_id") ?? "").trim();
  const reg = String(fd.get("registration_id") ?? "").trim();
  if (!kegiatan || !reg) return null;
  return { kegiatan, reg };
}

/**
 * Korelasi: setiap perubahan nilai harus langsung tercermin di
 * `final_assessments` (yang menjadi sumber halaman Nilai Akhir, export CSV,
 * dan sertifikat). Tanpa ini, nilai baru hanya terlihat setelah staf menekan
 * "Hitung nilai akhir".
 */
async function finalisasi(
  supabase: Awaited<ReturnType<typeof requireStaff>>["supabase"],
  registrationId: string
) {
  await supabase.rpc("finalize_registration_score" as never, { p_registration_id: registrationId } as never);
}

const revalidateNilai = (kegiatan: string) => {
  revalidatePath("/nilai");
  revalidatePath("/evaluasi");
  revalidatePath(`/kegiatan/${kegiatan}`);
  revalidatePath("/dashboard");
  revalidatePath("/penilaian");
  revalidatePath("/nilai-saya");
};

// ============================================================
// KAP (pengetahuan / sikap / keterampilan per hari)
// ============================================================
export async function simpanKap(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase, profile } = await requireStaff();
  const ids = butuhKegiatan(fd);
  if (!ids) return { ok: false, message: "Pilih peserta terlebih dahulu." };

  const date = String(fd.get("date") ?? "").trim() || new Date().toISOString().slice(0, 10);
  // Level mengikuti "LIST PERKEMBANGAN KAP" di template (per hari, bukan
  // per pelatih). Disimpan di notes agar tetap terbaca saat tabulasi.
  const level = String(fd.get("level") ?? "").trim();
  const catatan = [level, String(fd.get("notes") ?? "").trim()].filter(Boolean).join(" — ") || null;
  const rows = (
    [
      ["pengetahuan", skor(fd, "pengetahuan")],
      ["sikap", skor(fd, "sikap")],
      ["keterampilan", skor(fd, "keterampilan")],
    ] as const
  )
    .filter(([, v]) => v !== null)
    .map(([aspect, v]) => ({
      kegiatan_id: ids.kegiatan,
      registration_id: ids.reg,
      date,
      aspect,
      score: v as number,
      assessor_id: profile.id,
      notes: catatan,
    }));

  if (!rows.length) return { ok: false, message: "Isi minimal satu aspek nilai." };

  const { error } = await supabase.from("kap_records").upsert(rows as never, {
    onConflict: "registration_id,date,aspect",
  });
  if (error) return { ok: false, message: error.message };

  await finalisasi(supabase, ids.reg);
  revalidateNilai(ids.kegiatan);
  return { ok: true, message: `Nilai KAP ${date} tersimpan.` };
}

export async function hapusKap(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase } = await requireStaff();
  const id = String(fd.get("id") ?? "").trim();
  const kegiatan = String(fd.get("kegiatan_id") ?? "").trim();
  if (!id) return { ok: false, message: "Baris tidak dikenal." };

  const { data: hapus } = await supabase
    .from("kap_records")
    .delete()
    .eq("id", id)
    .select("registration_id");
  const reg = hapus?.[0]?.registration_id;
  if (reg) await finalisasi(supabase, reg);

  if (kegiatan) revalidateNilai(kegiatan);
  return { ok: true, message: "Catatan KAP dihapus." };
}

// ============================================================
// Pre/post test & tes materi harian
// ============================================================
export async function simpanTes(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase } = await requireStaff();
  const ids = butuhKegiatan(fd);
  if (!ids) return { ok: false, message: "Pilih peserta terlebih dahulu." };

  const kind = String(fd.get("kind") ?? "pretest");
  if (!["pretest", "posttest", "daily"].includes(kind)) {
    return { ok: false, message: "Jenis tes tidak dikenal." };
  }

  const correct = ANGKA(fd.get("correct"));
  const total = ANGKA(fd.get("total_questions"));
  if (correct === null || total === null || total <= 0) {
    return { ok: false, message: "Jumlah benar dan total soal wajib diisi (total > 0)." };
  }
  if (correct > total) return { ok: false, message: "Jumlah benar tidak boleh melebihi total soal." };

  const payload = {
    kegiatan_id: ids.kegiatan,
    registration_id: ids.reg,
    kind,
    // Pakai string kosong, bukan NULL: indeks unik (registration_id, kind,
    // material_code, date) tidak menganggap dua NULL sebagai bentrok.
    material_code: String(fd.get("material_code") ?? "").trim(),
    date: String(fd.get("date") ?? "").trim() || new Date().toISOString().slice(0, 10),
    correct,
    total_questions: total,
    score: Math.round((correct / total) * 10000) / 100,
  };

  const { error } = await supabase.from("test_results").upsert(payload as never, {
    onConflict: "registration_id,kind,material_code,date",
  });
  if (error) return { ok: false, message: error.message };

  revalidateNilai(ids.kegiatan);
  return { ok: true, message: `Nilai ${kind} tersimpan (${payload.score}).` };
}

export async function hapusTes(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase } = await requireStaff();
  const id = String(fd.get("id") ?? "").trim();
  const kegiatan = String(fd.get("kegiatan_id") ?? "").trim();
  if (!id) return { ok: false, message: "Baris tidak dikenal." };

  const { error } = await supabase.from("test_results").delete().eq("id", id);
  if (error) return { ok: false, message: error.message };

  if (kegiatan) revalidateNilai(kegiatan);
  return { ok: true, message: "Nilai tes dihapus." };
}

// ============================================================
// Simulasi praktik
// ============================================================
export async function simpanSimulasi(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase, profile } = await requireStaff();
  const ids = butuhKegiatan(fd);
  if (!ids) return { ok: false, message: "Pilih peserta terlebih dahulu." };

  const simNo = ANGKA(fd.get("sim_no"));
  const nilai = skor(fd, "score");
  if (!simNo || simNo < 1) return { ok: false, message: "Nomor simulasi wajib diisi." };
  if (nilai === null) return { ok: false, message: "Nilai simulasi wajib diisi." };

  const { error } = await supabase.from("simulation_scores").upsert(
    {
      kegiatan_id: ids.kegiatan,
      registration_id: ids.reg,
      sim_no: simNo,
      score: nilai,
      assessor_id: profile.id,
      notes: String(fd.get("notes") ?? "").trim() || null,
    } as never,
    { onConflict: "registration_id,sim_no" }
  );
  if (error) return { ok: false, message: error.message };

  revalidateNilai(ids.kegiatan);
  return { ok: true, message: `Nilai simulasi ${simNo} tersimpan.` };
}

export async function hapusSimulasi(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase } = await requireStaff();
  const id = String(fd.get("id") ?? "").trim();
  const kegiatan = String(fd.get("kegiatan_id") ?? "").trim();
  if (!id) return { ok: false, message: "Baris tidak dikenal." };

  const { error } = await supabase.from("simulation_scores").delete().eq("id", id);
  if (error) return { ok: false, message: error.message };
  if (kegiatan) revalidateNilai(kegiatan);
  return { ok: true, message: "Nilai simulasi dihapus." };
}

// ============================================================
// Skor sikap harian (5 item)
// ============================================================
export async function simpanSikap(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase, profile } = await requireStaff();
  const ids = butuhKegiatan(fd);
  if (!ids) return { ok: false, message: "Pilih peserta terlebih dahulu." };

  const item = {
    disiplin: skor(fd, "disiplin"),
    kesopanan: skor(fd, "kesopanan"),
    motivasi: skor(fd, "motivasi"),
    kerjasama: skor(fd, "kerjasama"),
    kreativitas: skor(fd, "kreativitas"),
  };
  const terisi = Object.values(item).filter((v) => v !== null) as number[];
  if (!terisi.length) return { ok: false, message: "Isi minimal satu item sikap." };

  const total = Math.round((terisi.reduce((a, b) => a + b, 0) / terisi.length) * 100) / 100;

  const { error } = await supabase.from("attitude_scores").upsert(
    {
      kegiatan_id: ids.kegiatan,
      registration_id: ids.reg,
      date: String(fd.get("date") ?? "").trim() || new Date().toISOString().slice(0, 10),
      disiplin: item.disiplin ?? 0,
      kesopanan: item.kesopanan ?? 0,
      motivasi: item.motivasi ?? 0,
      kerjasama: item.kerjasama ?? 0,
      kreativitas: item.kreativitas ?? 0,
      total,
      assessor_id: profile.id,
    } as never,
    { onConflict: "registration_id,date" }
  );
  if (error) return { ok: false, message: error.message };

  revalidateNilai(ids.kegiatan);
  return { ok: true, message: `Skor sikap tersimpan (rata-rata ${total}).` };
}

export async function hapusSikap(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase } = await requireStaff();
  const id = String(fd.get("id") ?? "").trim();
  const kegiatan = String(fd.get("kegiatan_id") ?? "").trim();
  if (!id) return { ok: false, message: "Baris tidak dikenal." };

  const { error } = await supabase.from("attitude_scores").delete().eq("id", id);
  if (error) return { ok: false, message: error.message };
  if (kegiatan) revalidateNilai(kegiatan);
  return { ok: true, message: "Skor sikap dihapus." };
}

// ============================================================
// Tugas input nilai tanpa login
// ============================================================
const abc = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
function buatToken() {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => abc[b % abc.length]).join("");
}

export async function buatTugasNilai(
  _prev: ActionState,
  fd: FormData
): Promise<ActionState & { token?: string; tautan?: string }> {
  const { supabase, profile } = await requireAdmin();
  const kegiatan = String(fd.get("kegiatan_id") ?? "").trim();
  const nama = String(fd.get("assignee_name") ?? "").trim();
  const scope = String(fd.get("scope") ?? "kap");
  const mulai = String(fd.get("starts_at") ?? "").trim();
  const selesai = String(fd.get("expires_at") ?? "").trim();
  const satuPeserta = String(fd.get("registration_id") ?? "").trim();

  if (!kegiatan) return { ok: false, message: "Kegiatan tidak dikenal." };
  if (!nama) return { ok: false, message: "Nama penginput wajib diisi." };
  if (!isScopeTugas(scope)) {
    return { ok: false, message: "Jenis penilaian tidak dikenal." };
  }

  // Jam berlaku adalah jam dinding WIB (input datetime-local), bukan UTC.
  const dari = mulai ? dariDatetimeLokalWib(mulai) : null;
  const sampai = selesai ? dariDatetimeLokalWib(selesai) : null;
  if (mulai && !dari) return { ok: false, message: "Jam mulai tidak valid." };
  if (selesai && !sampai) return { ok: false, message: "Jam berakhir tidak valid." };

  // Jaga-jaga dari salah ketik tahun (mis. "0206-12-11" karena input manual):
  // tugas dengan tanggal masa lalu/masa depan ekstrem akan selalu ditolak RPC
  // dan tampak seperti "tautan tidak berlaku" tanpa penjelasan.
  const tahunSekarang = new Date().getFullYear();
  for (const [label, nilai] of [
    ["Jam mulai", dari],
    ["Jam berakhir", sampai],
  ] as const) {
    if (nilai && (nilai.getFullYear() < tahunSekarang - 1 || nilai.getFullYear() > tahunSekarang + 5)) {
      return {
        ok: false,
        message: `${label} di luar rentang wajar (${nilai.getFullYear()}) — periksa kembali tahunnya.`,
      };
    }
  }
  if (dari && sampai && sampai <= dari) {
    return { ok: false, message: "Jam berakhir harus setelah jam mulai." };
  }
  if (sampai && sampai.getTime() < Date.now()) {
    return { ok: false, message: "Jam berakhir sudah lewat — penginput tidak akan bisa menyimpan." };
  }

  const token = buatToken();
  // Token mentah hanya dikembalikan sekali ke pemanggil; database hanya
  // menyimpan hash SHA-256, sehingga isi tabel tidak bisa dipakai login.
  const { createHash } = await import("node:crypto");
  const tokenHash = createHash("sha256").update(token).digest("hex");

  const { error } = await supabase.from("assessment_tasks").insert({
    kegiatan_id: kegiatan,
    registration_id: satuPeserta || null,
    assignee_name: nama,
    assignee_phone: String(fd.get("assignee_phone") ?? "").trim() || null,
    scope,
    token_hash: tokenHash,
    starts_at: dari ? dari.toISOString() : null,
    expires_at: sampai ? sampai.toISOString() : null,
    created_by: profile.id,
    notes: String(fd.get("notes") ?? "").trim() || null,
  } as never);

  if (error) return { ok: false, message: `Gagal membuat tugas: ${error.message}` };

  revalidatePath("/penilaian");
  const jendela = [
    dari ? `mulai ${formatDateTimeWib(dari)}` : "langsung aktif",
    sampai ? `berakhir ${formatDateTimeWib(sampai)}` : "tanpa batas waktu",
  ].join(", ");
  return {
    ok: true,
    message: `Tugas dibuat (${jendela}). Salin tautan di bawah dan kirimkan ke penginput.`,
    token,
  };
}

/**
 * Ubah keterangan tugas yang sudah ada.
 *
 * Token tidak diubah (tautan yang sudah dibagikan tetap berlaku). Yang boleh
 * diubah: nama/HP penginput, jenis penilaian, peserta yang dinilai, jendela
 * waktu, dan catatan. Memperpanjang masa berlaku cukup lewat form ini —
 * tanpa perlu membuat tugas baru dan mengirim ulang tautan.
 */
export async function ubahTugas(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase, profile } = await requireAdmin();
  const id = String(fd.get("id") ?? "").trim();
  if (!id) return { ok: false, message: "Tugas tidak dikenal." };

  const nama = String(fd.get("assignee_name") ?? "").trim();
  const scope = String(fd.get("scope") ?? "").trim();
  const mulai = String(fd.get("starts_at") ?? "").trim();
  const selesai = String(fd.get("expires_at") ?? "").trim();
  const peserta = String(fd.get("registration_id") ?? "").trim();

  if (!nama) return { ok: false, message: "Nama penginput wajib diisi." };
  if (!isScopeTugas(scope)) return { ok: false, message: "Jenis penilaian tidak dikenal." };

  const dari = mulai ? dariDatetimeLokalWib(mulai) : null;
  const sampai = selesai ? dariDatetimeLokalWib(selesai) : null;
  if (mulai && !dari) return { ok: false, message: "Jam mulai tidak valid." };
  if (selesai && !sampai) return { ok: false, message: "Jam berakhir tidak valid." };
  if (dari && sampai && sampai <= dari) {
    return { ok: false, message: "Jam berakhir harus setelah jam mulai." };
  }

  // Tugas yang sudah dicabut tidak dihidupkan lagi lewat edit: pencabutan
  // adalah keputusan keamanan, bukan sekadar keterangan.
  const { data: lama } = await supabase
    .from("assessment_tasks")
    .select("revoked_at, token_hash")
    .eq("id", id)
    .maybeSingle();
  if (!lama) return { ok: false, message: "Tugas tidak ditemukan." };
  if (lama.revoked_at) {
    return { ok: false, message: "Tugas sudah dicabut sehingga tidak bisa diubah. Buat tugas baru." };
  }

  const { error } = await supabase
    .from("assessment_tasks")
    .update({
      assignee_name: nama,
      assignee_phone: String(fd.get("assignee_phone") ?? "").trim() || null,
      scope,
      registration_id: peserta || null,
      starts_at: dari ? dari.toISOString() : null,
      expires_at: sampai ? sampai.toISOString() : null,
      notes: String(fd.get("notes") ?? "").trim() || null,
    } as never)
    .eq("id", id);
  if (error) return { ok: false, message: `Gagal menyimpan tugas: ${error.message}` };

  await supabase.from("audit_logs").insert({
    actor: profile.id,
    action: "assessment_task.update",
    entity: "assessment_tasks",
    entity_id: id,
    detail: { assignee_name: nama, scope },
  } as never);

  revalidatePath("/penilaian");
  return { ok: true, message: `Tugas untuk ${nama} diperbarui. Tautan lama tetap berlaku.` };
}

export async function cabutTugas(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase } = await requireAdmin();
  const id = String(fd.get("id") ?? "").trim();
  if (!id) return { ok: false, message: "Tugas tidak dikenal." };

  const { error } = await supabase
    .from("assessment_tasks")
    .update({ revoked_at: new Date().toISOString() } as never)
    .eq("id", id);

  if (error) return { ok: false, message: error.message };
  revalidatePath("/penilaian");
  return { ok: true, message: "Tugas dicabut; tautan tidak berlaku lagi." };
}

export async function hapusTugas(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase } = await requireAdmin();
  const id = String(fd.get("id") ?? "").trim();
  if (!id) return { ok: false, message: "Tugas tidak dikenal." };

  const { error } = await supabase.from("assessment_tasks").delete().eq("id", id);
  if (error) return { ok: false, message: error.message };
  revalidatePath("/penilaian");
  return { ok: true, message: "Tugas dihapus permanen." };
}

// ============================================================
// Evaluasi (harian umum / akhir / perilaku)
// ============================================================
export async function simpanEvaluasi(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase } = await requireStaff();
  const kegiatan = String(fd.get("kegiatan_id") ?? "").trim();
  const form_type = String(fd.get("form_type") ?? "") as FormEvaluasiBaku;

  if (!kegiatan) return { ok: false, message: "Kegiatan tidak dikenal." };
  if (!(form_type in PREFIX_FORM)) {
    return { ok: false, message: "Jenis evaluasi tidak dikenal." };
  }

  // Form baku mengirim nama field `q_u1`, `q_p3`, `q_a10`, … Kode disimpan
  // tanpa prefix `q_` supaya sama dengan kode butir template di Drive.
  const answers: { code: string; score: number }[] = [];
  fd.forEach((v, k) => {
    if (!k.startsWith("q_")) return;
    const code = k.slice(2);
    const angka = Number(v);
    if (!bacaKodeButir(code)) return;
    if (Number.isNaN(angka)) return;
    answers.push({ code, score: angka });
  });

  if (!answers.length) return { ok: false, message: "Belum ada jawaban yang diisi." };

  const butirBaku = JUMLAH_BUTIR[form_type];
  const asing = answers.filter((a) => bacaKodeButir(a.code)?.form !== form_type);
  if (asing.length) {
    return { ok: false, message: "Kode butir tidak sesuai jenis form yang dipilih." };
  }
  if (answers.length > butirBaku) {
    return { ok: false, message: `Form ini hanya memiliki ${butirBaku} butir.` };
  }

  const avg = answers.reduce((a, b) => a + b.score, 0) / answers.length;
  const baik = answers.filter((a) => a.score >= 3).length;
  const kurang = answers.filter((a) => a.score <= 1).length;

  // Nama pelatih bebas tulis (bila tidak dipilih dari daftar) disimpan pada
  // komentar agar tidak hilang dari tabulasi.
  const namaPelatih = String(fd.get("pelatih") ?? "").trim();
  const materi = String(fd.get("materi") ?? "").trim();
  const komentar = String(fd.get("comment") ?? "").trim();
  const catatan = [
    namaPelatih ? `Pelatih: ${namaPelatih}` : "",
    materi ? `Materi: ${materi}` : "",
    komentar,
  ]
    .filter(Boolean)
    .join(" — ");

  const dayNoRaw = String(fd.get("day_no") ?? "").trim();
  const harian = form_type === "harian_umum" || form_type === "harian_pelatih";
  if (harian && !dayNoRaw) {
    return { ok: false, message: "Isi hari pelatihan keberapa." };
  }

  const { error } = await supabase.from("evaluations").insert({
    kegiatan_id: kegiatan,
    form_type,
    date: String(fd.get("date") ?? "").trim() || new Date().toISOString().slice(0, 10),
    day_no: harian ? Number(dayNoRaw) : null,
    subject_trainer_id: (String(fd.get("subject_trainer_id") ?? "").trim() || null) as never,
    answers: answers as never,
    avg_score: Number(avg.toFixed(2)),
    baik_pct: Number(((baik / answers.length) * 100).toFixed(2)),
    kurang_pct: Number(((kurang / answers.length) * 100).toFixed(2)),
    comment: catatan || null,
  } as never);

  if (error) return { ok: false, message: error.message };
  revalidateNilai(kegiatan);
  return { ok: true, message: `Evaluasi tersimpan (${answers.length}/${butirBaku} butir, rata-rata ${avg.toFixed(2)} / 4).` };
}

export async function hapusEvaluasi(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase } = await requireStaff();
  const id = String(fd.get("id") ?? "").trim();
  const kegiatan = String(fd.get("kegiatan_id") ?? "").trim();
  if (!id) return { ok: false, message: "Baris tidak dikenal." };

  const { error } = await supabase.from("evaluations").delete().eq("id", id);
  if (error) return { ok: false, message: error.message };
  if (kegiatan) revalidateNilai(kegiatan);
  return { ok: true, message: "Evaluasi dihapus." };
}


/**
 * Tipe ringkas tugas — di-ekspor ulang agar komponen klien tidak perlu
 * menyentuh modul `server-only`.
 */
export type { TugasRingkas };

export type { JenisPenilaian };

// ============================================================
// Simpan worksheet (tabel nilai ala spreadsheet)
// ============================================================
/**
 * Menyimpan satu lembar worksheet dari halaman staf.
 *
 * Payload `sheet` = array baris: { registration_id, <kunci kolom>: nilai }.
 * Kunci kolom mengikuti template Drive:
 *   kap      : p_<tanggal> / s_<tanggal> / k_<tanggal>
 *   sikap    : disiplin_<tanggal> … kreativitas_<tanggal>
 *   pretest  : nilai           (posttest sama)
 *   harian   : skor_1 … skor_4
 *   simulasi : sim_1 / sim_2
 *   akhir    : a1 … a10 (kode butir baku)
 *
 * Kolom "auto" (Sub Total, Total, SKOR, N, KET, rata-rata) tidak dikirim —
 * server menghitungnya ulang, jadi angka di layar tidak bisa menyimpang dari
 * yang tersimpan.
 */
export async function simpanWorksheetStaff(fd: FormData): Promise<ActionState & { rows?: number }> {
  const { supabase, profile } = await requireStaff();
  const kegiatan = String(fd.get("kegiatan_id") ?? "").trim();
  const mode = String(fd.get("mode") ?? "").trim() as JenisWorksheet | "akhir";
  const materi = String(fd.get("materi") ?? "").trim();
  const tanggal = String(fd.get("date") ?? "").trim() || new Date().toISOString().slice(0, 10);
  const hari = Number(fd.get("day_no") ?? 1) || 1;
  const daftarTanggal: string[] = JSON.parse(String(fd.get("rentang") ?? "[]"));
  const entri: Record<string, string>[] = JSON.parse(String(fd.get("sheet") ?? "[]"));

  if (!kegiatan) return { ok: false, message: "Kegiatan tidak dikenal." };
  if (!entri.length) return { ok: false, message: "Belum ada sel yang diisi." };

  let rows = 0;
  const galat: string[] = [];

  for (const baris of entri) {
    const reg = String(baris.registration_id ?? "").trim();
    if (!reg) continue;

    if (mode === "kap") {
      // Satu baris grid berisi P/S/K untuk banyak tanggal → beberapa record.
      for (const t of daftarTanggal) {
        for (const [awalan, aspect] of [
          ["p", "pengetahuan"],
          ["s", "sikap"],
          ["k", "keterampilan"],
        ] as const) {
          const skor = skorSelWorksheet(baris[`${awalan}_${t}`]);
          if (skor === null) continue;
          const { error } = await supabase.from("kap_records").upsert(
            {
              kegiatan_id: kegiatan,
              registration_id: reg,
              date: t,
              aspect,
              score: skor,
              assessor_id: profile.id,
              notes: materi || null,
            } as never,
            { onConflict: "registration_id,date,aspect" }
          );
          if (error) galat.push(error.message);
          else rows += 1;
        }
      }
      continue;
    }

    if (mode === "sikap") {
      for (const t of daftarTanggal) {
        const isi = {
          disiplin: skorSelWorksheet(baris[`disiplin_${t}`]),
          kesopanan: skorSelWorksheet(baris[`kesopanan_${t}`]),
          motivasi: skorSelWorksheet(baris[`motivasi_${t}`]),
          kerjasama: skorSelWorksheet(baris[`kerjasama_${t}`]),
          kreativitas: skorSelWorksheet(baris[`kreativitas_${t}`]),
        };
        if (Object.values(isi).every((v) => v === null)) continue;
        const { error } = await supabase.from("attitude_scores").upsert(
          {
            kegiatan_id: kegiatan,
            registration_id: reg,
            date: t,
            disiplin: isi.disiplin ?? 0,
            kesopanan: isi.kesopanan ?? 0,
            motivasi: isi.motivasi ?? 0,
            kerjasama: isi.kerjasama ?? 0,
            kreativitas: isi.kreativitas ?? 0,
            total: totalSikap(isi),
            assessor_id: profile.id,
          } as never,
          { onConflict: "registration_id,date" }
        );
        if (error) galat.push(error.message);
        else rows += 1;
      }
      continue;
    }

    if (mode === "pretest" || mode === "posttest") {
      const skor = skorSelWorksheet(baris.nilai);
      if (skor === null) continue;
      const { error } = await supabase.from("test_results").upsert(
        {
          kegiatan_id: kegiatan,
          registration_id: reg,
          kind: mode,
          material_code: "",
          date: tanggal,
          score: skor,
        } as never,
        { onConflict: "registration_id,kind,material_code,date" }
      );
      if (error) galat.push(error.message);
      else rows += 1;
      continue;
    }

    if (mode === "harian") {
      // Skor 1–4 per kolom materi → satu baris tes harian per baris grid.
      const kolomMateri = Object.keys(baris).filter((k) => /^skor_[1-4]$/.test(k));
      const isi = kolomMateri.map((k) => skorSelWorksheet(baris[k])).filter((v): v is number => v !== null);
      if (!isi.length) continue;

      const kode = [1, 2, 3, 4]
        .map((n) => {
          const v = skorSelWorksheet(baris[`skor_${n}`]);
          return v === null ? "" : String(v);
        })
        .join("");
      const { error } = await supabase.from("test_results").upsert(
        {
          kegiatan_id: kegiatan,
          registration_id: reg,
          kind: "daily",
          material_code: `${materi || "TANPA MATERI"} · ${kode}`,
          date: tanggal,
          correct: isi.length,
          total_questions: 4,
          score: Number(((isi.reduce((a, v) => a + v, 0) / isi.length) * 25).toFixed(2)),
        } as never,
        { onConflict: "registration_id,kind,material_code,date" }
      );
      if (error) galat.push(error.message);
      else rows += 1;
      continue;
    }

    if (mode === "simulasi") {
      for (const n of [1, 2]) {
        const skor = skorSelWorksheet(baris[`sim_${n}`]);
        if (skor === null) continue;
        const { error } = await supabase.from("simulation_scores").upsert(
          {
            kegiatan_id: kegiatan,
            registration_id: reg,
            sim_no: n,
            score: skor,
            assessor_id: profile.id,
            notes: materi || null,
          } as never,
          { onConflict: "registration_id,sim_no" }
        );
        if (error) galat.push(error.message);
        else rows += 1;
      }
      continue;
    }

    if (mode === "akhir" || mode === "harian_umum" || mode === "harian_pelatih") {
      // Butir baku (a1..a10 / u1..u5 / p1..p13) → satu baris `evaluations`,
      // sama seperti form sebelumnya sehingga tabulasi tetap membacanya.
      const form: FormEvaluasiBaku = mode;
      const daftarButir = ITEM_FORM[form];
      const answers = daftarButir
        .map((_, i) => ({ code: kodeButir(form, i), score: skorSelWorksheet(baris[kodeButir(form, i)]) }))
        .filter((a): a is { code: string; score: number } => a.score !== null);
      if (!answers.length) continue;

      const n = answers.length;
      const avg = answers.reduce((a, b) => a + b.score, 0) / n;
      const baik = answers.filter((a) => a.score >= 3).length;
      const kurang = answers.filter((a) => a.score <= 1).length;

      const { error } = await supabase.from("evaluations").insert({
        kegiatan_id: kegiatan,
        form_type: form,
        date: tanggal,
        day_no: hari,
        answers: answers as never,
        avg_score: Number(avg.toFixed(2)),
        baik_pct: Number(((baik / n) * 100).toFixed(2)),
        kurang_pct: Number(((kurang / n) * 100).toFixed(2)),
        comment: materi || null,
      } as never);
      if (error) galat.push(error.message);
      else rows += 1;
    }
  }

  if (galat.length && !rows) {
    return { ok: false, message: `Gagal menyimpan: ${galat[0]}` };
  }

  revalidateNilai(kegiatan);
  const catatan = galat.length ? ` (${galat.length} sel gagal: ${galat[0]})` : "";
  return { ok: true, message: `${rows} nilai tersimpan${catatan}.`, rows };
}
