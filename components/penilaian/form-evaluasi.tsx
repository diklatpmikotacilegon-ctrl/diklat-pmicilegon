"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2 } from "lucide-react";
import { saveEvaluation } from "@/app/actions/diklat";
import {
  ITEM_FORM,
  JUMLAH_BUTIR,
  LABEL_FORM,

  kodeButir,
  skalaUntuk,
  type FormEvaluasiBaku,
} from "@/lib/penilaian";

export type JenisEvaluasi = FormEvaluasiBaku;

type Hasil = { ok?: boolean; message?: string } | null;

/**
 * Form evaluasi baku mengikuti template Drive:
 *
 *  - Harian Umum       5 butir  → u1..u5   (kolom "Butir Pernyataan")
 *  - Harian Fasilitator 13 butir → p1..p13 (kolom "Indikator")
 *  - Evaluasi Akhir   10 butir → a1..a10
 *  - Evaluasi Perilaku 6 butir → b1..b6   (skala 4..0)
 *
 * Kode butir memakai prefix: tanpa itu jawaban evaluasi akhir dan fasilitator
 * akan saling menimpa saat ditabulasi (dua-duanya dulu memakai q1..qN).
 *
 * Mode staf  : tanpa `simpan` → memakai Server Action `saveEvaluation`.
 * Mode token : dengan `simpan` → pemanggil mengirim ke RPC tulis nilai.
 */
export function FormEvaluasi({
  kegiatanId,
  formType = "akhir",
  items,
  simpan,
  trainers,
  hariKe,
  tanggal,
  kolomPelatih,
}: {
  kegiatanId: string;
  formType?: JenisEvaluasi;
  /** Override butir (opsional); default mengikuti template baku. */
  items?: string[];
  simpan?: (payload: Record<string, unknown>) => Promise<Hasil>;
  /** Pilihan fasilitator bila penginput menilai satu pelatih tertentu. */
  trainers?: { id: string; full_name: string }[];
  /** Wajib untuk harian_umum / harian_pelatih (template per hari). */
  hariKe?: number;
  tanggal?: string;
  /** Kolom terpisah "Nama Pelatih" & "Materi" seperti di template harian. */
  kolomPelatih?: boolean;
}) {
  const daftar = items ?? ITEM_FORM[formType];
  const skala = skalaUntuk(formType);
  const butuhHari = formType === "harian_umum" || formType === "harian_pelatih";

  const [pending, setPending] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [nomorPelatih, setNomorPelatih] = useState("");
  const [namaPelatih, setNamaPelatih] = useState("");
  const [materi, setMateri] = useState("");
  const [hari, setHari] = useState(String(hariKe ?? 1));
  const router = useRouter();

  async function kirim(fd: FormData) {
    setPending(true);
    setMsg(null);
    try {
      fd.set("kegiatan_id", kegiatanId);
      fd.set("form_type", formType);
      if (butuhHari) fd.set("day_no", hari);

      // Kode butir sudah berbentuk prefix+n (u1, p3, a10) sesuai template.
      const jawaban: { code: string; score: number }[] = [];

      if (simpan) {
        daftar.forEach((_, i) => {
          const raw = fd.get(`q_${kodeButir(formType, i)}`);
          // Kolom boleh dikosongkan seperti template kosong: butir kosong
          // hanya dilewati, tidak dianggap nol.
          if (raw !== null && raw !== "") jawaban.push({ code: kodeButir(formType, i), score: Number(raw) });
        });

        if (!jawaban.length) {
          setMsg({ ok: false, text: "Isi minimal satu butir penilaian." });
          return;
        }

        const hasil = await simpan({
          date: fd.get("date"),
          form_type: formType,
          day_no: butuhHari ? Number(hari) : null,
          comment: fd.get("comment"),
          answers: jawaban,
        });
        setMsg({ ok: Boolean(hasil?.ok), text: hasil?.message ?? "" });
        if (hasil?.ok) router.refresh();
        return;
      }

      // Mode staf: teruskan langsung ke Server Action yang membaca q_*.
      const hasil = (await saveEvaluation(null, fd)) as Hasil;
      setMsg({ ok: Boolean(hasil?.ok), text: hasil?.message ?? "" });
      if (hasil?.ok) router.refresh();
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : "Gagal menyimpan." });
    } finally {
      setPending(false);
    }
  }

  return (
    <form action={kirim} className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs font-semibold uppercase tracking-wide text-ink-500">
          {LABEL_FORM[formType]} · {daftar.length} butir
        </p>
        <p className="text-[11px] text-ink-400">
          Kode butir <span className="font-mono">{kodeButir(formType, 0)}</span>–
          <span className="font-mono">{kodeButir(formType, daftar.length - 1)}</span>
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <label className="block">
          <span className="label">Tanggal</span>
          <input
            className="input"
            type="date"
            name="date"
            defaultValue={tanggal ?? new Date().toISOString().slice(0, 10)}
          />
        </label>

        {butuhHari && (
          <label className="block">
            <span className="label">Hari pelatihan ke-</span>
            <input
              className="input"
              type="number"
              min={1}
              max={30}
              value={hari}
              onChange={(e) => setHari(e.target.value)}
              required
            />
          </label>
        )}

        {kolomPelatih && (
          <label className="block">
            <span className="label">Nama pelatih / fasilitator</span>
            {trainers?.length ? (
              <select className="input" value={nomorPelatih} onChange={(e) => setNomorPelatih(e.target.value)}>
                <option value="">— pilih atau tulis manual —</option>
                {trainers.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.full_name}
                  </option>
                ))}
              </select>
            ) : (
              <input
                className="input"
                value={namaPelatih}
                onChange={(e) => setNamaPelatih(e.target.value)}
                placeholder="Nama pelatih"
              />
            )}
          </label>
        )}
      </div>

      {kolomPelatih ? (
        <label className="block">
          <span className="label">Materi yang dinilai</span>
          <input
            className="input"
            value={materi}
            onChange={(e) => setMateri(e.target.value)}
            placeholder="mis. PMI & Kepalangmerahan"
          />
        </label>
      ) : null}

      {/* Nama pelatih bebas tulis disimpan di catatan agar tidak hilang. */}
      <input type="hidden" name="subject_trainer_id" value={nomorPelatih} />
      <input type="hidden" name="pelatih" value={namaPelatih} />
      <input type="hidden" name="materi" value={materi} />

      <div className="overflow-x-auto">
        <table className="w-full min-w-[560px]">
          <thead className="border-b border-ink-150 bg-ink-50">
            <tr>
              <th className="th w-10 text-center">No</th>
              <th className="th">{formType === "harian_pelatih" ? "Indikator" : "Butir pernyataan"}</th>
              <th className="th w-16 text-center font-mono text-[10px]">Kode</th>
              <th className="th w-[42%]">Skor</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-ink-100">
            {daftar.map((tanya, i) => {
              const kode = kodeButir(formType, i);
              return (
                <tr key={`${kode}-${tanya}`} className="hover:bg-ink-50/50">
                  <td className="td text-center text-ink-500">{i + 1}</td>
                  <td className="td text-sm text-ink-800">{tanya}</td>
                  <td className="td text-center font-mono text-[10px] text-ink-400">{kode}</td>
                  <td className="td">
                    <div className="flex flex-wrap gap-2.5">
                      {skala.map((o) => (
                        <label key={o.value} className="inline-flex items-center gap-1 text-[11px] text-ink-600">
                          <input type="radio" name={`q_${kode}`} value={o.value} />
                          {o.label}
                        </label>
                      ))}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <p className="text-[11px] text-ink-400">
        Kosongkan butir yang tidak dinilai — sama seperti kolom kosong pada template. Skor tidak otomatis dianggap nol.
      </p>

      <label className="block">
        <span className="label">Kritik &amp; saran</span>
        <textarea className="input min-h-20" name="comment" rows={2} placeholder="Ditabulasi pada kolom “Kritik” template" />
      </label>

      <div className="flex items-center justify-between gap-3">
        <p className="text-[11px] text-ink-400">
          Jumlah butir baku: {JUMLAH_BUTIR[formType]} · skala {skala.map((s) => s.value).join("/")}
        </p>
        <button type="submit" className="btn-primary text-sm" disabled={pending}>
          {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
          {pending ? "Menyimpan…" : "Simpan evaluasi"}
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
