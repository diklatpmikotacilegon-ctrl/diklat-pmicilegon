"use client";

import { useMemo, useState } from "react";
import { LembarNilai, susunNilaiAwal, type HasilSimpan } from "./lembar-nilai";
import type { ModeNilai } from "./form-nilai";
import { ITEM_FORM, kodeButir, type FormEvaluasiBaku } from "@/lib/penilaian";
import { JUDUL_WORKSHEET, skorSel, type JenisWorksheet } from "@/lib/worksheet";
import type { BarisWorksheet } from "./worksheet-grid";
import { cn } from "@/lib/utils";


type Peserta = { id: string; full_name: string; reg_no?: string | null; origin?: string | null };
type NilaiAwal = Partial<Record<ModeNilai, { ok?: boolean; rows?: unknown[] }>>;

/**
 * Satu lembar per tab pada halaman token. Semua lembar memakai grid yang sama
 * dengan halaman staf, jadi susunan kolom yang dilihat penginput tanpa akun
 * identik dengan yang dilihat panitia.
 *
 * `simpan` di sini adalah Server Action yang sudah terikat token
 * (`simpanWorksheetLewatToken`), sehingga kunci token tidak pernah ikut ke
 * browser.
 */
export function LembarToken({
  token: _token,
  kegiatanId,
  modes,
  peserta,
  kolomTanggal,
  awal,
  simpan,
}: {
  token: string;
  kegiatanId: string;
  modes: ModeNilai[];
  peserta: Peserta[];
  kolomTanggal: string[];
  awal: NilaiAwal;
  simpan: (
    payload: { jenis: JenisWorksheet; entri: Record<string, unknown>[] },
    meta: { tanggal: string; materi: string; hari: number; daftarTanggal: string[] }
  ) => Promise<HasilSimpan>;
}) {
  void _token;
  const [aktif, setAktif] = useState<ModeNilai>(modes[0] ?? "kap");

  /**
   * Isian semua tab disimpan di sini. Hanya tab aktif yang dirender agar
   * halaman tidak mengirim 7 tabel sekaligus (HTML membengkak dan lambat di
   * ponsel), tetapi berpindah tab tidak menghilangkan angka yang sudah diketik.
   */
  const [barisSemua, setBarisSemua] = useState<Partial<Record<ModeNilai, BarisWorksheet[]>>>({});

  function barisUntuk(m: ModeNilai): BarisWorksheet[] {
    return (
      barisSemua[m] ??
      peserta.map((p) => ({
        key: p.id,
        label: p.full_name,
        sublabel: [p.reg_no, p.origin].filter(Boolean).join(" · "),
        nilai: nilaiAwal(m)[p.id] ?? {},
      }))
    );
  }

  /**
   * Nilai yang sudah ada di database diubah ke bentuk sel grid
   * (`{ [registration_id]: { [kolom]: nilai } }`) supaya langsung tampil.
   */
  const nilaiAwalSemua = useMemo(() => {
    const perMode: Partial<Record<ModeNilai, Record<string, Record<string, string>>>> = {};
    for (const m of modes) {
      perMode[m] = susunNilaiAwal(m, (awal[m]?.rows ?? []) as Record<string, unknown>[]);
    }
    return perMode;
  }, [awal, modes]);

  const nilaiAwal = (m: ModeNilai) => nilaiAwalSemua[m] ?? {};

  const urut: ModeNilai[] = modes;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Jenis penilaian">
        {urut.map((m) => (
          <button
            key={m}
            type="button"
            role="tab"
            aria-selected={aktif === m}
            onClick={() => setAktif(m)}
            className={cn(
              "rounded-lg border px-3 py-1.5 text-xs font-medium transition",
              aktif === m
                ? "border-pmi-700 bg-pmi-700 text-white"
                : "border-ink-200 bg-white text-ink-600 hover:bg-ink-50"
            )}
          >
            {JUDUL_WORKSHEET[m] ?? m}
          </button>
        ))}
      </div>

      {urut
        .filter((m) => m === aktif)
        .map((m) => (
          <section key={m} className="card card-pad">
            <LembarNilai
              jenis={m}
              kegiatanId={kegiatanId}
              peserta={peserta}
              kolomTanggal={kolomTanggal}
              nilaiAwal={nilaiAwalSemua[m]}
              barisLuar={barisUntuk(m)}
              onBaris={(barisBaru) => setBarisSemua((lama) => ({ ...lama, [m]: barisBaru }))}
              simpan={simpan}
            />
          </section>
        ))}
    </div>
  );
}

/**
 * Ubah satu baris grid menjadi payload `task_write_scores`.
 * Dipakai Server Action di halaman token; dipisah agar bisa diuji sendiri.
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
