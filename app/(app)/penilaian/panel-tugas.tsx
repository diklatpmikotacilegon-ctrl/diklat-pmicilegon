"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Ban, Copy, Link2, Pencil, Plus, Trash2, X } from "lucide-react";
import {
  buatTugasNilai,
  cabutTugas,
  hapusTugas,
  ubahTugas,
  type TugasRingkas,
} from "@/app/actions/penilaian";
import { JENIS_LABEL, SCOPE_LABEL, SCOPE_TUGAS, type JenisPenilaian } from "@/lib/penilaian";

/** Format ringkas jam WIB, mis. "12 Des, 08.00". */
function waktuPendek(iso: string) {
  return new Date(iso).toLocaleString("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

const SCOPE = SCOPE_TUGAS;

export function PanelTugas({
  kegiatanId,
  peserta,
  tugas,
  admin,
}: {
  kegiatanId: string;
  peserta: { id: string; full_name: string }[];
  tugas: TugasRingkas[];
  admin: boolean;
}) {
  const [buka, setBuka] = useState(false);
  const [tautanBaru, setTautanBaru] = useState<string | null>(null);
  const [pesan, setPesan] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, mulai] = useTransition();
  const router = useRouter();
  const [edit, setEdit] = useState<TugasRingkas | null>(null);

  function kirim(fd: FormData) {
    mulai(async () => {
      setPesan(null);
      const hasil = await buatTugasNilai(null, fd);
      setPesan({ ok: Boolean(hasil?.ok), text: hasil?.message ?? "" });
      if (hasil?.token) {
        setTautanBaru(`${window.location.origin}/input-nilai/${hasil.token}`);
        setBuka(false);
        router.refresh();
      }
    });
  }

  function simpanEdit(fd: FormData) {
    mulai(async () => {
      setPesan(null);
      const hasil = await ubahTugas(null, fd);
      setPesan({ ok: Boolean(hasil?.ok), text: hasil?.message ?? "" });
      if (hasil?.ok) {
        setEdit(null);
        router.refresh();
      }
    });
  }

  function aksi(fn: typeof cabutTugas, id: string) {
    mulai(async () => {
      const fd = new FormData();
      fd.set("id", id);
      const hasil = await fn(null, fd);
      setPesan({ ok: Boolean(hasil?.ok), text: hasil?.message ?? "" });
      router.refresh();
    });
  }

  if (!admin) {
    return (
      <p className="px-4 py-6 text-sm text-ink-500">
        Hanya Super Admin dan Admin Markas yang dapat membuat atau mencabut tugas input nilai.
      </p>
    );
  }

  return (
    <div className="divide-y divide-ink-100">
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
        <p className="text-xs text-ink-500">
          Penginput membuka tautan, mengisi nilai, lalu menekan simpan. Tidak perlu akun dan tidak bisa melihat data lain.
        </p>
        <button type="button" className="btn-primary text-sm" onClick={() => setBuka((v) => !v)} disabled={!kegiatanId}>
          <Plus className="h-4 w-4" /> Buat tugas
        </button>
      </div>

      {pesan && (
        <p className={`px-4 py-2 text-sm ${pesan.ok ? "text-emerald-700" : "text-red-600"}`} role="status">
          {pesan.text}
        </p>
      )}

      {tautanBaru && (
        <div className="bg-emerald-50 px-4 py-3">
          <p className="text-xs font-semibold text-emerald-900">Tautan tugas (hanya tampil sekali — salin sekarang):</p>
          <div className="mt-2 flex gap-2">
            <input readOnly value={tautanBaru} className="input flex-1 bg-white text-xs" aria-label="Tautan tugas" />
            <button
              type="button"
              className="btn-secondary text-sm"
              onClick={() => navigator.clipboard?.writeText(tautanBaru)}
            >
              <Copy className="h-4 w-4" /> Salin
            </button>
          </div>
          <p className="mt-2 text-[11px] text-emerald-800">
            Kirim tautan ini ke penginput. Tautan tidak disimpan dalam bentuk terbuka, jadi tidak bisa ditampilkan lagi
            setelah halaman ditutup — buat tugas baru bila hilang.
          </p>
        </div>
      )}

      {buka && (
        <form action={kirim} className="grid gap-3 bg-ink-50/60 px-4 py-4 sm:grid-cols-2">
          <label className="block">
            <span className="label">Nama penginput *</span>
            <input className="input" name="assignee_name" required placeholder="mis. Sdr. Andi (panitia)" />
          </label>
          <label className="block">
            <span className="label">Nomor HP / WA</span>
            <input className="input" name="assignee_phone" placeholder="08…" />
          </label>
          <label className="block">
            <span className="label">Jenis penilaian *</span>
            <select className="input" name="scope" defaultValue="kap">
              {SCOPE.map((s) => (
                <option key={s} value={s}>
                  {SCOPE_LABEL[s]}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="label">Untuk peserta</span>
            <select className="input" name="registration_id" defaultValue="">
              <option value="">Semua peserta kegiatan</option>
              {peserta.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.full_name}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="label">Mulai berlaku</span>
            <input className="input" name="starts_at" type="datetime-local" />
            <span className="mt-1 block text-[10px] text-ink-400">Kosongkan = langsung bisa dipakai.</span>
          </label>
          <label className="block">
            <span className="label">Berlaku sampai</span>
            <input className="input" name="expires_at" type="datetime-local" />
            <span className="mt-1 block text-[10px] text-ink-400">Kosongkan = tanpa batas waktu.</span>
          </label>
          <label className="block">
            <span className="label">Catatan</span>
            <input className="input" name="notes" placeholder="opsional" />
          </label>
          <input type="hidden" name="kegiatan_id" value={kegiatanId} />
          <div className="flex items-center gap-2 sm:col-span-2">
            <button type="submit" className="btn-primary text-sm" disabled={pending}>
              <Link2 className="h-4 w-4" /> {pending ? "Membuat…" : "Buat tautan tugas"}
            </button>
            <button type="button" className="btn-ghost text-sm" onClick={() => setBuka(false)}>
              Batal
            </button>
          </div>
        </form>
      )}

      {tugas.length === 0 ? (
        <p className="px-4 py-6 text-sm text-ink-500">Belum ada tugas input untuk kegiatan ini.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px]">
            <thead className="border-b border-ink-100 bg-ink-50">
              <tr>
                <th className="th">Penginput</th>
                <th className="th">Jenis</th>
                <th className="th">Peserta</th>
                <th className="th">Status</th>
                <th className="th">Terakhir dipakai</th>
                <th className="th w-40 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ink-100">
              {tugas.map((t) => {
                const mati = Boolean(t.revoked_at);
                const sekarang = Date.now();
                const lewat = t.expires_at ? new Date(t.expires_at).getTime() < sekarang : false;
                const belum = t.starts_at ? new Date(t.starts_at).getTime() > sekarang : false;
                return (
                  <tr key={t.id} className="hover:bg-ink-50/60">
                    <td className="td">
                      <p className="font-medium text-ink-900">{t.assignee_name}</p>
                      <p className="text-[11px] text-ink-400">{t.assignee_phone ?? "—"}</p>
                    </td>
                    <td className="td text-sm">
                      {t.scope === "semua" ? "Semua jenis" : (JENIS_LABEL[t.scope as JenisPenilaian] ?? t.scope)}
                      {t.notes && <p className="text-[11px] text-ink-400">{t.notes}</p>}
                    </td>
                    <td className="td text-sm">{t.nama_peserta ?? <span className="text-ink-400">Semua peserta</span>}</td>
                    <td className="td">
                      <span
                        className={`badge ${
                          mati
                            ? "bg-ink-100 text-ink-500"
                            : lewat
                              ? "bg-amber-100 text-amber-800"
                              : belum
                                ? "bg-sky-100 text-sky-800"
                                : "bg-emerald-100 text-emerald-700"
                        }`}
                      >
                        {mati ? "Dicabut" : lewat ? "Kedaluwarsa" : belum ? "Terjadwal" : "Aktif"}
                      </span>
                      <span className="mt-1 block text-[10px] leading-tight text-ink-400">
                        {t.starts_at ? `mulai ${waktuPendek(t.starts_at)}` : "langsung aktif"}
                        <br />
                        {t.expires_at ? `s/d ${waktuPendek(t.expires_at)}` : "tanpa batas"}
                      </span>
                    </td>
                    <td className="td text-xs text-ink-500">
                      {t.last_used_at ? new Date(t.last_used_at).toLocaleString("id-ID") : "Belum"}
                    </td>
                    <td className="td text-right">
                      <div className="flex justify-end gap-1.5">
                        {!mati && (
                          <button
                            type="button"
                            className="btn-ghost text-xs"
                            onClick={() => aksi(cabutTugas, t.id)}
                            disabled={pending}
                          >
                            <Ban className="h-3.5 w-3.5" /> Cabut
                          </button>
                        )}
                        {!mati && (
                          <button
                            type="button"
                            className="btn-ghost text-xs"
                            onClick={() => setEdit(t)}
                            disabled={pending}
                          >
                            <Pencil className="h-3.5 w-3.5" /> Ubah
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn-ghost text-xs text-red-600"
                          onClick={() => aksi(hapusTugas, t.id)}
                          disabled={pending}
                        >
                          <Trash2 className="h-3.5 w-3.5" /> Hapus
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {edit && (
        <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-ink-950/40 p-4">
          <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-ink-100 px-5 py-3">
              <div>
                <h2 className="text-sm font-semibold text-ink-900">Ubah tugas input</h2>
                <p className="text-[11px] text-ink-500">
                  Tautan tugas tidak berubah — penginput tetap memakai tautan yang sudah dibagikan.
                </p>
              </div>
              <button type="button" onClick={() => setEdit(null)} className="btn-ghost !p-1" aria-label="Tutup">
                <X className="h-4 w-4" />
              </button>
            </div>

            <form action={simpanEdit} className="grid gap-3 p-5 sm:grid-cols-2">
              <input type="hidden" name="id" value={edit.id} />
              <label className="block">
                <span className="label">Nama penginput *</span>
                <input className="input" name="assignee_name" required defaultValue={edit.assignee_name} />
              </label>
              <label className="block">
                <span className="label">Nomor HP / WA</span>
                <input className="input" name="assignee_phone" defaultValue={edit.assignee_phone ?? ""} />
              </label>
              <label className="block">
                <span className="label">Jenis penilaian *</span>
                <select className="input" name="scope" defaultValue={edit.scope}>
                  {SCOPE.map((sc) => (
                    <option key={sc} value={sc}>{SCOPE_LABEL[sc]}</option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="label">Untuk peserta</span>
                <select className="input" name="registration_id" defaultValue={edit.registration_id ?? ""}>
                  <option value="">Semua peserta kegiatan</option>
                  {peserta.map((p) => (
                    <option key={p.id} value={p.id}>{p.full_name}</option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="label">Mulai berlaku</span>
                <input
                  className="input"
                  name="starts_at"
                  type="datetime-local"
                  defaultValue={edit.starts_at ? edit.starts_at.slice(0, 16) : ""}
                />
              </label>
              <label className="block">
                <span className="label">Berlaku sampai</span>
                <input
                  className="input"
                  name="expires_at"
                  type="datetime-local"
                  defaultValue={edit.expires_at ? edit.expires_at.slice(0, 16) : ""}
                />
              </label>
              <label className="block sm:col-span-2">
                <span className="label">Catatan</span>
                <input className="input" name="notes" defaultValue={edit.notes ?? ""} />
              </label>

              <div className="flex justify-end gap-2 sm:col-span-2">
                <button type="button" onClick={() => setEdit(null)} className="btn-ghost text-sm" disabled={pending}>
                  Batal
                </button>
                <button type="submit" className="btn-primary text-sm" disabled={pending}>
                  {pending ? "Menyimpan…" : "Simpan perubahan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}