"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus, Trash2, X } from "lucide-react";
import { hapusPelatih, tambahPelatih, ubahPelatih } from "@/app/actions/pelatih";
import type { ActionState } from "@/app/actions/diklat";
import type { Trainer } from "@/lib/supabase/types";

/**
 * CRUD pelatih.
 *
 * `pelatih` kosong + `baru` → tombol tambah di header halaman.
 * `pelatih` terisi        → ikon ubah/hapus pada satu kartu pelatih.
 */
export function FormPelatih({
  pelatih,
  baru = false,
  bolehHapus = false,
}: {
  pelatih?: Trainer;
  baru?: boolean;
  bolehHapus?: boolean;
}) {
  const router = useRouter();
  const [mode, setMode] = useState<"tambah" | "edit" | "hapus" | null>(null);
  const [pending, setPending] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function jalankan(
    aksi: (p: ActionState, fd: FormData) => Promise<ActionState>,
    fd: FormData
  ) {
    setPending(true);
    try {
      const res = await aksi(null, fd);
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

  const dialog = mode && mode !== "hapus" && (
    <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-ink-950/40 p-4">
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-xl bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-ink-100 px-5 py-3">
          <h2 className="text-sm font-semibold text-ink-900">
            {mode === "tambah" ? "Tambah pelatih" : `Ubah ${pelatih?.full_name ?? ""}`}
          </h2>
          <button type="button" onClick={() => setMode(null)} className="btn-ghost !p-1" aria-label="Tutup">
            <X className="h-4 w-4" />
          </button>
        </div>

        <form
          action={(fd) => jalankan(mode === "tambah" ? tambahPelatih : ubahPelatih, fd)}
          className="grid gap-3 p-5 sm:grid-cols-2"
        >
          {msg?.text && (
            <p
              className={`sm:col-span-2 rounded-lg px-3 py-2 text-xs ${
                msg.ok ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"
              }`}
            >
              {msg.text}
            </p>
          )}
          {mode === "edit" && pelatih && <input type="hidden" name="id" value={pelatih.id} />}

          <div className="sm:col-span-2">
            <label className="label">Nama lengkap *</label>
            <input name="full_name" required className="input" defaultValue={pelatih?.full_name ?? ""} />
          </div>
          <div>
            <label className="label">Jenis kelamin</label>
            <select name="gender" className="input" defaultValue={pelatih?.gender ?? ""}>
              <option value="">—</option>
              <option value="L">Laki-laki</option>
              <option value="P">Perempuan</option>
            </select>
          </div>
          <div>
            <label className="label">Telepon</label>
            <input name="phone" className="input" defaultValue={pelatih?.phone ?? ""} />
          </div>
          <div>
            <label className="label">Email</label>
            <input name="email" type="email" className="input" defaultValue={pelatih?.email ?? ""} />
          </div>
          <div>
            <label className="label">Organisasi</label>
            <input
              name="organization"
              className="input"
              defaultValue={pelatih?.organization ?? ""}
              placeholder="PMI Kota Cilegon / Provinsi Banten"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="label">Sertifikasi</label>
            <input
              name="certification"
              className="input"
              defaultValue={pelatih?.certification ?? ""}
              placeholder="Pelatih KSR Bersertifikat PMI"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="label">Bidang keahlian</label>
            <input
              name="expertise"
              className="input"
              defaultValue={(pelatih?.expertise ?? []).join(", ")}
              placeholder="KSR, Siaga Bencana, P3K"
            />
            <span className="mt-1 block text-[11px] text-ink-500">Pisahkan dengan koma.</span>
          </div>
          <div className="sm:col-span-2">
            <label className="label">Ringkasan / bio</label>
            <textarea name="bio" rows={2} className="input" defaultValue={pelatih?.bio ?? ""} />
          </div>

          {mode === "edit" && (
            <label className="flex items-center gap-2 text-sm text-ink-700 sm:col-span-2">
              <input
                type="checkbox"
                name="is_active"
                value="1"
                defaultChecked={pelatih?.is_active ?? true}
                className="h-4 w-4 rounded border-ink-300"
              />
              Pelatih aktif (tersedia untuk ditugaskan)
            </label>
          )}

          <div className="flex justify-end gap-2 sm:col-span-2">
            <button type="button" onClick={() => setMode(null)} className="btn-ghost text-sm" disabled={pending}>
              Batal
            </button>
            <button type="submit" className="btn-primary text-sm" disabled={pending}>
              {pending ? "Menyimpan…" : "Simpan"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );

  const konfirmasi = mode === "hapus" && pelatih && (
    <div className="fixed inset-0 z-50 grid place-items-center bg-ink-950/40 p-4">
      <div className="w-full max-w-md rounded-xl bg-white p-5 shadow-xl">
        <h2 className="text-sm font-semibold text-ink-900">Hapus pelatih?</h2>
        <p className="mt-2 text-sm text-ink-600">
          <strong>{pelatih.full_name}</strong> akan dihapus dari basis data pelatih. Pelatih yang sudah
          punya penugasan tidak bisa dihapus — nonaktifkan saja agar riwayat mengajar tetap utuh.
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
            disabled={pending}
            onClick={() => {
              const fd = new FormData();
              fd.set("id", pelatih.id);
              jalankan(hapusPelatih, fd);
            }}
            className="btn-primary bg-red-600 text-sm hover:bg-red-700"
          >
            {pending ? "Menghapus…" : "Ya, hapus"}
          </button>
        </div>
      </div>
    </div>
  );

  if (baru) {
    return (
      <>
        <button
          type="button"
          onClick={() => { setMode("tambah"); setMsg(null); }}
          className="btn-primary"
        >
          <Plus className="h-4 w-4" /> Tambah pelatih
        </button>
        {msg && !mode && (
          <p className={`mt-1 text-right text-[10px] ${msg.ok ? "text-emerald-700" : "text-red-600"}`}>{msg.text}</p>
        )}
        {dialog}
      </>
    );
  }

  if (!pelatih) return null;

  return (
    <>
      <div className="mt-3 flex items-center justify-end gap-1 border-t border-ink-100 pt-2">
        <button
          type="button"
          onClick={() => { setMode("edit"); setMsg(null); }}
          className="btn-ghost !px-2 !py-1 text-xs"
          title={`Ubah ${pelatih.full_name}`}
        >
          <Pencil className="h-3.5 w-3.5" /> Ubah
        </button>
        {bolehHapus && (
          <button
            type="button"
            onClick={() => { setMode("hapus"); setMsg(null); }}
            className="btn-ghost !px-2 !py-1 text-xs text-red-600 hover:bg-red-50"
            title={`Hapus ${pelatih.full_name}`}
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
      {msg && !mode && (
        <p className={`mt-1 text-right text-[10px] ${msg.ok ? "text-emerald-700" : "text-red-600"}`}>{msg.text}</p>
      )}
      {dialog}
      {konfirmasi}
    </>
  );
}
