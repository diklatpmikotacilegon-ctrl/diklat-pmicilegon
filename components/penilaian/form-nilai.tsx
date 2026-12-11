"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2 } from "lucide-react";
import { simpanKap, simpanSikap, simpanSimulasi, simpanTes } from "@/app/actions/penilaian";
import { KAP_ASPECTS, SIKAP_ITEMS, totalSikap } from "@/lib/penilaian";

/**
 * Form input nilai KAP / tes / simulasi / sikap.
 *
 * Dipakai dua tempat: halaman staf (`/penilaian`) dan halaman publik ber-token
 * (`/input-nilai/[token]`). Pada mode `publik`, penyimpanan TIDAK memakai
 * Server Action staf (yang menuntut sesi), melainkan RPC `task_write_scores`
 * dengan token — sehingga penginput tidak perlu punya akun.
 */
export type ModeNilai =
  | "kap"
  | "pretest"
  | "posttest"
  | "harian"
  | "simulasi"
  | "sikap"
  | "harian_umum"
  | "harian_pelatih"
  | "akhir";

type SimpanFn = (payload: Record<string, unknown>) => Promise<{ ok: boolean; message: string }>;

export function FormNilai({
  mode,
  kegiatanId,
  registrationId,
  simpan,
  namaPeserta,
}: {
  mode: ModeNilai;
  kegiatanId: string;
  registrationId?: string;
  simpan?: SimpanFn;
  namaPeserta?: string;
}) {
  const [pending, setPending] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [kap, setKap] = useState<Record<string, string>>({});
  const [sikap, setSikap] = useState<Record<string, string>>({});
  const router = useRouter();

  const angkaKap = (k: string) => Number(kap[k] ?? "") || 0;
  // Sub Total per aspek di template = rata-rata baris pada aspek tersebut;
  // di sini setiap hari hanya satu nilai, jadi sub total = nilai hari itu.
  const totalKap =
    Math.round(
      (angkaKap("pengetahuan") * 0.4 + angkaKap("sikap") * 0.2 + angkaKap("keterampilan") * 0.4) * 100
    ) / 100;
  const totalSikapKini = totalSikap(
    Object.fromEntries(SIKAP_ITEMS.map((i) => [i.key, sikap[i.key] ? Number(sikap[i.key]) : null]))
  );

  const hariIni = new Date().toISOString().slice(0, 10);

  async function kirim(fd: FormData) {
    setPending(true);
    setMsg(null);
    try {
      fd.set("kegiatan_id", kegiatanId);
      if (registrationId) fd.set("registration_id", registrationId);

      let hasil: { ok?: boolean; message?: string } | null;

      if (simpan) {
        // Mode publik: kirim mentah ke RPC lewat pemanggil.
        const payload: Record<string, unknown> = Object.fromEntries(fd.entries());
        hasil = await simpan(payload);
      } else if (mode === "kap") {
        hasil = await simpanKap(null, fd);
      } else if (mode === "sikap") {
        hasil = await simpanSikap(null, fd);
      } else if (mode === "simulasi") {
        hasil = await simpanSimulasi(null, fd);
      } else {
        hasil = await simpanTes(null, fd);
      }

      const oke = Boolean(hasil?.ok);
      setMsg({ ok: oke, text: hasil?.message ?? "" });
      if (oke) router.refresh();
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : "Gagal menyimpan." });
    } finally {
      setPending(false);
    }
  }

  return (
    <form action={kirim} className="space-y-4">
      {namaPeserta && (
        <p className="text-xs text-ink-500">
          Peserta: <strong className="text-ink-900">{namaPeserta}</strong>
        </p>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="label">
            {mode === "harian" ? "Tanggal tes" : mode === "simulasi" ? "Nomor simulasi" : "Tanggal"}
          </span>
          {mode === "simulasi" ? (
            <input className="input" name="sim_no" type="number" min={1} max={20} defaultValue={1} required />
          ) : (
            <input className="input" name="date" type="date" defaultValue={hariIni} />
          )}
        </label>

        {mode === "harian" && (
          <label className="block">
            <span className="label">Kode / nama materi</span>
            <input className="input" name="material_code" placeholder="mis. PMI & Kepalangmerahan" />
          </label>
        )}
      </div>

      {/* KAP */}
      {mode === "kap" && (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            {KAP_ASPECTS.map((a) => (
              <label key={a.key} className="block">
                <span className="label">
                  {a.label} <span className="text-ink-400">({Math.round(a.bobot * 100)}%)</span>
                </span>
                <input
                  className="input"
                  name={a.key}
                  type="number"
                  min={0}
                  max={100}
                  step="0.01"
                  placeholder="0–100"
                  value={kap[a.key] ?? ""}
                  onChange={(e) => setKap((v) => ({ ...v, [a.key]: e.target.value }))}
                />
              </label>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-1 rounded-lg bg-ink-50 px-3 py-2 text-xs text-ink-600">
            <span>
              Nilai KAP hari ini (0,4 P + 0,2 S + 0,4 K):{" "}
              <strong className="tabular-nums text-ink-900">{totalKap.toFixed(2)}</strong>
            </span>
            <span className="text-ink-400">
              Seperti template, Sub Total tiap aspek = rata-rata nilai aspek pada hari tersebut.
            </span>
          </div>
        </>
      )}

      {/* Tes: pre/post/harian */}
      {(mode === "pretest" || mode === "posttest" || mode === "harian") && (
        <div className="grid gap-3 sm:grid-cols-2">
          <input type="hidden" name="kind" value={mode === "harian" ? "daily" : mode} />
          <label className="block">
            <span className="label">Jumlah jawaban benar</span>
            <input className="input" name="correct" type="number" min={0} required />
          </label>
          <label className="block">
            <span className="label">Total soal</span>
            <input className="input" name="total_questions" type="number" min={1} required />
          </label>
        </div>
      )}

      {/* Simulasi */}
      {mode === "simulasi" && (
        <label className="block">
          <span className="label">Nilai simulasi (0–100)</span>
          <input className="input" name="score" type="number" min={0} max={100} step="0.01" required />
        </label>
      )}

      {/* Sikap */}
      {mode === "sikap" && (
        <div className="grid gap-3 sm:grid-cols-2">
          {SIKAP_ITEMS.map((it) => (
            <label key={it.key} className="block">
              <span className="label">{it.label}</span>
              <input
                className="input"
                name={it.key}
                type="number"
                min={0}
                max={100}
                step="0.01"
                placeholder="0–100"
                value={sikap[it.key] ?? ""}
                onChange={(e) => setSikap((v) => ({ ...v, [it.key]: e.target.value }))}
              />
            </label>
          ))}
        </div>
      )}

      {mode === "sikap" && (
        <div className="rounded-lg bg-ink-50 px-3 py-2 text-xs text-ink-600">
          Total (rata-rata 5 indikator):{" "}
          <strong className="tabular-nums text-ink-900">{totalSikapKini.toFixed(2)}</strong>
          <span className="ml-2 text-ink-400">Sesuai kolom “Total” pada template Nilai Sikap.</span>
        </div>
      )}

      {(mode === "kap" || mode === "simulasi") && (
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="label">Level pertemuan</span>
            <input className="input" name="level" placeholder="mis. Hari-1 / Kelas Dasar" />
            <span className="mt-1 block text-[10px] text-ink-400">
              {mode === "kap"
                ? "Template KAP mencatat KAP per hari; isi agar tabulasi tidak tertukar antar hari."
                : "Opsional — dipakai sebagai catatan pada riwayat nilai."}
            </span>
          </label>
          <label className="block">
            <span className="label">Catatan (opsional)</span>
            <textarea className="input min-h-20" name="notes" rows={2} />
          </label>
        </div>
      )}

      <div className="flex items-center justify-between gap-3">
        <p className="text-[11px] text-ink-400">
          Nilai disimpan dengan tanggal ini. Menyimpan ulang pada tanggal &amp; aspek sama akan memperbarui.
        </p>
        <button type="submit" className="btn-primary text-sm" disabled={pending}>
          {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
          {pending ? "Menyimpan…" : "Simpan nilai"}
        </button>
      </div>

      {msg && (
        <p className={`text-sm ${msg.ok ? "text-emerald-700" : "text-red-600"}`} role="status">
          {msg.text}
        </p>
      )}
    </form>
  );
}
