"use client";

import { useState } from "react";
import { ClipboardCheck, X } from "lucide-react";
import { saveEvaluation } from "@/app/actions/diklat";
import { ActionForm, SubmitBtn } from "@/components/ui/action-form";
import { DAILY_EVAL_ITEMS, FINAL_EVAL_ITEMS, TRAINER_EVAL_ITEMS } from "@/lib/constants";
import { cn } from "@/lib/utils";

const FORMS = {
  harian_umum: { label: "Harian peserta", items: DAILY_EVAL_ITEMS, prefix: "u" },
  harian_pelatih: { label: "Fasilitator", items: TRAINER_EVAL_ITEMS, prefix: "p" },
  akhir: { label: "Evaluasi akhir", items: FINAL_EVAL_ITEMS, prefix: "a" },
} as const;

type FormKey = keyof typeof FORMS;

const SCALE = [
  { v: 1, label: "Buruk" },
  { v: 2, label: "Cukup" },
  { v: 3, label: "Baik" },
  { v: 4, label: "Sangat Baik" },
];

export function EvaluationForm({
  kegiatanId,
  trainers,
}: {
  kegiatanId: string;
  trainers: { id: string; full_name: string }[];
}) {
  const [open, setOpen] = useState(false);
  const [type, setType] = useState<FormKey>("harian_pelatih");
  const form = FORMS[type];

  return (
    <>
      <button onClick={() => setOpen(true)} className="btn-primary">
        <ClipboardCheck className="h-4 w-4" /> Isi evaluasi
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-ink-950/50 p-4 sm:p-8">
          <div className="w-full max-w-2xl rounded-xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-ink-100 px-5 py-4">
              <div>
                <h2 className="font-semibold text-ink-950">Form evaluasi</h2>
                <p className="text-xs text-ink-500">Skala 1 (Buruk) – 4 (Sangat Baik)</p>
              </div>
              <button onClick={() => setOpen(false)} className="rounded-lg p-1.5 text-ink-400 hover:bg-ink-100" aria-label="Tutup">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="border-b border-ink-100 px-5 py-3">
              <div className="flex gap-1.5">
                {(Object.keys(FORMS) as FormKey[]).map((k) => (
                  <button
                    key={k}
                    onClick={() => setType(k)}
                    className={cn(
                      "rounded-lg px-3 py-1.5 text-xs font-medium transition",
                      type === k ? "bg-pmi-600 text-white" : "bg-ink-100 text-ink-600 hover:bg-ink-200"
                    )}
                  >
                    {FORMS[k].label}
                  </button>
                ))}
              </div>
            </div>

            <ActionForm action={saveEvaluation} className="max-h-[68vh] overflow-y-auto p-5">
              <input type="hidden" name="kegiatan_id" value={kegiatanId} />
              <input type="hidden" name="form_type" value={type} />

              <div className="mb-4 grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="label" htmlFor="date">Tanggal</label>
                  <input id="date" name="date" type="date" className="input" defaultValue={new Date().toISOString().slice(0, 10)} />
                </div>
                {type === "harian_pelatih" && (
                  <div>
                    <label className="label" htmlFor="subject_trainer_id">Fasilitator dinilai</label>
                    <select id="subject_trainer_id" name="subject_trainer_id" className="input">
                      {trainers.map((t) => (
                        <option key={t.id} value={t.id}>{t.full_name}</option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              <ul className="space-y-3">
                {form.items.map((item, idx) => (
                  <li key={item} className="rounded-lg border border-ink-100 p-3">
                    <p className="mb-2 text-xs font-medium text-ink-700">
                      {idx + 1}. {item}
                    </p>
                    <div className="grid grid-cols-4 gap-1.5">
                      {SCALE.map((s) => (
                        <label
                          key={s.v}
                          className="flex cursor-pointer items-center justify-center rounded-md border border-ink-200 px-1 py-1.5 text-[10px] font-medium text-ink-600 transition has-[:checked]:border-pmi-500 has-[:checked]:bg-pmi-50 has-[:checked]:text-pmi-700"
                        >
                          <input
                            type="radio"
                            name={`q_${form.prefix}${idx + 1}`}
                            value={s.v}
                            className="sr-only"
                            defaultChecked={s.v === 3}
                            required
                          />
                          {s.label}
                        </label>
                      ))}
                    </div>
                  </li>
                ))}
              </ul>

              <div className="mt-4">
                <label className="label" htmlFor="comment">Kritik & saran</label>
                <textarea id="comment" name="comment" rows={3} className="input" placeholder="Masukan untuk perbaikan Diklat berikutnya…" />
              </div>

              <div className="mt-5 flex justify-end gap-2">
                <button type="button" onClick={() => setOpen(false)} className="btn-secondary">Batal</button>
                <SubmitBtn icon={<ClipboardCheck className="h-4 w-4" />}>Simpan evaluasi</SubmitBtn>
              </div>
            </ActionForm>
          </div>
        </div>
      )}
    </>
  );
}
