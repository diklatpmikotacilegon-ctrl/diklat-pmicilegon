"use client";

import { useState } from "react";
import { Plus, X } from "lucide-react";
import { createKegiatan } from "@/app/actions/diklat";
import { ActionForm, SubmitBtn } from "@/components/ui/action-form";

export function NewKegiatanDialog({
  trainings,
  units,
}: {
  trainings: { id: string; code: string; name: string; duration_jpl: number }[];
  units: { id: string; name: string }[];
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button onClick={() => setOpen(true)} className="btn-primary">
        <Plus className="h-4 w-4" /> Kegiatan baru
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-ink-950/50 p-4 sm:p-8">
          <div className="w-full max-w-2xl rounded-xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-ink-100 px-5 py-4">
              <div>
                <h2 className="font-semibold text-ink-950">Buat kegiatan Diklat</h2>
                <p className="text-xs text-ink-500">
                  Kegiatan akan dibuat dengan status Pendaftaran.
                </p>
              </div>
              <button
                onClick={() => setOpen(false)}
                className="rounded-lg p-1.5 text-ink-400 hover:bg-ink-100"
                aria-label="Tutup"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <ActionForm action={createKegiatan} className="max-h-[75vh] overflow-y-auto p-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="label" htmlFor="name">Nama kegiatan</label>
                  <input
                    id="name"
                    name="name"
                    required
                    className="input"
                    placeholder="Diklat Dasar KSR PMI Unit ..."
                  />
                </div>
                <div>
                  <label className="label" htmlFor="training_id">Jenis Diklat</label>
                  <select id="training_id" name="training_id" required className="input">
                    {trainings.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name} ({t.duration_jpl} JPL)
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label" htmlFor="unit_id">Unit penyelenggara</label>
                  <select id="unit_id" name="unit_id" className="input">
                    <option value="">— Markas Kota Cilegon —</option>
                    {units.map((u) => (
                      <option key={u.id} value={u.id}>{u.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label" htmlFor="code">Kode kegiatan</label>
                  <input id="code" name="code" className="input" placeholder="KEG-2027-KSR-01" />
                </div>
                <div>
                  <label className="label" htmlFor="batch">Angkatan</label>
                  <input id="batch" name="batch" className="input" placeholder="Angkatan 2027" />
                </div>
                <div>
                  <label className="label" htmlFor="start_date">Tanggal mulai</label>
                  <input id="start_date" name="start_date" type="date" className="input" />
                </div>
                <div>
                  <label className="label" htmlFor="end_date">Tanggal selesai</label>
                  <input id="end_date" name="end_date" type="date" className="input" />
                </div>
                <div>
                  <label className="label" htmlFor="location">Lokasi</label>
                  <input id="location" name="location" className="input" placeholder="Aula ..." />
                </div>
                <div>
                  <label className="label" htmlFor="mode">Metode</label>
                  <select id="mode" name="mode" className="input">
                    <option value="offline">Offline</option>
                    <option value="online">Online</option>
                    <option value="hybrid">Hybrid</option>
                  </select>
                </div>
                <div>
                  <label className="label" htmlFor="target_participants">Target peserta</label>
                  <input
                    id="target_participants"
                    name="target_participants"
                    type="number"
                    defaultValue={30}
                    className="input"
                  />
                </div>
                <div>
                  <label className="label" htmlFor="budget">Anggaran (Rp)</label>
                  <input id="budget" name="budget" type="number" defaultValue={15000000} className="input" />
                </div>
                <div>
                  <label className="label" htmlFor="pic_name">Penanggung jawab</label>
                  <input id="pic_name" name="pic_name" className="input" />
                </div>
                <div>
                  <label className="label" htmlFor="pic_phone">No. HP PIC</label>
                  <input id="pic_phone" name="pic_phone" className="input" />
                </div>
              </div>

              <div className="mt-5 flex justify-end gap-2">
                <button type="button" onClick={() => setOpen(false)} className="btn-secondary">
                  Batal
                </button>
                <SubmitBtn icon={<Plus className="h-4 w-4" />}>Simpan kegiatan</SubmitBtn>
              </div>
            </ActionForm>
          </div>
        </div>
      )}
    </>
  );
}
