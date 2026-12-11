"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type AuthState = { error?: string; success?: string } | null;

/**
 * Hanya izinkan jalur internal. `next.startsWith("/")` saja tidak cukup:
 * "//evil.example" lolos dan diperlakukan peramban sebagai URL absolut,
 * sehingga penyerang bisa memakai halaman login kita untuk mengalihkan
 * korban ke situs luar setelah berhasil masuk.
 */
function safeNext(raw: string) {
  if (!raw.startsWith("/")) return "/dashboard";
  if (raw.startsWith("//") || raw.startsWith("/\\")) return "/dashboard";
  return raw;
}

export async function login(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const supabase = await createClient();
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const next = String(formData.get("next") ?? "/dashboard");

  if (!email || !password) return { error: "Email dan kata sandi wajib diisi." };

  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    const msg =
      error.message === "Invalid login credentials"
        ? "Email atau kata sandi salah. Periksa kembali."
        : error.message;
    return { error: msg };
  }

  revalidatePath("/", "layout");
  redirect(safeNext(next));
}

export async function register(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const supabase = await createClient();
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const fullName = String(formData.get("full_name") ?? "").trim();
  const phone = String(formData.get("phone") ?? "").trim();

  if (!email || !password || !fullName)
    return { error: "Nama lengkap, email, dan kata sandi wajib diisi." };
  if (password.length < 8)
    return { error: "Kata sandi minimal 8 karakter." };

  const { error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { full_name: fullName, role: "peserta", phone },
      emailRedirectTo: undefined,
    },
  });

  if (error) return { error: error.message };

  // Coba login otomatis (jika konfirmasi email dimatikan)
  const { error: signErr } = await supabase.auth.signInWithPassword({ email, password });
  if (signErr) {
    return {
      success:
        "Pendaftaran berhasil. Silakan cek email Anda untuk konfirmasi akun, lalu masuk.",
    };
  }

  revalidatePath("/", "layout");
  redirect("/dashboard");
}

export async function logout() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  revalidatePath("/", "layout");
  redirect("/login");
}
