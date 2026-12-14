"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Building2, KeyRound, Pencil, Plus, Power, X } from "lucide-react";
import {
  aktifkanOperator,
  buatAkunOperator,
  nonaktifkanOperator,
  resetSandiOperator,
  ubahOperator,
} from "@/app/actions/operator";
import type { ActionState } from "@/app/actions/diklat";

type Unit = { id: string; name: string; code: string | null };
type Operator = {
  id: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  unit_id: string | null;
  unit_name: string | null;
  is_active: boolean;
  jumlah_kegiatan: number | null;
};

/**
 * Panel akun operator unit.
 *
 * Unit penyelenggara diambil dari tabel `units` — persis daftar yang muncul
 * pada form kegiatan. Jadi unit yang dipakai membuat kegiatan di hari yang
 * sama otomatis bisa diberi akun operator, tanpa data ganda.
 */
export function PanelOperator({
  operator,
  units,
}: {
  operator: Operator[];
  units: Unit[];
}) {
  const router = useRouter();
  const [mode, setMode] = useState<"baru" | { edit: Operator } | null>(null);
  const [pending, setPending] = useState(false);
  const [pesan, setPesan] = useState<{ ok: boolean; text: string } | null>(null);

  async function jalankan(
    aksi: (p: ActionState, fd: FormData) => Promise<ActionState>,
    fd: FormData
  ) {
    setPending(true);
    try {
      const res = await aksi(null, fd);
      setPesan({ ok: Boolean(res?.ok), text: res?.message ?? "" });
      if (res?.ok) {
        setMode(null);
        router.refresh();
      }
    } catch (e) {
      setPesan({ ok: false, text: e instanceof Error ? e.message : "Aksi gagal." });
    } finally {
      setPending(false);
    }
  }

  const dialog = mode && (
    <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-ink-950/40 p-4">
      <div className="w-full max-w-lg rounded-xl bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-ink-100 px-5 py-3">
          <h2 className="text-sm font-semibold text-ink-900">
            {mode === "baru" ? "Akun operator baru" : `Ubah ${mode.edit.full_name}`}
          </h2>
          <button type="button" onClick={() => setMode(null)} className="btn-ghost !p-1" aria-label="Tutup">
            <X className="h-4 w-4" />
          </button>
        </div>

        <form
          action={(fd) =>
            jalankan(mode === "baru" ? buatAkunOperator : ubahOperator, fd)
          }
          className="grid gap-3 p-5"
        >
          {pesan?.text && (
            <p
              className={`rounded-lg px-3 py-2 text-xs ${
                pesan.ok ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"
              }`}
            >
              {pesan.text}
            </p>
          )}
          {mode !== "baru" && <input type="hidden" name="id" value={mode.edit.id} />}

          <label className="block">
            <span className="label">Nama lengkap *</span>
            <input
              name="full_name"
              required
              className="input"
              defaultValue={mode === "baru" ? "" : mode.edit.full_name}
            />
          </label>

          {mode === "baru" && (
            <label className="block">
              <span className="label">Email *</span>
              <input name="email" type="email" required className="input" placeholder="operator@unit.pmi.or.id" />
            </label>
          )}
          {mode !== "baru" && (
            <p className="rounded-lg bg-ink-50 px-3 py-2 text-xs text-ink-600">
              Email masuk: <strong>{mode.edit.email}</strong> (tidak bisa diubah dari sini)
            </p>
          )}

          <label className="block">
            <span className="label">Telepon</span>
            <input name="phone" className="input" defaultValue={mode === "baru" ? "" : mode.edit.phone ?? ""} />
          </label>

          <label className="block">
            <span className="label">Unit penyelenggara *</span>
            <select
              name="unit_id"
              required
              className="input"
              defaultValue={mode === "baru" ? "" : mode.edit.unit_id ?? ""}
            >
              <option value="">— pilih unit —</option>
              {units.map((u) => (
                <option key={u.id} value={u.id}>{u.name}</option>
              ))}
            </select>
            <span className="mt-1 block text-[11px] text-ink-500">
              Operator hanya bisa mengelola kegiatan yang ia buat untuk unit ini.
            </span>
          </label>

          {mode === "baru" && (
            <label className="block">
              <span className="label">Kata sandi awal</span>
              <input
                name="password"
                type="text"
                className="input"
                placeholder="kosongkan untuk dibuat otomatis"
              />
            </label>
          )}

          {mode !== "baru" && (
            <label className="flex items-center gap-2 text-sm text-ink-700">
              <input
                type="checkbox"
                name="is_active"
                value="1"
                defaultChecked={mode.edit.is_active}
                className="h-4 w-4 rounded border-ink-300"
              />
              Akun aktif
            </label>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <button type="button" onClick={() => setMode(null)} className="btn-ghost text-sm" disabled={pending}>
              Batal
            </button>
            <button type="submit" className="btn-primary text-sm" disabled={pending}>
              {pending ? "Menyimpan…" : mode === "baru" ? "Buat akun" : "Simpan"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );

  return (
    <div className="card card-pad">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-semibold text-ink-900">
            <Building2 className="h-4 w-4 text-pmi-600" /> Operator unit penyelenggara
          </h3>
          <p className="mt-0.5 text-xs text-ink-500">
            Akun yang mengelola kegiatan untuk satu unit. Unit diambil dari daftar Unit penyelenggara
            pada form kegiatan.
          </p>
        </div>
        <button
          type="button"
          onClick={() => { setMode("baru"); setPesan(null); }}
          className="btn-primary text-xs"
        >
          <Plus className="h-4 w-4" /> Buat akun operator
        </button>
      </div>

      {pesan?.text && !mode && (
        <p
          className={`mt-3 rounded-lg px-3 py-2 text-xs ${
            pesan.ok ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"
          }`}
        >
          {pesan.text}
        </p>
      )}

      {units.length === 0 && (
        <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
          Belum ada unit penyelenggara. Buat unit lebih dulu lewat form <strong>Kegiatan baru →
          Penyelenggara baru</strong>.
        </p>
      )}

      {operator.length === 0 ? (
        <p className="mt-4 rounded-lg border border-dashed border-ink-200 px-3 py-6 text-center text-xs text-ink-500">
          Belum ada akun operator. Buat satu untuk setiap unit yang menyelenggarakan Diklat.
        </p>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[620px] text-xs">
            <thead>
              <tr className="border-b border-ink-100 text-left text-ink-500">
                <th className="th">Operator</th>
                <th className="th">Unit</th>
                <th className="th text-center">Kegiatan dibuat</th>
                <th className="th text-center">Status</th>
                <th className="th text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ink-100">
              {operator.map((o) => (
                <tr key={o.id}>
                  <td className="td">
                    <p className="font-medium text-ink-900">{o.full_name}</p>
                    <p className="text-[11px] text-ink-400">{o.email}</p>
                  </td>
                  <td className="td">{o.unit_name ?? <span className="text-red-600">tanpa unit</span>}</td>
                  <td className="td text-center">{o.jumlah_kegiatan ?? 0}</td>
                  <td className="td text-center">
                    <span className={`badge ${o.is_active ? "bg-emerald-100 text-emerald-700" : "bg-ink-100 text-ink-500"}`}>
                      {o.is_active ? "Aktif" : "Nonaktif"}
                    </span>
                  </td>
                  <td className="td">
                    <div className="flex items-center justify-end gap-1">
                      <button
                        type="button"
                        title="Ubah"
                        disabled={pending}
                        onClick={() => { setMode({ edit: o }); setPesan(null); }}
                        className="btn-ghost !px-2 !py-1"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        title="Reset kata sandi"
                        disabled={pending}
                        onClick={() => jalankan(resetSandiOperator, fdDari({ id: o.id }))}
                        className="btn-ghost !px-2 !py-1"
                      >
                        <KeyRound className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        title={o.is_active ? "Nonaktifkan" : "Aktifkan"}
                        disabled={pending}
                        onClick={() =>
                          jalankan(o.is_active ? nonaktifkanOperator : aktifkanOperator, fdDari({ id: o.id }))
                        }
                        className={`btn-ghost !px-2 !py-1 ${o.is_active ? "text-red-600 hover:bg-red-50" : "text-emerald-700"}`}
                      >
                        <Power className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {dialog}
    </div>
  );
}

function fdDari(obj: Record<string, string>) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(obj)) fd.set(k, v);
  return fd;
}
