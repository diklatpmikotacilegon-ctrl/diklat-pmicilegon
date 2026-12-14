"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Building2, Plus, X } from "lucide-react";
import { useActionState } from "react";
import { createKegiatanV2 } from "@/app/actions/kegiatan";
import type { ActionState } from "@/app/actions/diklat";
import { SubmitBtn } from "@/components/ui/action-form";

type Unit = { id: string; name: string; code?: string | null };

/**
 * Form kegiatan baru — dipakai admin maupun operator unit.
 *
 * Bagian "Unit penyelenggara" punya dua mode: memilih unit yang sudah ada,
 * atau membuat penyelenggara baru langsung di dalam form ini. Sebelumnya unit
 * hanya bisa berasal dari seed sehingga kegiatan untuk penyelenggara baru
 * (sekolah/markas yang belum terdaftar) tidak mungkin dibuat — inilah yang
 * membuat "tambah kegiatan" terasa gagal: unitnya tidak ada di daftar.
 */
export function FormKegiatan({
  trainings,
  units,
  operatorUnitId,
  tombol = "primary",
}: {
  trainings: { id: string; code: string; name: string; duration_jpl: number }[];
  units: Unit[];
  /** Bila diisi, pilihan unit dikunci ke unit operator yang sedang masuk. */
  operatorUnitId?: string | null;
  tombol?: "primary" | "ghost";
}) {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const [banding, setBanding] = useState<"pilih" | "baru">("pilih");
  const [state, formAction] = useActionState<ActionState, FormData>(
    async (prev, fd) => {
      const hasil = await createKegiatanV2(prev, fd);
      // Muat ulang daftar hanya bila benar-benar tersimpan; pesan galat tetap
      // terlihat di dalam form agar pengguna bisa memperbaiki isiannya.
      if (hasil?.ok) router.refresh();
      return hasil;
    },
    null as ActionState
  );

  const tutup = () => {
    setOpen(false);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={tombol === "primary" ? "btn-primary" : "btn-ghost text-xs"}
      >
        <Plus className="h-4 w-4" /> Kegiatan baru
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-ink-950/50 p-4 sm:p-8">
          <div className="w-full max-w-2xl rounded-xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-ink-100 px-5 py-4">
              <div>
                <h2 className="font-semibold text-ink-950">Buat kegiatan Diklat</h2>
                <p className="text-xs text-ink-500">
                  Kegiatan dibuat dengan status <strong>Pendaftaran</strong> dan bisa diubah kapan saja.
                </p>
              </div>
              <button
                type="button"
                onClick={tutup}
                className="rounded-lg p-1.5 text-ink-400 hover:bg-ink-100"
                aria-label="Tutup"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form action={formAction} className="max-h-[75vh] overflow-y-auto p-5">
              {state?.message && (
                <p
                  role="status"
                  className={`mb-4 rounded-lg px-3 py-2 text-xs ${
                    state.ok ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"
                  }`}
                >
                  {state.message}
                </p>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="label" htmlFor="name">
                    Nama kegiatan <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="name"
                    name="name"
                    required
                    className="input"
                    placeholder="Diklat Dasar KSR PMI Unit ..."
                  />
                </div>

                <div>
                  <label className="label" htmlFor="training_id">
                    Jenis Diklat <span className="text-red-500">*</span>
                  </label>
                  <select id="training_id" name="training_id" required className="input">
                    <option value="">— pilih jenis diklat —</option>
                    {trainings.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name} ({t.duration_jpl} JPL)
                      </option>
                    ))}
                  </select>
                  {trainings.length === 0 && (
                    <p className="mt-1 text-[11px] text-red-600">
                      Belum ada jenis Diklat. Tambahkan lebih dulu di menu Kurikulum.
                    </p>
                  )}
                </div>

                {/* ---------------- unit penyelenggara ---------------- */}
                <div className="sm:col-span-2 rounded-lg border border-ink-200 bg-ink-50/60 p-3">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span className="label !mb-0 flex items-center gap-1.5">
                      <Building2 className="h-3.5 w-3.5 text-ink-500" /> Unit penyelenggara
                    </span>
                    {!operatorUnitId && (
                      <div className="flex gap-1 rounded-lg bg-white p-0.5 text-[11px]">
                        <button
                          type="button"
                          onClick={() => setBanding("pilih")}
                          className={`rounded px-2 py-1 ${
                            banding === "pilih" ? "bg-pmi-100 font-medium text-pmi-700" : "text-ink-500"
                          }`}
                        >
                          Pilih yang ada
                        </button>
                        <button
                          type="button"
                          onClick={() => setBanding("baru")}
                          className={`rounded px-2 py-1 ${
                            banding === "baru" ? "bg-pmi-100 font-medium text-pmi-700" : "text-ink-500"
                          }`}
                        >
                          + Penyelenggara baru
                        </button>
                      </div>
                    )}
                  </div>

                  {operatorUnitId ? (
                    <p className="text-xs text-ink-600">
                      Dikunci ke unit akun Anda. Kegiatan otomatis menjadi milik unit ini.
                    </p>
                  ) : banding === "pilih" ? (
                    <>
                      <select id="unit_id" name="unit_id" className="input" defaultValue="">
                        <option value="">— pilih unit penyelenggara —</option>
                        {units.map((u) => (
                          <option key={u.id} value={u.id}>
                            {u.name}
                          </option>
                        ))}
                      </select>
                      <p className="mt-1 text-[11px] text-ink-500">
                        Unit tidak ada di daftar? Pilih <strong>+ Penyelenggara baru</strong>.
                      </p>
                    </>
                  ) : (
                    <div className="grid gap-2 sm:grid-cols-2">
                      <div className="sm:col-span-2">
                        <label className="label" htmlFor="unit_baru">
                          Nama penyelenggara baru <span className="text-red-500">*</span>
                        </label>
                        <input
                          id="unit_baru"
                          name="unit_baru"
                          className="input"
                          placeholder="PMI Kecamatan ... / SMA ... / Markas ..."
                        />
                      </div>
                      <div>
                        <label className="label" htmlFor="unit_baru_jenis">Jenis</label>
                        <select
                          id="unit_baru_jenis"
                          name="unit_baru_jenis"
                          className="input"
                          defaultValue="lainnya"
                        >
                          <option value="universitas">Universitas</option>
                          <option value="sekolah">Sekolah</option>
                          <option value="markas">Markas</option>
                          <option value="lainnya">Lainnya</option>
                        </select>
                      </div>
                      <div>
                        <label className="label" htmlFor="unit_baru_kode">Kode unit</label>
                        <input
                          id="unit_baru_kode"
                          name="unit_baru_kode"
                          className="input"
                          placeholder="otomatis bila kosong"
                        />
                      </div>
                      <div>
                        <label className="label" htmlFor="unit_baru_kontak">Kontak person</label>
                        <input id="unit_baru_kontak" name="unit_baru_kontak" className="input" />
                      </div>
                      <div>
                        <label className="label" htmlFor="unit_baru_telepon">Telepon</label>
                        <input id="unit_baru_telepon" name="unit_baru_telepon" className="input" />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="label" htmlFor="unit_baru_alamat">Alamat</label>
                        <input id="unit_baru_alamat" name="unit_baru_alamat" className="input" />
                      </div>
                    </div>
                  )}
                </div>

                <div>
                  <label className="label" htmlFor="code">Kode kegiatan</label>
                  <input id="code" name="code" className="input" placeholder="KEG-2027-KSR-01 (otomatis bila kosong)" />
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
                    min={1}
                    defaultValue={30}
                    className="input"
                  />
                </div>
                <div>
                  <label className="label" htmlFor="pic_name">Penanggung jawab</label>
                  <input id="pic_name" name="pic_name" className="input" />
                </div>
                <div>
                  <label className="label" htmlFor="pic_phone">No. HP PIC</label>
                  <input id="pic_phone" name="pic_phone" className="input" />
                </div>
                <div className="sm:col-span-2">
                  <label className="label" htmlFor="notes">Catatan</label>
                  <textarea id="notes" name="notes" rows={2} className="input" />
                </div>
              </div>

              <div className="mt-5 flex justify-end gap-2">
                <button type="button" onClick={tutup} className="btn-secondary">
                  Batal
                </button>
                <SubmitBtn icon={<Plus className="h-4 w-4" />}>Simpan kegiatan</SubmitBtn>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
