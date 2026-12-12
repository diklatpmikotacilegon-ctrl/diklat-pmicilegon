"use client";

import { useMemo, useState } from "react";
import { LembarNilai, type HasilSimpan } from "./lembar-nilai";
import { susunNilaiAwal } from "@/lib/penilaian/lembar";
import type { ModeNilai } from "./form-nilai";
import { JUDUL_WORKSHEET, type JenisWorksheet } from "@/lib/worksheet";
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
