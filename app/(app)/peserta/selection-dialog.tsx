"use client";

import { useState } from "react";
import { ClipboardCheck, X } from "lucide-react";
import { saveSelection } from "@/app/actions/diklat";
import { ActionForm, SubmitBtn } from "@/components/ui/action-form";

export type SelectionDraft = {
  interview_score: number | null;
  interview_notes: string | null;
  health_status: string | null;
  physical_status: string | null;
  admin_status: string | null;
  final_status: string | null;
};

/**
 * Dialog seleksi penerimaan peserta (administrasi, wawancara, kesehatan, fisik).
 * Aksi `saveSelection` sudah ada di server tetapi sebelumnya tidak pernah
 * dipanggil UI mana pun, sehingga kolom "Seleksi" di tabel peserta selalu
 * menampilkan "belum dinilai".
 */
export function SelectionDialog({
  registrationId,
  nama,
  selection,
}: {
  registrationId: string;
  nama: string;
  selection?: SelectionDraft | null;
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="btn-ghost !px-2 !py-1 text-xs"
        title="Catat hasil seleksi"
      >
        <ClipboardCheck className="h-3.5 w-3.5" />
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-ink-950/50 p-4 sm:p-8">
          <div className="w-full max-w-lg rounded-xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-ink-100 px-5 py-4">
              <div>
                <h2 className="font-semibold text-ink-950">Hasil seleksi</h2>
                <p className="text-xs text-ink-500">{nama}</p>
              </div>
              <button
                onClick={() => setOpen(false)}
                className="rounded-lg p-1.5 text-ink-400 hover:bg-ink-100"
                aria-label="Tutup"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <ActionForm action={saveSelection} className="max-h-[70vh] overflow-y-auto p-5">
              <input type="hidden" name="registration_id" value={registrationId} />

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="label" htmlFor="interview_score">Nilai wawancara (0–5)</label>
                  <input
                    id="interview_score"
                    name="interview_score"
                    type="number"
                    min={0}
                    max={5}
                    step={0.01}
                    className="input"
                    defaultValue={selection?.interview_score ?? ""}
                  />
                </div>
                <div>
                  <label className="label" htmlFor="final_status">Keputusan seleksi</label>
                  <select
                    id="final_status"
                    name="final_status"
                    className="input"
                    defaultValue={selection?.final_status ?? ""}
                  >
                    <option value="">Belum diputuskan</option>
                    <option value="lulus">Lulus</option>
                    <option value="cadangan">Cadangan</option>
                    <option value="tidak_lulus">Tidak lulus</option>
                  </select>
                </div>
                <div>
                  <label className="label" htmlFor="admin_status">Administrasi</label>
                  <select id="admin_status" name="admin_status" className="input" defaultValue={selection?.admin_status ?? ""}>
                    <option value="">Belum diperiksa</option>
                    <option value="lengkap">Lengkap</option>
                    <option value="kurang">Kurang</option>
                  </select>
                </div>
                <div>
                  <label className="label" htmlFor="health_status">Kesehatan</label>
                  <select id="health_status" name="health_status" className="input" defaultValue={selection?.health_status ?? ""}>
                    <option value="">Belum diperiksa</option>
                    <option value="sehat">Sehat</option>
                    <option value="catatan">Dengan catatan</option>
                    <option value="tidak_layak">Tidak layak</option>
                  </select>
                </div>
                <div>
                  <label className="label" htmlFor="physical_status">Tes fisik</label>
                  <select id="physical_status" name="physical_status" className="input" defaultValue={selection?.physical_status ?? ""}>
                    <option value="">Belum diperiksa</option>
                    <option value="lulus">Lulus</option>
                    <option value="tidak_lulus">Tidak lulus</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="label" htmlFor="interview_notes">Catatan wawancara</label>
                  <textarea
                    id="interview_notes"
                    name="interview_notes"
                    rows={2}
                    className="input"
                    defaultValue={selection?.interview_notes ?? ""}
                  />
                </div>
              </div>

              <p className="mt-3 text-[11px] text-ink-400">
                Menyimpan hasil seleksi tidak otomatis mengubah status pendaftaran; ubah
                status di kolom Tindakan bila peserta dinyatakan diterima.
              </p>

              <div className="mt-5 flex justify-end gap-2">
                <button type="button" onClick={() => setOpen(false)} className="btn-secondary">Batal</button>
                <SubmitBtn icon={<ClipboardCheck className="h-4 w-4" />}>Simpan seleksi</SubmitBtn>
              </div>
            </ActionForm>
          </div>
        </div>
      )}
    </>
  );
}
