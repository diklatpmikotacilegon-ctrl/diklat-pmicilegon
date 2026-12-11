"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2 } from "lucide-react";
import { simpanEvaluasi } from "@/app/actions/penilaian";
import { EVALUASI_AKHIR, EVALUASI_PERILAKU, SKALA_OPTIONS } from "@/lib/penilaian";

export type JenisEvaluasi = "harian_umum" | "harian_pelatih" | "akhir" | "perilaku";

const ITEM: Record<JenisEvaluasi, string[]> = {
  harian_umum: [],
  harian_pelatih: [],
  akhir: EVALUASI_AKHIR,
  perilaku: EVALUASI_PERILAKU,
};

/**
 * Form evaluasi kepuasan skala 1–4. Dipakai staf (`/penilaian`) dan
 * penginput publik (`/input-nilai/[token]`) — pembedaannya hanya pada
 * fungsi `simpan`.
 */
export function FormEvaluasi({
  kegiatanId,
  formType = "akhir",
  items,
  simpan,
}: {
  kegiatanId: string;
  formType?: JenisEvaluasi;
  items?: string[];
  simpan?: (payload: Record<string, unknown>) => Promise<{ ok?: boolean; message?: string }>;
}) {
  const daftar = items ?? ITEM[formType] ?? ITEM.akhir;
  const [pending, setPending] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const router = useRouter();

  async function kirim(fd: FormData) {
    setPending(true);
    setMsg(null);
    try {
      fd.set("kegiatan_id", kegiatanId);
      fd.set("form_type", formType);

      let hasil: { ok?: boolean; message?: string } | null;
      if (simpan) {
        const answers: { code: string; score: number }[] = [];
        daftar.forEach((_, i) => {
          const v = Number(fd.get(`q_q${i + 1}`));
          if (v >= 0 && fd.get(`q_q${i + 1}`) !== null) answers.push({ code: `q${i + 1}`, score: v });
        });
        hasil = await simpan({
          date: fd.get("date"),
          form_type: formType,
          comment: fd.get("comment"),
          answers,
        });
      } else {
        hasil = await simpanEvaluasi(null, fd);
      }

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
      <label className="block max-w-xs">
        <span className="label">Tanggal</span>
        <input className="input" type="date" name="date" defaultValue={new Date().toISOString().slice(0, 10)} />
      </label>

      <ol className="space-y-3">
        {daftar.map((tanya, i) => (
          <li key={tanya} className="rounded-lg border border-ink-150 bg-white p-3">
            <p className="text-sm text-ink-800">
              {i + 1}. {tanya}
            </p>
            <div className="mt-2 flex flex-wrap gap-3">
              {SKALA_OPTIONS.map((o) => (
                <label key={o.value} className="inline-flex items-center gap-1.5 text-xs text-ink-600">
                  <input type="radio" name={`q_q${i + 1}`} value={o.value} required />
                  {o.label}
                </label>
              ))}
            </div>
          </li>
        ))}
      </ol>

      <label className="block">
        <span className="label">Komentar / saran</span>
        <textarea className="input min-h-20" name="comment" rows={2} />
      </label>

      <div className="flex items-center justify-end gap-3">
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
