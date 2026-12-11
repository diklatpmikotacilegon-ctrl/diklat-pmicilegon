"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getSession } from "@/lib/auth";
import type { ActionState } from "@/app/actions/diklat";

/**
 * Perbarui profil pengguna yang sedang masuk.
 *
 * Hanya kolom "milik sendiri" yang dapat diubah di sini: nama, telepon, dan
 * avatar. Peran, organisasi, dan unit sengaja TIDAK dapat diubah sendiri —
 * kalau bisa, peserta dapat menaikkan dirinya menjadi admin. Kolom itu hanya
 * diubah admin lewat /pengguna.
 */
export async function perbaruiProfil(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase, user } = await getSession();

  const nama = String(fd.get("full_name") ?? "").trim();
  const telepon = String(fd.get("phone") ?? "").trim();
  const avatar = String(fd.get("avatar_url") ?? "").trim();

  if (nama.length < 3) return { ok: false, message: "Nama lengkap minimal 3 karakter." };
  if (nama.length > 120) return { ok: false, message: "Nama lengkap terlalu panjang." };
  if (telepon && !/^[0-9+()\-\s]{6,20}$/.test(telepon)) {
    return { ok: false, message: "Nomor HP tidak valid (contoh: 0812…)." };
  }
  if (avatar && !/^https:\/\//.test(avatar)) {
    return { ok: false, message: "Tautan foto harus diawali https://." };
  }

  const { error } = await supabase
    .from("profiles")
    .update({
      full_name: nama,
      phone: telepon || null,
      avatar_url: avatar || null,
    } as never)
    .eq("id", user.id);

  if (error) return { ok: false, message: `Gagal menyimpan profil: ${error.message}` };

  // Sinkronkan nama ke metadata auth supaya fallback di lib/auth.ts (dipakai
  // bila baris profil gagal dibaca) tidak menampilkan nama lama.
  await supabase.auth.updateUser({ data: { full_name: nama } });

  revalidatePath("/profil");
  revalidatePath("/", "layout");
  return { ok: true, message: "Profil tersimpan." };
}

/** Ganti kata sandi sendiri (butuh verifikasi kata sandi lama). */
export async function gantiSandi(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase, user } = await getSession();
  const email = user.email;
  if (!email) return { ok: false, message: "Akun ini tidak memakai email/kata sandi." };

  const lama = String(fd.get("sandi_lama") ?? "");
  const baru = String(fd.get("sandi_baru") ?? "");
  const ulang = String(fd.get("sandi_ulang") ?? "");

  if (lama.length < 6) return { ok: false, message: "Kata sandi lama wajib diisi." };
  if (baru.length < 8) return { ok: false, message: "Kata sandi baru minimal 8 karakter." };
  if (baru !== ulang) return { ok: false, message: "Konfirmasi kata sandi tidak sama." };
  if (baru === lama) return { ok: false, message: "Kata sandi baru harus berbeda dari yang lama." };

  // Supabase tidak menyediakan endpoint "cek sandi lama" untuk sesi aktif,
  // jadi dicoba masuk ulang memakai sandi lama lebih dulu.
  const cek = await createClient();
  const { error: salah } = await cek.auth.signInWithPassword({ email, password: lama });
  if (salah) return { ok: false, message: "Kata sandi lama tidak sesuai." };

  const { error } = await supabase.auth.updateUser({ password: baru });
  if (error) return { ok: false, message: `Gagal mengganti kata sandi: ${error.message}` };

  return { ok: true, message: "Kata sandi berhasil diganti." };
}
