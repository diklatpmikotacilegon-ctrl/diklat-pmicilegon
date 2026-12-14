"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, UserPlus, X } from "lucide-react";
import { createPeserta } from "@/app/actions/peserta";
import type { RegistrationStatus } from "@/lib/supabase/types";

const STATUS: { value: RegistrationStatus; label: string }[] = [
  { value: "accepted", label: "Diterima" },
  { value: "verified", label: "Terverifikasi" },
  { value: "submitted", label: "Menunggu verifikasi" },
  { value: "rejected", label: "Ditolak" },
];

/**
 * Tambah peserta lama ke sebuah kegiatan tanpa harus membuka halaman
 * kegiatan. Kegiatan wajib dipilih lebih dulu karena nomor registrasi
 * berurutan per kegiatan dan RLS menilai hak dari kegiatan tersebut.
 */
export function TambahPesertaDialog({
  kegiatan,
}: {
  kegiatan: { id: string; name: string; batch: string | null }[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function simpan(fd: FormData) {
    setPending(true);
    try {
      const res = await createPeserta(null, fd);
      setMsg({ ok: Boolean(res?.ok), text: res?.message ?? "" });
      if (res?.ok) {
        setOpen(false);
        router.refresh();
      }
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : "Gagal menyimpan." });
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => { setOpen(true); setMsg(null); }}
        className="btn-primary whitespace-nowrap text-xs"
      >
        <UserPlus className="h-4 w-4" /> Tambah peserta
      </button>

      {open && (
        <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-ink-950/40 p-4">
          <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-ink-100 px-5 py-3">
              <div>
                <h2 className="text-sm font-semibold text-ink-900">Tambah peserta</h2>
                <p className="text-[11px] text-ink-500">
                  Untuk peserta lama / hasil impor. Nomor registrasi dibuat otomatis bila dikosongkan.
                </p>
              </div>
              <button type="button" onClick={() => setOpen(false)} className="btn-ghost !p-1" aria-label="Tutup">
                <X className="h-4 w-4" />
              </button>
            </div>

            <form action={simpan} className="grid gap-3 p-5 sm:grid-cols-2">
              {msg?.text && (
                <p
                  className={`sm:col-span-2 rounded-lg px-3 py-2 text-xs ${
                    msg.ok ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"
                  }`}
                >
                  {msg.text}
                </p>
              )}

              <div className="sm:col-span-2">
                <label className="label">Kegiatan *</label>
                <select name="kegiatan_id" required className="input" defaultValue="">
                  <option value="">— pilih kegiatan —</option>
                  {kegiatan.map((k) => (
                    <option key={k.id} value={k.id}>
                      {k.name}{k.batch ? ` · ${k.batch}` : ""}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="label">Nama lengkap *</label>
                <input name="full_name" required className="input" />
              </div>

              <div>
                <label className="label">No. registrasi</label>
                <input name="reg_no" className="input" placeholder="otomatis bila kosong" />
              </div>
              <div>
                <label className="label">Status</label>
                <select name="status" className="input" defaultValue="accepted">
                  {STATUS.map((s) => (
                    <option key={s.value} value={s.value}>{s.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label">NIK</label>
                <input name="nik" className="input" />
              </div>
              <div>
                <label className="label">Jenis kelamin</label>
                <select name="gender" className="input" defaultValue="">
                  <option value="">—</option>
                  <option value="L">Laki-laki</option>
                  <option value="P">Perempuan</option>
                </select>
              </div>
              <div>
                <label className="label">Tempat lahir</label>
                <input name="birth_place" className="input" />
              </div>
              <div>
                <label className="label">Tanggal lahir</label>
                <input name="birth_date" type="date" className="input" />
              </div>
              <div>
                <label className="label">Email</label>
                <input name="email" type="email" className="input" />
              </div>
              <div>
                <label className="label">Telepon</label>
                <input name="phone" className="input" />
              </div>
              <div>
                <label className="label">Pendidikan</label>
                <input name="education" className="input" />
              </div>
              <div>
                <label className="label">Institusi</label>
                <input name="institution" className="input" />
              </div>
              <div>
                <label className="label">Asal / utusan</label>
                <input name="origin" className="input" />
              </div>
              <div>
                <label className="label">Alamat</label>
                <input name="address" className="input" />
              </div>

              <div className="flex justify-end gap-2 sm:col-span-2">
                <button type="button" onClick={() => setOpen(false)} className="btn-ghost text-sm" disabled={pending}>
                  Batal
                </button>
                <button type="submit" className="btn-primary text-sm" disabled={pending}>
                  {pending ? <Plus className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}
                  {pending ? "Menyimpan…" : "Simpan peserta"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
