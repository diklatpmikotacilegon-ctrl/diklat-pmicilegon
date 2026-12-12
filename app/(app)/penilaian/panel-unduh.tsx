"use client";

import { useState } from "react";
import Link from "next/link";
import { Download, FileSpreadsheet, UserRound } from "lucide-react";

export type PilihanPenilai = {
  id: string;
  nama: string;
  email: string | null;
  kap: number;
  sikap: number;
  simulasi: number;
};

const JENIS = [
  { jenis: "semua", judul: "Semua lembar", ket: "Transkrip, KAP, Sikap, dan kedua tabulasi evaluasi" },
  { jenis: "transkrip", judul: "Transkrip Nilai Akhir", ket: "PRE/POST, tes materi, simulasi, nilai akhir" },
  { jenis: "kap", judul: "Rekap KAP", ket: "Rincian per tanggal + ringkasan P/K/S" },
  { jenis: "sikap", judul: "Nilai Sikap", ket: "5 indikator per tanggal + rekap" },
  { jenis: "evaluasi-harian", judul: "Evaluasi Harian", ket: "Umum 5 butir + fasilitas pelatih 13 indikator" },
  { jenis: "evaluasi-akhir", judul: "Evaluasi Akhir", ket: "10 pertanyaan + kesimpulan" },
] as const;

/**
 * Panel unduh laporan penilaian.
 *
 * Dua kelompok tombol:
 *   1. Laporan kegiatan — semua penilai digabung (berkas yang selama ini ada).
 *   2. Laporan per penilai — hanya baris yang assessor_id-nya milik orang itu,
 *      sehingga tiap penilai bisa mempertanggungjawabkan penilaiannya sendiri.
 *
 * Daftar penilai hanya berisi orang yang benar-benar punya catatan pada
 * kegiatan tersebut; kalau tidak ada, kelompok kedua tidak ditampilkan sama
 * sekali daripada menawarkan tombol yang menghasilkan berkas kosong.
 */
export function PanelUnduh({ kegiatan, penilai }: { kegiatan: string; penilai: PilihanPenilai[] }) {
  const [orang, setOrang] = useState<string>("");

  if (!kegiatan) {
    return <p className="text-sm text-ink-500">Pilih kegiatan terlebih dahulu untuk mengunduh laporan.</p>;
  }

  const dasar = `/penilaian/unduh?kegiatan=${encodeURIComponent(kegiatan)}`;
  const tautan = (jenis: string, siapa?: string) =>
    `${dasar}&jenis=${jenis}${siapa ? `&penilai=${encodeURIComponent(siapa)}` : ""}`;

  return (
    <div className="space-y-5">
      <div>
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-400">Laporan kegiatan</p>
        <div className="flex flex-wrap gap-2">
          <a href={tautan("semua")} className="btn-primary text-sm">
            <Download className="h-4 w-4" /> Semua laporan (1 berkas)
          </a>
        </div>
        <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {JENIS.filter((j) => j.jenis !== "semua").map((o) => (
            <a
              key={o.jenis}
              href={tautan(o.jenis)}
              className="group flex items-start gap-2.5 rounded-lg border border-ink-200 px-3 py-2.5 transition hover:border-pmi-300 hover:bg-pmi-50/40"
            >
              <FileSpreadsheet className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <span className="min-w-0">
                <span className="block text-sm font-medium text-ink-900 group-hover:text-pmi-700">{o.judul}</span>
                <span className="mt-0.5 block text-[11px] leading-relaxed text-ink-500">{o.ket}</span>
              </span>
            </a>
          ))}
        </div>
      </div>

      {penilai.length ? (
        <div className="rounded-xl border border-ink-200 bg-ink-50/40 p-3">
          <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-ink-400">Laporan per penilai</p>
          <p className="mb-2.5 text-[11px] leading-relaxed text-ink-500">
            Pilih penilai, lalu unduh. Isinya hanya penilaian yang dicatat orang tersebut (KAP, sikap, dan
            simulasi); nilai akhir tetap dari perhitungan resmi kegiatan.
          </p>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <label className="flex-1">
              <span className="sr-only">Penilai</span>
              <select value={orang} onChange={(e) => setOrang(e.target.value)} className="input">
                <option value="">— pilih penilai —</option>
                {penilai.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nama} · KAP {p.kap} / Sikap {p.sikap} / Simulasi {p.simulasi}
                  </option>
                ))}
              </select>
            </label>
            {orang ? (
              <div className="flex flex-wrap gap-2">
                <a href={tautan("semua", orang)} className="btn-primary text-sm">
                  <UserRound className="h-4 w-4" /> Unduh lengkap
                </a>
                <a href={tautan("transkrip", orang)} className="btn-secondary text-sm">
                  Transkrip
                </a>
                <a href={tautan("kap", orang)} className="btn-secondary text-sm">
                  KAP
                </a>
                <a href={tautan("sikap", orang)} className="btn-secondary text-sm">
                  Sikap
                </a>
              </div>
            ) : (
              <span className="text-[11px] text-ink-400">Tombol unduh muncul setelah penilai dipilih.</span>
            )}
          </div>
        </div>
      ) : (
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] leading-relaxed text-amber-800">
          Belum ada penilaian yang mencatat nama penilai pada kegiatan ini, jadi laporan per penilai belum bisa
          dibuat. Laporan kegiatan di atas tetap lengkap.
        </p>
      )}

      <p className="text-[11px] leading-relaxed text-ink-400">
        Nilai dihitung dengan bobot aplikasi 40% Pengetahuan / 20% Sikap / 40% Keterampilan. Lembar
        &ldquo;Catatan&rdquo; di setiap berkas menjelaskan rumus, sel kosong, dan perbedaannya dengan template
        Drive.
      </p>
      <p className="text-[11px] text-ink-400">
        Butuh format lain?{" "}
        <Link href="/nilai" className="underline hover:text-pmi-700">
          Rekap nilai (CSV)
        </Link>{" "}
        atau{" "}
        <Link href="/laporan" className="underline hover:text-pmi-700">
          laporan DOCX
        </Link>
        .
      </p>
    </div>
  );
}
