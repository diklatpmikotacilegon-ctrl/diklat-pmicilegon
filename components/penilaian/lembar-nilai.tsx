"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, Save } from "lucide-react";
import {
  WorksheetGrid,
  selTerisi,
  type BarisWorksheet,
  type KolomWorksheet,
} from "./worksheet-grid";
import {
  EVALUASI_HARIAN_PELATIH,
  EVALUASI_HARIAN_UMUM,
  ITEM_FORM,
  kodeButir,
  totalSikap,
  type FormEvaluasiBaku,
} from "@/lib/penilaian";
import {
  hariIniWib,
  jenisEvaluasi,
  JUDUL_WORKSHEET,
  KETERANGAN_WORKSHEET,
  skorSel,
  tanggalPendek,
  type JenisWorksheet,
} from "@/lib/worksheet";
import { cn } from "@/lib/utils";

export type HasilSimpan = { ok?: boolean; message?: string; rows?: number } | null;

export type SimpanWorksheet = (
  payload: {
    jenis: JenisWorksheet;
    /** Satu entri per baris yang diisi. */
    entri: Record<string, unknown>[];
  },
  /** Konteks lembar: dipakai jalur token untuk memecah tanggal. */
  meta: { tanggal: string; materi: string; hari: number; daftarTanggal: string[] }
) => Promise<HasilSimpan>;

type Peserta = { id: string; full_name: string; reg_no?: string | null; origin?: string | null };

/**
 * Lembar kerja input nilai mengikuti template Drive.
 *
 * Semua jenis memakai satu tabel: baris = peserta, kolom = tanggal/butir.
 * Kolom berlabel "auto" (Sub Total, Total, SKOR, %) dihitung di layar saja
 * dan tidak dikirim, karena server menghitungnya ulang — sama seperti rumus
 * di spreadsheet, jadi tampilan dan database tidak bisa berbeda.
 */
export function LembarNilai({
  jenis,
  kegiatanId,
  peserta,
  kolomTanggal,
  trainerHarian,
  smk = 75,
  simpan,
  nilaiAwal,
  barisLuar,
  onBaris,
}: {
  jenis: JenisWorksheet;
  kegiatanId: string;
  /** Tanggal-tanggal yang dijadikan kolom (untuk KAP/sikap). */
  kolomTanggal?: string[];
  peserta: Peserta[];
  trainerHarian?: { id: string; full_name: string }[];
  smk?: number;
  simpan?: SimpanWorksheet;
  /** Isi sel yang sudah tersimpan, per registration_id. */
  nilaiAwal?: Record<string, Record<string, string>>;
  barisLuar?: BarisWorksheet[];
  onBaris?: (baris: BarisWorksheet[]) => void;
}) {
  const [barisLokal, setBaris] = useState<BarisWorksheet[]>(() =>
    peserta.map((p) => ({
      key: p.id,
      label: p.full_name,
      sublabel: [p.reg_no, p.origin].filter(Boolean).join(" · "),
      nilai: nilaiAwal?.[p.id] ?? {},
    }))
  );
  const baris = barisLuar ?? barisLokal;
  const [meta, setMeta] = useState({
    materi: "",
    tanggal: hariIniWib(),
    hari: "1",
  });
  const [pending, setPending] = useState(false);
  const [pesan, setPesan] = useState<{ ok: boolean; text: string } | null>(null);
  const router = useRouter();

  function ubah(key: string, kolomKey: string, nilai: string) {
    const berikut = baris.map((b) =>
      b.key === key ? { ...b, nilai: { ...b.nilai, [kolomKey]: nilai } } : b
    );
    if (onBaris) onBaris(berikut);
    else setBaris(berikut);
  }

  // Form evaluasi baku yang setara (kode butir u/p/a dipakai bersama).
  const formBaku: FormEvaluasiBaku =
    jenis === "harian_pelatih" ? "harian_pelatih" : jenis === "harian_umum" ? "harian_umum" : "akhir";

  // ---- Susunan kolom per jenis (mengikuti template) ----
  const kolom = useMemo<KolomWorksheet[]>(() => {
    if (jenis === "kap") {
      const tanggal = kolomTanggal ?? [];
      const hasil: KolomWorksheet[] = [];
      for (const t of tanggal) {
        hasil.push(
          { key: `p_${t}`, label: tanggalPendek(t), sublabel: "Pengetahuan", lebar: 72, jenis: "angka" },
          { key: `s_${t}`, label: tanggalPendek(t), sublabel: "Sikap", lebar: 66, jenis: "angka" },
          { key: `k_${t}`, label: tanggalPendek(t), sublabel: "Keterampilan", lebar: 78, jenis: "angka" }
        );
      }
      // Sub Total per aspek — rata-rata baris pada aspek itu (sama dengan template).
      const sub = (awalan: string) => (b: BarisWorksheet) => {
        const isi = tanggal.map((t) => skorSel(b.nilai[`${awalan}_${t}`])).filter((v): v is number => v !== null);
        if (!isi.length) return "";
        return (isi.reduce((a, v) => a + v, 0) / isi.length).toFixed(1);
      };
      hasil.push(
        { key: "sub_p", label: "Sub Total", sublabel: "Pengetahuan", hitung: sub("p") },
        { key: "sub_s", label: "Sub Total", sublabel: "Sikap", hitung: sub("s") },
        { key: "sub_k", label: "Sub Total", sublabel: "Keterampilan", hitung: sub("k") }
      );
      return hasil;
    }

    if (jenis === "sikap") {
      const tanggal = kolomTanggal ?? [];
      const hasil: KolomWorksheet[] = [];
      for (const t of tanggal) {
        for (const it of ["disiplin", "kesopanan", "motivasi", "kerjasama", "kreativitas"]) {
          hasil.push({
            key: `${it}_${t}`,
            label: tanggalPendek(t),
            sublabel: it.slice(0, 9),
            lebar: 62,
            jenis: "angka",
          });
        }
        hasil.push({
          key: `total_${t}`,
          label: "Total",
          sublabel: tanggalPendek(t),
          hitung: (b) =>
            totalSikap({
              disiplin: skorSel(b.nilai[`disiplin_${t}`]),
              kesopanan: skorSel(b.nilai[`kesopanan_${t}`]),
              motivasi: skorSel(b.nilai[`motivasi_${t}`]),
              kerjasama: skorSel(b.nilai[`kerjasama_${t}`]),
              kreativitas: skorSel(b.nilai[`kreativitas_${t}`]),
            }).toFixed(2),
        });
      }
      return hasil;
    }

    if (jenis === "pretest" || jenis === "posttest") {
      return [{ key: "nilai", label: jenis === "pretest" ? "Pre Test" : "Post Test", sublabel: "0–100", lebar: 110, jenis: "angka" }];
    }

    if (jenis === "harian") {
      // Kolom materi dalam satu hari, seperti "ANALISIS TES HARIAN".
      const hasil: KolomWorksheet[] = [1, 2, 3, 4].map((n) => ({
        key: `skor_${n}`,
        label: `Materi ${n}`,
        sublabel: "skor 1–4",
        lebar: 74,
        jenis: "angka",
      }));
      const skor = (b: BarisWorksheet) => {
        const isi = [1, 2, 3, 4].map((n) => skorSel(b.nilai[`skor_${n}`])).filter((v): v is number => v !== null);
        if (!isi.length) return "";
        return (isi.reduce((a, v) => a + v, 0) / isi.length).toFixed(2);
      };
      hasil.push(
        {
          key: "skor_total",
          label: "SKOR",
          sublabel: "rata-rata",
          hitung: skor,
        },
        {
          key: "n_persen",
          label: "N",
          sublabel: "skor/4",
          hitung: (b) => {
            const v = Number(skor(b));
            if (!v) return "";
            return ((v / 4) * 100).toFixed(1);
          },
        },
        {
          key: "ket",
          label: "KET",
          sublabel: `SMK ${smk}`,
          hitung: (b) => {
            const v = Number(skor(b));
            if (!v) return "";
            return (v / 4) * 100 >= smk ? "LULUS" : "REMIDI";
          },
        }
      );
      return hasil;
    }

    if (jenis === "simulasi") {
      return [
        { key: "sim_1", label: "Simulasi 1", sublabel: "0–100", lebar: 100, jenis: "angka" },
        { key: "sim_2", label: "Simulasi 2", sublabel: "0–100", lebar: 100, jenis: "angka" },
        {
          key: "rata",
          label: "Rata-rata",
          hitung: (b) => {
            const v = [1, 2].map((n) => skorSel(b.nilai[`sim_${n}`])).filter((x): x is number => x !== null);
            if (!v.length) return "";
            return (v.reduce((a, x) => a + x, 0) / v.length).toFixed(2);
          },
        },
      ];
    }

    // Evaluasi (harian umum 5, fasilitator 13, akhir 10) — skor 1–4 per butir.
    const daftar =
      jenis === "akhir" ? ITEM_FORM.akhir : jenis === "harian_pelatih" ? EVALUASI_HARIAN_PELATIH : EVALUASI_HARIAN_UMUM;
    const hasil: KolomWorksheet[] = daftar.map((butir, i) => ({
      // Kode butir baku (u1..u5 / p1..p13 / a1..a10) supaya tabulasi CSV dan
      // rekap mengenali butir yang sama.
      key: kodeButir(formBaku, i),
      label: `Butir ${i + 1}`,
      sublabel: butir.split(" ").slice(0, 3).join(" ").slice(0, 18),
      lebar: 88,
      jenis: "skala",
    }));
    hasil.push({
      key: "rata",
      label: "Rata-rata",
      sublabel: "/4",
      hitung: (b) => {
        const v = daftar
          .map((_, i) => skorSel(b.nilai[kodeButir(formBaku, i)]))
          .filter((x): x is number => x !== null);
        if (!v.length) return "";
        return (v.reduce((a, x) => a + x, 0) / v.length).toFixed(2);
      },
    });
    return hasil;
  }, [jenis, kolomTanggal, smk, formBaku]);

  // ---- Ringkasan kesimpulan, meniru kolom "Kesimpulan" template ----
  const ringkasan = useMemo(() => {
    if (jenis !== "harian" && jenis !== "akhir" && jenis !== "harian_umum" && jenis !== "harian_pelatih") return null;
    const kunci = kolom.filter((k) => !k.hitung).map((k) => k.key);
    const semua = baris
      .flatMap((b) => kunci.map((k) => skorSel(b.nilai[k])))
      .filter((v): v is number => v !== null);
    if (!semua.length) return null;
    const n = semua.length;
    const hitung = (v: number) => semua.filter((s) => s === v).length;
    const baik = hitung(4) + hitung(3);
    return {
      n,
      skala: [4, 3, 2, 1].map((v) => ({ v, jml: hitung(v), pct: (hitung(v) / n) * 100 })),
      pctBaik: (baik / n) * 100,
      pctKurang: ((n - baik) / n) * 100,
    };
  }, [baris, kolom, jenis]);

  // ---- Penyimpanan ----
  async function simpanSemua() {
    setPending(true);
    setPesan(null);
    try {
      const entri = baris
        .map((b) => {
          const isi = selTerisi(b, kolom);
          return { registration_id: b.key, ...isi };
        })
        .filter((e) => Object.keys(e).length > 1);

      if (!entri.length) {
        setPesan({ ok: false, text: "Belum ada sel yang diisi." });
        return;
      }

      let hasil: HasilSimpan;
      if (simpan) {
        hasil = await simpan(
          { jenis, entri },
          { tanggal: meta.tanggal, materi: meta.materi, hari: Number(meta.hari) || 1, daftarTanggal: kolomTanggal ?? [] }
        );
      } else {
        // Jalur staf: kirim ke Server Action yang sama dengan form lama.
        const fd = new FormData();
        fd.set("mode", jenis);
        fd.set("kegiatan_id", kegiatanId);
        fd.set("materi", meta.materi);
        fd.set("date", meta.tanggal);
        fd.set("day_no", meta.hari);
        fd.set("rentang", JSON.stringify(kolomTanggal ?? []));
        fd.set("sheet", JSON.stringify(entri));
        const { simpanWorksheetStaff } = await import("@/app/actions/penilaian");
        hasil = await simpanWorksheetStaff(fd);
      }

      setPesan({ ok: Boolean(hasil?.ok), text: hasil?.message ?? "" });
      if (hasil?.ok) router.refresh();
    } catch (e) {
      setPesan({ ok: false, text: e instanceof Error ? e.message : "Gagal menyimpan." });
    } finally {
      setPending(false);
    }
  }

  const perluMeta = jenis === "harian" || jenis === "akhir" || jenis === "harian_umum" || jenis === "harian_pelatih";

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void simpanSemua();
      }}
      className="space-y-3"
    >
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold uppercase tracking-wide text-ink-800">
            {JUDUL_WORKSHEET[jenis]}
          </h3>
          <p className="mt-0.5 max-w-2xl text-[11px] text-ink-500">{KETERANGAN_WORKSHEET[jenis]}</p>
        </div>
        <p className="text-[11px] text-ink-400">{baris.length} peserta</p>
      </div>

      {trainerHarian?.length && jenis === "akhir" ? (
        <p className="text-[11px] text-ink-400">
          Evaluasi fasilitator (13 indikator) diisi pada lembar terpisah — pilih jenis
          <span className="font-medium text-ink-600"> “Evaluasi Harian — Fasilitator”</span>.
        </p>
      ) : null}

      {perluMeta && (
        <div className="grid gap-2 sm:grid-cols-3">
          <label className="block">
            <span className="label">Materi</span>
            <input
              className="input h-9 text-sm"
              value={meta.materi}
              onChange={(e) => setMeta((m) => ({ ...m, materi: e.target.value }))}
              placeholder="mis. PMI & Kepalangmerahan"
            />
          </label>
          <label className="block">
            <span className="label">Tanggal</span>
            <input
              className="input h-9 text-sm"
              type="date"
              value={meta.tanggal}
              onChange={(e) => setMeta((m) => ({ ...m, tanggal: e.target.value }))}
            />
          </label>
          {jenis !== "harian" ? (
            <label className="block">
              <span className="label">Hari pelatihan ke-</span>
              <input
                className="input h-9 text-sm"
                type="number"
                min={1}
                max={30}
                value={meta.hari}
                onChange={(e) => setMeta((m) => ({ ...m, hari: e.target.value }))}
              />
            </label>
          ) : (
            <label className="block">
              <span className="label">Hari pelatihan ke-</span>
              <input
                className="input h-9 text-sm"
                type="number"
                min={1}
                max={30}
                value={meta.hari}
                onChange={(e) => setMeta((m) => ({ ...m, hari: e.target.value }))}
              />
            </label>
          )}
        </div>
      )}

      <WorksheetGrid jenis={jenis} kolom={kolom} baris={baris} ubah={ubah} />

      {ringkasan && (
        <div className="overflow-x-auto rounded-lg border border-ink-200">
          <table className="w-full text-sm">
            <thead className="bg-emerald-50/70">
              <tr>
                <th className="th text-left">Kesimpulan (auto)</th>
                {ringkasan.skala.map((s) => (
                  <th key={s.v} className="th text-center">
                    Skala {s.v}
                  </th>
                ))}
                <th className="th text-center">Baik</th>
                <th className="th text-center">Kurang Baik</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="td text-[11px] text-ink-500">
                  {ringkasan.n} jawaban terisi · seperti kolom Total Persentase &amp; Kesimpulan pada sheet Tabulasi
                </td>
                {ringkasan.skala.map((s) => (
                  <td key={s.v} className="td text-center tabular-nums text-[12px]">
                    {s.jml} <span className="text-ink-400">({s.pct.toFixed(1)}%)</span>
                  </td>
                ))}
                <td className="td text-center font-medium tabular-nums text-emerald-700">
                  {ringkasan.pctBaik.toFixed(1)}%
                </td>
                <td className="td text-center tabular-nums text-ink-700">{ringkasan.pctKurang.toFixed(1)}%</td>
              </tr>
            </tbody>
          </table>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-[11px] text-ink-400">
          Kolom <span className="font-medium text-emerald-700">auto</span> dihitung server, bukan dikirim dari sini.
        </p>
        <button type="submit" className="btn-primary text-sm" disabled={pending}>
          {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          {pending ? "Menyimpan…" : "Simpan perubahan"}
        </button>
      </div>

      {pesan && (
        <p
          className={cn(
            "flex items-center gap-1.5 text-sm",
            pesan.ok ? "text-emerald-700" : "text-red-600"
          )}
          role="status"
        >
          {pesan.ok && <Check className="h-4 w-4" />}
          {pesan.text}
        </p>
      )}
    </form>
  );
}

/** Butir fasilitator (13 indikator) — diekspor agar halaman bisa memakainya. */
export const INDIKATOR_FASILITATOR = EVALUASI_HARIAN_PELATIH;

/**
 * Susun nilai awal untuk grid dari baris database.
 *
 * Fungsi ini dipakai halaman staf: tanpa ini, grid akan tampil kosong meski
 * nilai sudah tersimpan, sehingga penginput bisa tidak sengaja menimpa nilai
 * lama dengan sel kosong. Bentuk kunci selnya sama dengan `LembarToken`.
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
      for (const a of answers) {
        if (a?.code && a.score !== null && a.score !== undefined) peta[reg][a.code] = String(a.score);
      }
    }
  }

  return peta;
}
