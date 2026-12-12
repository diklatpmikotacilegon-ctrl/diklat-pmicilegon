import { ITEM_FORM, kodeButir, type FormEvaluasiBaku } from "@/lib/penilaian";
import { jenisEvaluasi, skorSel, type JenisWorksheet } from "@/lib/worksheet";

/**
 * Logika murni lembar nilai: mengubah baris grid menjadi payload database, dan
 * baris database menjadi isi sel.
 *
 * Mengapa berada di `lib/` dan bukan di komponen: fungsi-fungsi ini dipanggil
 * dari **halaman server**. Memanggil fungsi yang diekspor modul `"use client"`
 * dari server membuat Next melempar galat saat render, dan di produksi pesannya
 * disamarkan menjadi "An error occurred in the Server Components render…" —
 * persis galat yang dulu muncul di `/penilaian` tanpa petunjuk apa pun. Karena
 * tidak ada satu pun yang butuh DOM di sini, tempatnya memang di `lib/`.
 */

/**
 * Susun nilai awal untuk grid dari baris database.
 *
 * Tanpa ini, grid tampil kosong meski nilai sudah tersimpan sehingga penginput
 * bisa tidak sengaja menimpa nilai lama dengan sel kosong. Bentuk kunci sel
 * sama dengan yang dipakai `barisKePayload`.
 */
export function susunNilaiAwal(
  mode: JenisWorksheet,
  rows: Record<string, unknown>[]
): Record<string, Record<string, string>> {
  const peta: Record<string, Record<string, string>> = {};

  for (const r of rows) {
    const reg = String(r.registration_id ?? "");
    if (!reg) continue;
    peta[reg] ??= {};

    if (mode === "kap") {
      const t = String(r.date ?? "");
      const awalan = r.aspect === "pengetahuan" ? "p" : r.aspect === "sikap" ? "s" : "k";
      peta[reg][`${awalan}_${t}`] = String(r.score ?? "");
    } else if (mode === "sikap") {
      const t = String(r.date ?? "");
      for (const it of ["disiplin", "kesopanan", "motivasi", "kerjasama", "kreativitas"]) {
        if (r[it] !== null && r[it] !== undefined) peta[reg][`${it}_${t}`] = String(r[it]);
      }
    } else if (mode === "pretest" || mode === "posttest") {
      if (r.score !== null && r.score !== undefined) peta[reg].nilai = String(r.score);
    } else if (mode === "harian") {
      const kode = String(r.material_code ?? "").split("·").pop()?.trim() ?? "";
      kode
        .replace(/\s/g, "")
        .split("")
        .slice(0, 4)
        .forEach((n, i) => {
          if (n) peta[reg][`skor_${i + 1}`] = n;
        });
    } else if (mode === "simulasi") {
      const n = Number(r.sim_no ?? 0);
      if (n >= 1 && n <= 2) peta[reg][`sim_${n}`] = String(r.score ?? "");
    } else if (jenisEvaluasi(mode)) {
      // Baris `evaluations` menyimpan jawaban sebagai [{code, score}].
      const answers = (r.answers ?? []) as { code?: string; score?: number }[];
      // `answers` bisa saja bukan array (data lama/impor): jangan sampai
      // `for…of` atas nilai non-iterable menjatuhkan seluruh halaman.
      if (!Array.isArray(answers)) continue;
      for (const a of answers) {
        if (a?.code && a.score !== null && a.score !== undefined) peta[reg][a.code] = String(a.score);
      }
    }
  }

  return peta;
}

/**
 * Ubah satu baris grid menjadi payload `task_write_scores`.
 *
 * Dipakai jalur token (tanpa login) dan jalur staf; murni tanpa I/O supaya
 * aturan pemetaan sel → kolom database bisa diuji sendiri.
 */
export function barisKePayload(
  jenis: JenisWorksheet,
  entri: Record<string, unknown>,
  meta: { tanggal: string; materi: string; hari: number; daftarTanggal: string[] }
): { kind: string; payload: Record<string, unknown> } | null {
  const reg = String(entri.registration_id ?? "");
  if (!reg) return null;
  void reg;

  if (jenis === "kap") {
    // Satu baris grid = P/S/K pada SATU tanggal. Tanggal pertama yang terisi dipakai.
    for (const t of meta.daftarTanggal) {
      const items = [
        { aspect: "pengetahuan", score: skorSel(entri[`p_${t}`] as string) },
        { aspect: "sikap", score: skorSel(entri[`s_${t}`] as string) },
        { aspect: "keterampilan", score: skorSel(entri[`k_${t}`] as string) },
      ].filter((i) => i.score !== null);
      if (items.length) {
        return { kind: "kap", payload: { date: t, items, notes: meta.materi || null } };
      }
    }
    return null;
  }

  if (jenis === "sikap") {
    for (const t of meta.daftarTanggal) {
      const v = {
        disiplin: skorSel(entri[`disiplin_${t}`] as string),
        kesopanan: skorSel(entri[`kesopanan_${t}`] as string),
        motivasi: skorSel(entri[`motivasi_${t}`] as string),
        kerjasama: skorSel(entri[`kerjasama_${t}`] as string),
        kreativitas: skorSel(entri[`kreativitas_${t}`] as string),
      };
      if (Object.values(v).some((x) => x !== null)) {
        return { kind: "sikap", payload: { date: t, ...v } };
      }
    }
    return null;
  }

  if (jenis === "pretest" || jenis === "posttest") {
    const skor = skorSel(entri.nilai as string);
    if (skor === null) return null;
    return {
      kind: jenis,
      payload: { date: meta.tanggal, score: skor, correct: skor, total_questions: 100 },
    };
  }

  if (jenis === "harian") {
    const isi = [1, 2, 3, 4].map((n) => skorSel(entri[`skor_${n}`] as string));
    const ada = isi.filter((v): v is number => v !== null);
    if (!ada.length) return null;
    const pola = isi.map((v) => (v === null ? "" : String(v))).join(" ");
    return {
      kind: "harian",
      payload: {
        date: meta.tanggal,
        material_code: `${meta.materi || "TANPA MATERI"} · ${pola}`,
        correct: ada.length,
        total_questions: 4,
        score: Number(((ada.reduce((a, v) => a + v, 0) / ada.length) * 25).toFixed(2)),
      },
    };
  }

  if (jenis === "harian_umum" || jenis === "harian_pelatih" || jenis === "akhir") {
    // Jawaban evaluasi dikirim per baris peserta (satu baris = satu peserta).
    const form: FormEvaluasiBaku = jenis;
    const answers = ITEM_FORM[form]
      .map((_, i) => ({ code: kodeButir(form, i), score: skorSel(entri[kodeButir(form, i)] as string) }))
      .filter((a): a is { code: string; score: number } => a.score !== null);
    if (!answers.length) return null;
    return {
      kind: form,
      payload: {
        date: meta.tanggal,
        form_type: form,
        day_no: meta.hari,
        comment: meta.materi || null,
        answers,
      },
    };
  }

  if (jenis === "simulasi") {
    const n = skorSel(entri.sim_1 as string) !== null ? 1 : 2;
    const skor = skorSel(entri[`sim_${n}`] as string);
    if (skor === null) return null;
    return { kind: "simulasi", payload: { sim_no: n, score: skor, notes: meta.materi || null } };
  }

  return null;
}
