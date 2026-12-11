"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus, Trash2, X } from "lucide-react";
import { createPeserta, deletePeserta, updatePeserta } from "@/app/actions/peserta";
import type { RegistrationStatus } from "@/lib/supabase/types";

type Peserta = {
  id: string;
  reg_no: string | null;
  full_name: string;
  nik: string | null;
  gender: string | null;
  birth_place: string | null;
  birth_date: string | null;
  address: string | null;
  phone: string | null;
  email: string | null;
  education: string | null;
  institution: string | null;
  origin: string | null;
  status: RegistrationStatus;
};

const STATUS_OPTIONS: { value: RegistrationStatus; label: string }[] = [
  { value: "submitted", label: "Diajukan" },
  { value: "verified", label: "Terverifikasi" },
  { value: "accepted", label: "Diterima" },
  { value: "rejected", label: "Ditolak" },
];

function Field({
  label,
  name,
  defaultValue,
  type = "text",
  required,
  placeholder,
}: {
  label: string;
  name: string;
  defaultValue?: string | null;
  type?: string;
  required?: boolean;
  placeholder?: string;
}) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      <input
        className="input"
        name={name}
        type={type}
        defaultValue={defaultValue ?? ""}
        required={required}
        placeholder={placeholder}
      />
    </label>
  );
}

/**
 * CRUD peserta pada satu kegiatan.
 * - `baru`  : tombol "Tambah peserta" untuk header kartu.
 * - default : aksi edit/hapus untuk satu baris peserta.
 */
export function PesertaManager({
  kegiatanId,
  peserta,
  baru = false,
}: {
  kegiatanId: string;
  peserta?: Peserta;
  baru?: boolean;
}) {
  const [mode, setMode] = useState<"tambah" | "edit" | null>(null);
  const [hapus, setHapus] = useState(false);
  const [pending, setPending] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const router = useRouter();

  async function kirim(formData: FormData, jenis: "tambah" | "edit") {
    setPending(true);
    try {
      const res = jenis === "tambah" ? await createPeserta(null, formData) : await updatePeserta(null, formData);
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

  async function konfirmasiHapus() {
    if (!peserta) return;
    const fd = new FormData();
    fd.set("id", peserta.id);
    setPending(true);
    try {
      const res = await deletePeserta(null, fd);
      setMsg({ ok: Boolean(res?.ok), text: res?.message ?? "" });
      if (res?.ok) {
        setHapus(false);
        router.refresh();
      }
    } finally {
      setPending(false);
    }
  }

  // Satu modal dipakai varian header maupun baris.
  const dialog = mode ? (
    <div className="fixed inset-0 z-50 grid place-items-center bg-ink-950/40 p-4">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-ink-100 px-5 py-3">
          <h2 className="text-sm font-semibold text-ink-900">
            {mode === "tambah" ? "Tambah peserta" : `Edit ${peserta?.full_name ?? ""}`}
          </h2>
          <button type="button" onClick={() => setMode(null)} className="btn-ghost !p-1" aria-label="Tutup">
            <X className="h-4 w-4" />
          </button>
        </div>

        <form
          action={(fd) => {
            fd.set("kegiatan_id", kegiatanId);
            if (mode === "edit" && peserta) fd.set("id", peserta.id);
            return kirim(fd, mode);
          }}
          className="grid gap-3 p-5 sm:grid-cols-2"
        >
          <div className="sm:col-span-2">
            <Field label="Nama lengkap *" name="full_name" defaultValue={peserta?.full_name} required />
          </div>
          <Field
            label="No. registrasi"
            name="reg_no"
            defaultValue={peserta?.reg_no}
            placeholder="otomatis bila kosong"
          />
          {mode === "tambah" && (
            <label className="block">
              <span className="label">Status</span>
              <select className="input" name="status" defaultValue="accepted">
                {STATUS_OPTIONS.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </label>
          )}
          <Field label="NIK" name="nik" defaultValue={peserta?.nik} />
          <label className="block">
            <span className="label">Jenis kelamin</span>
            <select className="input" name="gender" defaultValue={peserta?.gender ?? ""}>
              <option value="">—</option>
              <option value="L">Laki-laki</option>
              <option value="P">Perempuan</option>
            </select>
          </label>
          <Field label="Tempat lahir" name="birth_place" defaultValue={peserta?.birth_place} />
          <Field label="Tanggal lahir" name="birth_date" type="date" defaultValue={peserta?.birth_date} />
          <Field label="Email" name="email" type="email" defaultValue={peserta?.email} />
          <Field label="Telepon" name="phone" defaultValue={peserta?.phone} />
          <Field label="Pendidikan" name="education" defaultValue={peserta?.education} />
          <Field label="Institusi" name="institution" defaultValue={peserta?.institution} />
          <div className="sm:col-span-2">
            <Field label="Asal / utusan" name="origin" defaultValue={peserta?.origin} />
          </div>
          <div className="sm:col-span-2">
            <Field label="Alamat" name="address" defaultValue={peserta?.address} />
          </div>

          <div className="flex items-center justify-end gap-2 sm:col-span-2">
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
  ) : null;

  const konfirmasi = hapus ? (
    <div className="fixed inset-0 z-50 grid place-items-center bg-ink-950/40 p-4">
      <div className="w-full max-w-md rounded-xl bg-white p-5 shadow-xl">
        <h2 className="text-sm font-semibold text-ink-900">Hapus peserta?</h2>
        <p className="mt-2 text-sm text-ink-600">
          <strong>{peserta?.full_name}</strong> akan dihapus dari kegiatan ini beserta data penilaiannya. Tindakan ini
          tidak dapat dibatalkan.
        </p>
        <div className="mt-4 flex justify-end gap-2">
          <button type="button" onClick={() => setHapus(false)} className="btn-ghost text-sm" disabled={pending}>
            Batal
          </button>
          <button
            type="button"
            onClick={konfirmasiHapus}
            disabled={pending}
            className="btn-primary bg-red-600 text-sm hover:bg-red-700"
          >
            {pending ? "Menghapus…" : "Ya, hapus"}
          </button>
        </div>
      </div>
    </div>
  ) : null;

  if (baru) {
    return (
      <>
        <button
          type="button"
          onClick={() => {
            setMode("tambah");
            setMsg(null);
          }}
          className="btn-primary text-xs"
        >
          <Plus className="h-4 w-4" /> Tambah peserta
        </button>
        {msg && (
          <p className={`mt-1 text-right text-[10px] ${msg.ok ? "text-emerald-700" : "text-red-600"}`}>{msg.text}</p>
        )}
        {dialog}
      </>
    );
  }

  if (!peserta) return null;

  return (
    <>
      <div className="flex items-center justify-end gap-1">
        <button
          type="button"
          onClick={() => {
            setMode("edit");
            setMsg(null);
          }}
          className="btn-ghost !px-2 !py-1 text-xs"
          title={`Edit ${peserta.full_name}`}
        >
          <Pencil className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => {
            setHapus(true);
            setMsg(null);
          }}
          className="btn-ghost !px-2 !py-1 text-xs text-red-600 hover:bg-red-50"
          title={`Hapus ${peserta.full_name}`}
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>

      {msg && (
        <p className={`mt-1 text-right text-[10px] ${msg.ok ? "text-emerald-700" : "text-red-600"}`}>{msg.text}</p>
      )}

      {dialog}
      {konfirmasi}
    </>
  );
}
