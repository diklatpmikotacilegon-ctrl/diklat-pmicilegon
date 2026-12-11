"use client";

import { useActionState, useState } from "react";
import { Check, KeyRound, Loader2, Save, UserRound } from "lucide-react";
import { gantiSandi, perbaruiProfil } from "@/app/actions/profil";
import type { ActionState } from "@/app/actions/diklat";

function Pesan({ state }: { state: ActionState }) {
  if (!state?.message) return null;
  return (
    <p
      role="status"
      className={`flex items-center gap-1.5 text-sm ${state.ok ? "text-emerald-700" : "text-red-600"}`}
    >
      {state.ok && <Check className="h-4 w-4" />}
      {state.message}
    </p>
  );
}

export function FormProfil({
  awal,
}: {
  awal: { full_name: string; phone: string | null; avatar_url: string | null; email: string | null };
}) {
  const [state, kirim, pending] = useActionState(perbaruiProfil, null);
  const [nama, setNama] = useState(awal.full_name);
  const [foto, setFoto] = useState(awal.avatar_url ?? "");

  const inisial = nama
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((k) => k[0]?.toUpperCase())
    .join("");

  return (
    <form action={kirim} className="space-y-4">
      <div className="flex items-center gap-4">
        {foto ? (
          // eslint-disable-next-line @next/next/no-img-element -- foto eksternal, tidak lewat pengoptimal gambar
          <img
            src={foto}
            alt={`Foto ${nama}`}
            className="h-16 w-16 rounded-full border border-ink-200 object-cover"
          />
        ) : (
          <span className="grid h-16 w-16 place-items-center rounded-full bg-pmi-100 text-lg font-semibold text-pmi-700">
            {inisial || <UserRound className="h-6 w-6" />}
          </span>
        )}
        <div className="text-sm">
          <p className="font-medium text-ink-900">{nama || "Tanpa nama"}</p>
          <p className="text-ink-500">{awal.email ?? "—"}</p>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="label">Nama lengkap *</span>
          <input
            className="input"
            name="full_name"
            required
            minLength={3}
            maxLength={120}
            value={nama}
            onChange={(e) => setNama(e.target.value)}
          />
        </label>
        <label className="block">
          <span className="label">Nomor HP / WA</span>
          <input className="input" name="phone" defaultValue={awal.phone ?? ""} placeholder="0812…" />
        </label>
        <label className="block sm:col-span-2">
          <span className="label">Tautan foto profil (opsional)</span>
          <input
            className="input"
            name="avatar_url"
            value={foto}
            onChange={(e) => setFoto(e.target.value)}
            placeholder="https://…"
          />
          <span className="mt-1 block text-[11px] text-ink-400">
            Tempel tautan gambar (mis. foto di Google Drive yang dibagikan publik).
          </span>
        </label>
        <label className="block sm:col-span-2">
          <span className="label">Email</span>
          <input className="input bg-ink-50" value={awal.email ?? ""} readOnly disabled />
          <span className="mt-1 block text-[11px] text-ink-400">
            Email adalah identitas masuk. Hubungi admin bila perlu diubah.
          </span>
        </label>
      </div>

      <div className="flex items-center gap-3">
        <button type="submit" className="btn-primary text-sm" disabled={pending}>
          {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          {pending ? "Menyimpan…" : "Simpan profil"}
        </button>
        <Pesan state={state} />
      </div>
    </form>
  );
}

export function FormSandi() {
  const [state, kirim, pending] = useActionState(gantiSandi, null);

  return (
    <form action={kirim} className="grid gap-3 sm:grid-cols-3">
      <label className="block">
        <span className="label">Kata sandi lama *</span>
        <input className="input" type="password" name="sandi_lama" required autoComplete="current-password" />
      </label>
      <label className="block">
        <span className="label">Kata sandi baru *</span>
        <input className="input" type="password" name="sandi_baru" required minLength={8} autoComplete="new-password" />
      </label>
      <label className="block">
        <span className="label">Ulangi kata sandi baru *</span>
        <input className="input" type="password" name="sandi_ulang" required minLength={8} autoComplete="new-password" />
      </label>
      <div className="flex items-center gap-3 sm:col-span-3">
        <button type="submit" className="btn-secondary text-sm" disabled={pending}>
          {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
          {pending ? "Mengganti…" : "Ganti kata sandi"}
        </button>
        <Pesan state={state} />
      </div>
    </form>
  );
}
