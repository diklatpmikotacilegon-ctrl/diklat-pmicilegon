"use client";

import { useActionState } from "react";
import { Loader2, UserPlus } from "lucide-react";
import { register, type AuthState } from "@/app/actions/auth";

export function RegisterForm() {
  const [state, action, pending] = useActionState<AuthState, FormData>(register, null);

  return (
    <form action={action} className="mt-8 space-y-4">
      <div>
        <label htmlFor="full_name" className="label">Nama lengkap</label>
        <input id="full_name" name="full_name" required placeholder="Sesuai KTP" className="input" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="email" className="label">Email</label>
          <input id="email" name="email" type="email" required placeholder="nama@email.com" className="input" />
        </div>
        <div>
          <label htmlFor="phone" className="label">No. WhatsApp</label>
          <input id="phone" name="phone" placeholder="08xx xxxx xxxx" className="input" />
        </div>
      </div>
      <div>
        <label htmlFor="password" className="label">Kata sandi</label>
        <input
          id="password"
          name="password"
          type="password"
          required
          minLength={8}
          placeholder="Minimal 8 karakter"
          className="input"
        />
      </div>

      {state?.error && (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>
      )}
      {state?.success && (
        <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{state.success}</p>
      )}

      <button type="submit" disabled={pending} className="btn-primary w-full">
        {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}
        Buat akun
      </button>
      <p className="text-center text-xs text-ink-400">
        Dengan mendaftar, Anda menyetujui kode etik relawan dan prinsip dasar Gerakan
        Palang Merah dan Bulan Sabit Merah Internasional.
      </p>
    </form>
  );
}
