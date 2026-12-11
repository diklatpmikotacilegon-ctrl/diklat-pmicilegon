"use client";

import { useState } from "react";
import { FileText, X } from "lucide-react";
import { saveReport } from "@/app/actions/diklat";
import { ActionForm, SubmitBtn } from "@/components/ui/action-form";

const SECTIONS: { key: string; label: string; rows?: number }[] = [
  { key: "latar_belakang", label: "Latar belakang", rows: 3 },
  { key: "dasar_pelaksanaan", label: "Dasar pelaksanaan", rows: 2 },
  { key: "waktu_tempat", label: "Waktu & tempat", rows: 2 },
  { key: "proses", label: "Proses pelaksanaan", rows: 4 },
  { key: "evaluasi", label: "Evaluasi pembelajaran", rows: 3 },
  { key: "perbaikan", label: "Perbaikan", rows: 2 },
  { key: "pengembangan", label: "Pengembangan", rows: 2 },
  { key: "rekomendasi", label: "Rekomendasi", rows: 2 },
  { key: "penutup", label: "Penutup", rows: 2 },
];

export function ReportForm({ kegiatanId }: { kegiatanId: string }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button onClick={() => setOpen(true)} className="btn-primary">
        <FileText className="h-4 w-4" /> Buat laporan
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-ink-950/50 p-4 sm:p-8">
          <div className="w-full max-w-2xl rounded-xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-ink-100 px-5 py-4">
              <div>
                <h2 className="font-semibold text-ink-950">Draft laporan Diklat</h2>
                <p className="text-xs text-ink-500">Mengikuti kerangka laporan resmi PMI.</p>
              </div>
              <button onClick={() => setOpen(false)} className="rounded-lg p-1.5 text-ink-400 hover:bg-ink-100" aria-label="Tutup">
                <X className="h-4 w-4" />
              </button>
            </div>

            <ActionForm action={saveReport} className="max-h-[70vh] overflow-y-auto p-5">
              <input type="hidden" name="kegiatan_id" value={kegiatanId} />
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="label" htmlFor="title">Judul laporan</label>
                  <input id="title" name="title" className="input" defaultValue="Laporan Pelaksanaan Diklat Dasar KSR" />
                </div>
                <div>
                  <label className="label" htmlFor="type">Jenis</label>
                  <select id="type" name="type" className="input">
                    <option value="panitia">Laporan Panitia</option>
                    <option value="pelatih">Laporan Pelatih</option>
                    <option value="notulen">Notulensi</option>
                  </select>
                </div>
              </div>

              <div className="mt-4 space-y-3">
                {SECTIONS.map((s) => (
                  <div key={s.key}>
                    <label className="label" htmlFor={s.key}>{s.label}</label>
                    <textarea id={s.key} name={s.key} rows={s.rows ?? 2} className="input" />
                  </div>
                ))}
              </div>

              <div className="mt-5 flex justify-end gap-2">
                <button type="button" onClick={() => setOpen(false)} className="btn-secondary">Batal</button>
                <SubmitBtn icon={<FileText className="h-4 w-4" />}>Simpan draft</SubmitBtn>
              </div>
            </ActionForm>
          </div>
        </div>
      )}
    </>
  );
}
