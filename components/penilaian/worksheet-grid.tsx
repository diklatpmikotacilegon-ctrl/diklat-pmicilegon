"use client";

import { useMemo, useRef, useState } from "react";
import { CornerDownLeft, Table2 } from "lucide-react";
import {
  SKALA_EVALUASI,
  kolomExcel,
  skorSel,
  tanggalPendek,
  type JenisWorksheet,
} from "@/lib/worksheet";
import { cn } from "@/lib/utils";

/**
 * Satu sel worksheet. Disimpan sebagai teks mentah supaya penginput bebas
 * mengetik "3", "SB", atau "75" — parsing dilakukan saat menyimpan, sama
 * seperti spreadsheet yang menerima isian apa adanya.
 */
export type Sel = string;

export type BarisWorksheet = {
  /** Kunci unik untuk React, biasanya id peserta. */
  key: string;
  /** Label kolom pertama, mis. nama peserta atau nomor. */
  label: string;
  /** Keterangan kecil di bawah label, mis. no registrasi / utusan. */
  sublabel?: string;
  /** Isian per kolom (kunci = kunci kolom). */
  nilai: Record<string, string>;
  /** Sel yang tidak boleh diisi (mis. rekap, dihitung otomatis). */
  terkunci?: string[];
};

export type KolomWorksheet = {
  key: string;
  label: string;
  /** Angka kecil di bawah label, mis. bobot atau tanggal. */
  sublabel?: string;
  lebar?: number;
  /** Nilai yang dihitung otomatis (tidak dikirim, hanya tampil). */
  hitung?: (baris: BarisWorksheet) => string;
  /** Kolom yang ikut disimpan; false untuk kolom hitung. */
  simpan?: boolean;
  jenis?: "teks" | "angka" | "skala";
};

/**
 * Grid nilai berbentuk spreadsheet. Dipakai oleh halaman staf (/penilaian)
 * dan halaman token (/input-nilai) supaya susunan kolomnya identik dengan
 * template di Drive dan hasil input tidak pernah berbeda antar jalur.
 */
export function WorksheetGrid({
  jenis,
  kolom,
  baris,
  ubah,
  tinggiMaks = 420,
}: {
  jenis: JenisWorksheet;
  kolom: KolomWorksheet[];
  baris: BarisWorksheet[];
  ubah: (key: string, kolomKey: string, nilai: Sel) => void;
  tinggiMaks?: number;
}) {
  const [aktif, setAktif] = useState<{ baris: number; kolom: number } | null>(null);
  const wadah = useRef<HTMLDivElement>(null);

  const kolomIsi = useMemo(() => kolom.map((k, i) => ({ ...k, index: i })).filter((k) => !k.hitung), [kolom]);

  function pindah(arah: "bawah" | "atas" | "kiri" | "kanan" | "masuk") {
    if (!aktif) return;
    let { baris: b, kolom: k } = aktif;
    const urut = kolom.map((c) => c.key);

    if (arah === "bawah") b = Math.min(baris.length - 1, b + 1);
    if (arah === "atas") b = Math.max(0, b - 1);
    if (arah === "kanan" || arah === "masuk") k = Math.min(urut.length - 1, k + 1);
    if (arah === "kiri") k = Math.max(0, k - 1);

    setAktif({ baris: b, kolom: k });
    const el = wadah.current?.querySelector<HTMLInputElement>(
      `input[data-baris="${b}"][data-kolom="${k}"]`
    );
    el?.focus();
    el?.select();
  }

  function isi(barisIndex: number, kolomKey: string, teks: string) {
    ubah(baris[barisIndex].key, kolomKey, teks);
  }

  // Kolom pertama adalah label (nama); kolom isi mulai setelahnya.
  const lebarLabel = 220;

  return (
    <div className="rounded-lg border border-ink-200">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-ink-200 bg-ink-50 px-3 py-2">
        <p className="inline-flex items-center gap-1.5 text-[11px] font-medium text-ink-600">
          <Table2 className="h-3.5 w-3.5" />
          Klik sel lalu ketik. Enter = kanan, panah = pindah sel.
        </p>
        <p className="text-[11px] text-ink-400">
          Skala evaluasi: {SKALA_EVALUASI.map((s) => `${s.singkat}=${s.nilai}`).join(" · ")}
        </p>
      </div>

      <div ref={wadah} className="overflow-auto" style={{ maxHeight: tinggiMaks }}>
        <table className="w-full border-collapse text-sm">
          <thead className="sticky top-0 z-10 bg-white shadow-[0_1px_0_0_theme(colors.ink.200)]">
            <tr>
              <th
                className="sticky left-0 z-20 border-b border-r border-ink-200 bg-ink-50 px-2 py-1.5 text-left text-[10px] font-semibold uppercase tracking-wide text-ink-500"
                style={{ minWidth: lebarLabel }}
              >
                {jenis === "sikap" ? "Peserta" : "Peserta"}
              </th>
              {kolom.map((k, i) => (
                <th
                  key={k.key}
                  className={cn(
                    "border-b border-r border-ink-200 px-1.5 py-1.5 text-center align-bottom",
                    k.hitung ? "bg-emerald-50/70" : "bg-ink-50"
                  )}
                  style={{ minWidth: k.lebar ?? 76 }}
                >
                  <span className="block text-[10px] font-semibold uppercase tracking-wide text-ink-400">
                    {k.hitung ? "auto" : kolomExcel(i)}
                  </span>
                  <span className="block text-[11px] font-medium leading-tight text-ink-700">{k.label}</span>
                  {k.sublabel && <span className="block text-[10px] font-normal leading-tight text-ink-400">{k.sublabel}</span>}
                </th>
              ))}
            </tr>
          </thead>

          <tbody>
            {baris.length === 0 && (
              <tr>
                <td colSpan={kolom.length + 1} className="px-3 py-8 text-center text-sm text-ink-400">
                  Belum ada peserta pada kegiatan ini.
                </td>
              </tr>
            )}

            {baris.map((b, bi) => (
              <tr key={b.key} className="group">
                <th
                  scope="row"
                  className="sticky left-0 z-10 border-b border-r border-ink-100 bg-white px-2 py-1 text-left font-normal group-hover:bg-sky-50/40"
                  style={{ minWidth: lebarLabel }}
                >
                  <span className="block truncate text-[12px] font-medium text-ink-900">{bi + 1}. {b.label}</span>
                  {b.sublabel && <span className="block truncate text-[10px] text-ink-400">{b.sublabel}</span>}
                </th>

                {kolom.map((k, ki) => {
                  const terkunci = k.hitung;
                  const nilai = terkunci ? k.hitung!(b) : b.nilai[k.key] ?? "";
                  const kolomIsiIndex = kolomIsi.findIndex((c) => c.key === k.key);
                  const dipilih = aktif?.baris === bi && aktif?.kolom === ki;

                  return (
                    <td
                      key={k.key}
                      className={cn(
                        "border-b border-r border-ink-100 p-0 align-middle",
                        terkunci && "bg-emerald-50/50"
                      )}
                    >
                      {terkunci ? (
                        <span
                          className={cn(
                            "block px-1.5 py-1 text-right text-[12px] tabular-nums",
                            nilai && nilai !== "—" ? "font-medium text-emerald-800" : "text-ink-300"
                          )}
                        >
                          {nilai || "—"}
                        </span>
                      ) : (
                        <input
                          data-baris={bi}
                          data-kolom={ki}
                          value={nilai}
                          inputMode={k.jenis === "teks" ? "text" : "decimal"}
                          onChange={(e) => isi(bi, k.key, e.target.value)}
                          onFocus={() => setAktif({ baris: bi, kolom: ki })}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              pindah(e.shiftKey ? "atas" : "masuk");
                            } else if (e.key === "ArrowDown") {
                              e.preventDefault();
                              pindah("bawah");
                            } else if (e.key === "ArrowUp") {
                              e.preventDefault();
                              pindah("atas");
                            } else if (e.key === "ArrowRight" && e.currentTarget.selectionStart === nilai.length) {
                              pindah("kanan");
                            } else if (e.key === "ArrowLeft" && e.currentTarget.selectionStart === 0) {
                              pindah("kiri");
                            }
                          }}
                          aria-label={`${b.label} — ${k.label}`}
                          className={cn(
                            "h-8 w-full border-0 bg-transparent px-1.5 text-[12px] tabular-nums outline-none",
                            "focus:bg-white focus:ring-2 focus:ring-inset focus:ring-sky-500",
                            k.jenis === "teks" && "text-left",
                            k.jenis !== "teks" && "text-center",
                            dipilih && "bg-sky-50"
                          )}
                          placeholder={k.jenis === "teks" ? "" : "—"}
                        />
                      )}
                      {void kolomIsiIndex}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-end gap-3 border-t border-ink-200 bg-ink-50 px-3 py-1.5">
        <p className="inline-flex items-center gap-1 text-[10px] text-ink-400">
          <CornerDownLeft className="h-3 w-3" /> {baris.length} baris · {kolom.filter((k) => !k.hitung).length} kolom isi
        </p>
      </div>
    </div>
  );
}

/** Ambil sel yang benar-benar terisi pada satu baris (untuk dikirim). */
export function selTerisi(baris: BarisWorksheet, kolom: KolomWorksheet[]) {
  const hasil: Record<string, string> = {};
  for (const k of kolom) {
    if (k.hitung) continue;
    const v = (baris.nilai[k.key] ?? "").trim();
    if (v) hasil[k.key] = v;
  }
  return hasil;
}

/** Nilai numerik sebuah sel; null bila kosong/tidak terbaca. */
export function angkaSel(baris: BarisWorksheet, kunci: string) {
  return skorSel(baris.nilai[kunci]);
}

/** Label kolom tanggal, mis. "12/08". */
export function labelTanggal(iso: string) {
  return tanggalPendek(iso);
}
