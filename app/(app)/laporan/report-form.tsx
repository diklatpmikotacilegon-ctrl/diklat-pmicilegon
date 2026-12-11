"use client";

import { useState } from "react";
import { FileText, Pencil, X } from "lucide-react";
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

export type KegiatanOption = { id: string; name: string; batch: string | null };

export type ReportDraft = {
  id: string;
  kegiatan_id: string;
  type: string;
  title: string | null;
  sections: Record<string, string | null>;
};

/**
 * Form laporan dipakai untuk dua hal: membuat draft baru (dari tombol
 * "Buat laporan") dan menyunting draft yang sudah ada. Sebelumnya kegiatan
 * selalu terpaku pada kegiatan pertama, sehingga tidak mungkin membuat laporan
 * untuk angkatan lain.
 */
export function ReportForm({
  kegiatanId,
  kegiatan,
  report,
  trigger,
}: {
  kegiatanId: string;
  kegiatan: KegiatanOption[];
  report?: ReportDraft;
  trigger?: "Sunting";
}) {
  const [open, setOpen] = useState(false);
  const editing = Boolean(report);

  return (
    <>
      {trigger === "Sunting" ? (
        <button
          onClick={() => setOpen(true)}
          className="btn-ghost !px-2 !py-1 text-xs"
          title="Sunting draft laporan"
        >
          <Pencil className="h-3.5 w-3.5" /> Sunting
        </button>
      ) : (
        <button onClick={() => setOpen(true)} className="btn-primary">
          <FileText className="h-4 w-4" /> Buat laporan
        </button>
      )}

      {open && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-ink-950/50 p-4 sm:p-8">
          <div className="w-full max-w-2xl rounded-xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-ink-100 px-5 py-4">
              <div>
                <h2 className="font-semibold text-ink-950">
                  {editing ? "Sunting draft laporan" : "Draft laporan Diklat"}
                </h2>
                <p className="text-xs text-ink-500">Mengikuti kerangka laporan resmi PMI.</p>
              </div>
              <button onClick={() => setOpen(false)} className="rounded-lg p-1.5 text-ink-400 hover:bg-ink-100" aria-label="Tutup">
                <X className="h-4 w-4" />
              </button>
            </div>

            <ActionForm action={saveReport} className="max-h-[70vh] overflow-y-auto p-5">
              {editing && <input type="hidden" name="id" value={report!.id} />}
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="label" htmlFor="kegiatan_id">Kegiatan</label>
                  <select
                    id="kegiatan_id"
                    name="kegiatan_id"
                    className="input"
                    defaultValue={report?.kegiatan_id ?? kegiatanId}
                  >
                    {kegiatan.map((k) => (
                      <option key={k.id} value={k.id}>
                        {k.name}{k.batch ? ` — ${k.batch}` : ""}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label" htmlFor="type">Jenis</label>
                  <select id="type" name="type" className="input" defaultValue={report?.type ?? "panitia"}>
                    <option value="panitia">Laporan Panitia</option>
                    <option value="pelatih">Laporan Pelatih</option>
                    <option value="notulen">Notulensi</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="label" htmlFor="title">Judul laporan</label>
                  <input
                    id="title"
                    name="title"
                    className="input"
                    defaultValue={report?.title ?? "Laporan Pelaksanaan Diklat Dasar KSR"}
                  />
                </div>
              </div>

              <div className="mt-4 space-y-3">
                {SECTIONS.map((s) => (
                  <div key={s.key}>
                    <label className="label" htmlFor={s.key}>{s.label}</label>
                    <textarea
                      id={s.key}
                      name={s.key}
                      rows={s.rows ?? 2}
                      className="input"
                      defaultValue={report?.sections?.[s.key] ?? ""}
                    />
                  </div>
                ))}
              </div>

              <div className="mt-5 flex justify-end gap-2">
                <button type="button" onClick={() => setOpen(false)} className="btn-secondary">Batal</button>
                <SubmitBtn icon={<FileText className="h-4 w-4" />}>
                  {editing ? "Simpan perubahan" : "Simpan draft"}
                </SubmitBtn>
              </div>
            </ActionForm>
          </div>
        </div>
      )}
    </>
  );
}
