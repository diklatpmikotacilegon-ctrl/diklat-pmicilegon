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

/**
 * Rute tujuan yang dijamin ada.
 *
 * Setelah sesi terbentuk, middleware akan mengalihkan `/login` ke `/dashboard`
 * secara otomatis, dan halaman itu merender konten berbeda menurut peran.
 * Membatasi tujuan ke daftar tertutup mencegah pengguna terdampar di alamat
 * yang tidak pernah ada (mis. `/` atau sisa tautan lama di bilah alamat).
 */
const TUJUAN_DIIZINKAN = ["/dashboard"] as const;

function tujuanAman(raw: string) {
  const bersih = safeNext(raw).split("?")[0];
  return (TUJUAN_DIIZINKAN as readonly string[]).includes(bersih) ? bersih : "/dashboard";
}

/**
 * Terjemahkan galat Supabase Auth ke bahasa Indonesia.
 *
 * Sebelumnya pesan mentah seperti "Database error querying schema" muncul apa
 * adanya di layar login. Pesan itu menyesatkan: pengguna mengira salah kata
 * sandi, padahal yang rusak adalah infrastruktur basis data (hak akses tabel
 * hilang). Sekarang gangguan server dibedakan tegas dari kredensial salah.
 */
function pesanAuth(message: string, code?: string) {
  const m = message.toLowerCase();
  const c = (code ?? "").toLowerCase();

  // Gangguan di sisi server / basis data.
  if (
    m.includes("database error") ||
    m.includes("querying schema") ||
    m.includes("unexpected_failure") ||
    c === "unexpected_failure" ||
    m.includes("connection") ||
    m.includes("timeout")
  ) {
    return (
      "Layanan autentikasi sedang bermasalah, bukan akun Anda. " +
      "Silakan coba lagi beberapa saat lagi; bila tetap gagal hubungi administrator."
    );
  }

  // Kredensial.
  if (m.includes("invalid login credentials") || c === "invalid_credentials") {
    return "Email atau kata sandi salah. Periksa kembali.";
  }
  if (m.includes("email not confirmed")) {
    return "Email belum dikonfirmasi. Periksa kotak masuk Anda lalu masuk kembali.";
  }
  if (m.includes("too many requests") || m.includes("rate limit")) {
    return "Terlalu banyak percobaan masuk. Tunggu sebentar lalu coba lagi.";
  }
  if (m.includes("user not found")) {
    return "Akun dengan email tersebut tidak terdaftar.";
  }

  return `Gagal masuk: ${message}`;
}

export async function login(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const supabase = await createClient();
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const next = String(formData.get("next") ?? "/dashboard");

  if (!email || !password) return { error: "Email dan kata sandi wajib diisi." };

  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    // Catat ke log server agar administrator bisa membedakan gangguan
    // infrastruktur dari kesalahan pengguna.
    console.error(
      "[SIMDIKLAT] Login gagal:",
      error.status,
      error.code,
      error.message,
      "| URL:",
      process.env.NEXT_PUBLIC_SUPABASE_URL,
      "| penyebab:",
      (error as { cause?: unknown }).cause
    );
    return { error: pesanAuth(error.message, error.code) };
  }

  revalidatePath("/", "layout");
  redirect(tujuanAman(next));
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

  if (error) {
    console.error("[SIMDIKLAT] Pendaftaran gagal:", error.status, error.code, error.message);
    return { error: pesanAuth(error.message, error.code) };
  }

  // Coba login otomatis (jika konfirmasi email dimatikan)
  const { error: signErr } = await supabase.auth.signInWithPassword({ email, password });
  if (signErr) {
    return {
      success:
        "Pendaftaran berhasil. Silakan cek email Anda untuk konfirmasi akun, lalu masuk.",
    };
  }

  revalidatePath("/", "layout");
  redirect(tujuanAman("/dashboard"));
}

export async function logout() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  revalidatePath("/", "layout");
  redirect("/login");
}
