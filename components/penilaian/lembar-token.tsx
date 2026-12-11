"use client";

import { useMemo, useState } from "react";
import { LembarNilai, type HasilSimpan } from "./lembar-nilai";
import type { ModeNilai } from "./form-nilai";
import { JUDUL_WORKSHEET, skorSel, type JenisWorksheet } from "@/lib/worksheet";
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
   * Nilai yang sudah ada di database diubah ke bentuk sel grid
   * (`{ [registration_id]: { [kolom]: nilai } }`) supaya langsung tampil.
   */
  const nilaiAwal = useMemo(() => {
    const perMode: Partial<Record<ModeNilai, Record<string, Record<string, string>>>> = {};

    for (const m of modes) {
      const rows = (awal[m]?.rows ?? []) as Record<string, unknown>[];
      const peta: Record<string, Record<string, string>> = {};

      for (const r of rows) {
        const reg = String(r.registration_id ?? "");
        if (!reg) continue;
        peta[reg] ??= {};

        if (m === "kap") {
          const t = String(r.date ?? "");
          const aspect = String(r.aspect ?? "");
          const awalan = aspect === "pengetahuan" ? "p" : aspect === "sikap" ? "s" : "k";
          peta[reg][`${awalan}_${t}`] = String(r.score ?? "");
        } else if (m === "sikap") {
          const t = String(r.date ?? "");
          for (const it of ["disiplin", "kesopanan", "motivasi", "kerjasama", "kreativitas"]) {
            if (r[it] !== null && r[it] !== undefined) peta[reg][`${it}_${t}`] = String(r[it]);
          }
        } else if (m === "pretest" || m === "posttest") {
          if (r.score !== null && r.score !== undefined) peta[reg].nilai = String(r.score);
        } else if (m === "harian") {
          // material_code menyimpan pola skor "3 2 4 1" agar sel bisa direkonstruksi.
          const kode = String(r.material_code ?? "").split("·").pop()?.trim() ?? "";
          const angka = kode.replace(/\s/g, "").split("");
          angka.slice(0, 4).forEach((n, i) => {
            if (n) peta[reg][`skor_${i + 1}`] = n;
          });
        } else if (m === "simulasi") {
          const n = Number(r.sim_no ?? 0);
          if (n >= 1 && n <= 2) peta[reg][`sim_${n}`] = String(r.score ?? "");
        }
      }

      perMode[m] = peta;
    }

    return perMode;
  }, [awal, modes]);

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

      {/* Hanya lembar aktif yang dirender supaya isian tidak hilang saat pindah tab. */}
      {urut.map((m) => (
        <section key={m} className={cn("card card-pad", aktif !== m && "hidden")}>
          <LembarNilai
            jenis={m}
            kegiatanId={kegiatanId}
            peserta={peserta}
            kolomTanggal={kolomTanggal}
            nilaiAwal={nilaiAwal[m]}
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

  if (jenis === "simulasi") {
    const n = skorSel(entri.sim_1 as string) !== null ? 1 : 2;
    const skor = skorSel(entri[`sim_${n}`] as string);
    if (skor === null) return null;
    return { kind: "simulasi", payload: { sim_no: n, score: skor, notes: meta.materi || null } };
  }

  return null;
}
