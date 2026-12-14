"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Trash2, X, AlertTriangle } from "lucide-react";
import { hapusKegiatan, updateKegiatan } from "@/app/actions/kegiatan";
import type { Kegiatan } from "@/lib/supabase/types";

/**
 * Ubah & hapus kegiatan dari daftar maupun halaman detail.
 *
 * `variant="baris"` menampilkan dua ikon kecil untuk dipakai di dalam kartu;
 * `variant="header"` menampilkan tombol teks di halaman detail.
 */
export function AksiKegiatan({
  kegiatan,
  variant = "baris",
}: {
  kegiatan: Pick<
    Kegiatan,
    | "id"
    | "name"
    | "batch"
    | "start_date"
    | "end_date"
    | "location"
    | "status"
    | "failure_reason"
    | "target_participants"
    | "pic_name"
    | "pic_phone"
    | "notes"
  >;
  variant?: "baris" | "header";
}) {
  const router = useRouter();
  const [mode, setMode] = useState<"edit" | "hapus" | null>(null);
  const [pending, setPending] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [status, setStatus] = useState(kegiatan.status);

  async function simpan(fd: FormData) {
    setPending(true);
    try {
      const res = await updateKegiatan(null, fd);
      setMsg({ ok: Boolean(res?.ok), text: res?.message ?? "" });
      if (res?.ok) {
        setMode(null);
        router.refresh();
      }
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : "Gagal menyimpan." });
    } finally {
      setPending(false);
    }
  }

  async function hapus() {
    const fd = new FormData();
    fd.set("id", kegiatan.id);
    setPending(true);
    try {
      const res = await hapusKegiatan(null, fd);
      setMsg({ ok: Boolean(res?.ok), text: res?.message ?? "" });
      if (res?.ok) {
        setMode(null);
        router.refresh();
      }
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : "Gagal menghapus." });
    } finally {
      setPending(false);
    }
  }

  const gagalAtauBatal = status === "failed" || status === "cancelled";

  const dialogEdit = mode === "edit" && (
    <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-ink-950/40 p-4">
      <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-xl bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-ink-100 px-5 py-3">
          <h2 className="text-sm font-semibold text-ink-900">Ubah kegiatan</h2>
          <button type="button" onClick={() => setMode(null)} className="btn-ghost !p-1" aria-label="Tutup">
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

          <input type="hidden" name="id" value={kegiatan.id} />

          <div className="sm:col-span-2">
            <label className="label">Nama kegiatan *</label>
            <input name="name" required defaultValue={kegiatan.name} className="input" />
          </div>
          <div>
            <label className="label">Angkatan</label>
            <input name="batch" defaultValue={kegiatan.batch ?? ""} className="input" />
          </div>
          <div>
            <label className="label">Target peserta</label>
            <input
              name="target_participants"
              type="number"
              min={1}
              defaultValue={kegiatan.target_participants ?? 30}
              className="input"
            />
          </div>
          <div>
            <label className="label">Tanggal mulai</label>
            <input
              name="start_date"
              type="date"
              defaultValue={kegiatan.start_date ?? ""}
              className="input"
            />
          </div>
          <div>
            <label className="label">Tanggal selesai</label>
            <input
              name="end_date"
              type="date"
              defaultValue={kegiatan.end_date ?? ""}
              className="input"
            />
          </div>
          <div>
            <label className="label">Lokasi</label>
            <input name="location" defaultValue={kegiatan.location ?? ""} className="input" />
          </div>
          <div>
            <label className="label">Status</label>
            <select
              name="status"
              className="input"
              value={status}
              onChange={(e) => setStatus(e.target.value as Kegiatan["status"])}
            >
              <option value="planning">Perencanaan</option>
              <option value="registration">Pendaftaran</option>
              <option value="selection">Seleksi</option>
              <option value="ongoing">Pelaksanaan</option>
              <option value="grading">Penilaian</option>
              <option value="certifying">Sertifikasi</option>
              <option value="completed">Selesai</option>
              <option value="failed">Gagal</option>
              <option value="cancelled">Dibatalkan</option>
            </select>
          </div>
          <div>
            <label className="label">PIC</label>
            <input name="pic_name" defaultValue={kegiatan.pic_name ?? ""} className="input" />
          </div>
          <div>
            <label className="label">No. HP PIC</label>
            <input name="pic_phone" defaultValue={kegiatan.pic_phone ?? ""} className="input" />
          </div>

          {gagalAtauBatal && (
            <div className="sm:col-span-2 rounded-lg border border-amber-200 bg-amber-50 p-3">
              <label className="label !text-amber-800">
                Alasan {status === "failed" ? "kegiatan gagal" : "pembatalan"} *
              </label>
              <textarea
                name="failure_reason"
                required
                rows={2}
                defaultValue={kegiatan.failure_reason ?? ""}
                className="input"
                placeholder="Contoh: fasilitator berhalangan dan peserta kurang dari kuota minimum"
              />
              <p className="mt-1 text-[11px] text-amber-700">
                Alasan ini tercatat pada riwayat kegiatan dan terlihat di dashboard.
              </p>
            </div>
          )}

          <div className="sm:col-span-2">
            <label className="label">Catatan</label>
            <textarea name="notes" rows={2} defaultValue={kegiatan.notes ?? ""} className="input" />
          </div>

          <div className="flex justify-end gap-2 sm:col-span-2">
            <button type="button" onClick={() => setMode(null)} className="btn-ghost text-sm" disabled={pending}>
              Batal
            </button>
            <button type="submit" className="btn-primary text-sm" disabled={pending}>
              {pending ? "Menyimpan…" : "Simpan perubahan"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );

  const dialogHapus = mode === "hapus" && (
    <div className="fixed inset-0 z-50 grid place-items-center bg-ink-950/40 p-4">
      <div className="w-full max-w-md rounded-xl bg-white p-5 shadow-xl">
        <div className="flex items-center gap-2 text-red-600">
          <AlertTriangle className="h-4 w-4" />
          <h2 className="text-sm font-semibold">Hapus kegiatan?</h2>
        </div>
        <p className="mt-2 text-sm text-ink-600">
          <strong>{kegiatan.name}</strong> beserta seluruh peserta, nilai, dan jadwalnya akan dihapus permanen.
          Bila kegiatan sudah berjalan, lebih aman menandainya <strong>Dibatalkan</strong> atau <strong>Gagal</strong>
          {" "}agar riwayatnya tetap ada.
        </p>
        {msg?.text && (
          <p className={`mt-3 rounded-lg px-3 py-2 text-xs ${msg.ok ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"}`}>
            {msg.text}
          </p>
        )}
        <div className="mt-4 flex justify-end gap-2">
          <button type="button" onClick={() => setMode(null)} className="btn-ghost text-sm" disabled={pending}>
            Batal
          </button>
          <button
            type="button"
            onClick={hapus}
            disabled={pending}
            className="btn-primary bg-red-600 text-sm hover:bg-red-700"
          >
            {pending ? "Menghapus…" : "Ya, hapus permanen"}
          </button>
        </div>
      </div>
    </div>
  );

  if (variant === "header") {
    return (
      <>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => { setMode("edit"); setMsg(null); }} className="btn-secondary text-xs">
            <Pencil className="h-3.5 w-3.5" /> Ubah
          </button>
          <button
            type="button"
            onClick={() => { setMode("hapus"); setMsg(null); }}
            className="btn-ghost text-xs text-red-600 hover:bg-red-50"
          >
            <Trash2 className="h-3.5 w-3.5" /> Hapus
          </button>
        </div>
        {msg && !mode && (
          <p className={`mt-1 text-right text-[10px] ${msg.ok ? "text-emerald-700" : "text-red-600"}`}>{msg.text}</p>
        )}
        {dialogEdit}
        {dialogHapus}
      </>
    );
  }

  return (
    <>
      <div className="flex items-center justify-end gap-1">
        <button
          type="button"
          onClick={(e) => { e.preventDefault(); e.stopPropagation(); setMode("edit"); setMsg(null); }}
          className="btn-ghost !px-2 !py-1 text-xs"
          title={`Ubah ${kegiatan.name}`}
        >
          <Pencil className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={(e) => { e.preventDefault(); e.stopPropagation(); setMode("hapus"); setMsg(null); }}
          className="btn-ghost !px-2 !py-1 text-xs text-red-600 hover:bg-red-50"
          title={`Hapus ${kegiatan.name}`}
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
      {msg && !mode && (
        <p className={`text-right text-[10px] ${msg.ok ? "text-emerald-700" : "text-red-600"}`}>{msg.text}</p>
      )}
      {dialogEdit}
      {dialogHapus}
    </>
  );
}
