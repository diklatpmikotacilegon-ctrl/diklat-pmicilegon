import { NextResponse } from "next/server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";

export const dynamic = "force-dynamic";

/**
 * ENDPOINT DIAGNOSTIK SEMENTARA — bukan bagian fitur aplikasi.
 *
 * Menjalankan login/signup langsung ke GoTrue lalu mengembalikan error mentah
 * (message, status, code) yang biasanya disembunyikan oleh pesanAuth().
 * Hanya menerima email yang terdaftar di allowlist akun demo, dan tidak
 * pernah mengembalikan token/sesi. Hapus berkas ini setelah akar masalah
 * "Database error querying schema" ditemukan.
 */
const EMAILS = ["admin@diklatpmi.test", "pelatih@diklatpmi.test", "relawan@diklatpmi.test"];

export async function GET(request: Request) {
  const url = new URL(request.url);
  const email = (url.searchParams.get("email") ?? "").trim().toLowerCase();
  const password = url.searchParams.get("password") ?? "";

  if (!EMAILS.includes(email)) {
    return NextResponse.json({ error: "email tidak diizinkan" }, { status: 400 });
  }
  if (!password) {
    return NextResponse.json({ error: "password wajib" }, { status: 400 });
  }

  const supabase = createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } }
  );

  const started = Date.now();
  const mode = url.searchParams.get("mode") ?? "login";

  // mode=signup: mendaftarkan email baru sekali pakai. Dipakai hanya untuk
  // membedakan kegagalan pada jalur BACA (login) vs TULIS (insert user).
  if (mode === "signup") {
    const probe = `probe+${Date.now()}@diklatpmi.test`;
    const { data: sData, error: sErr } = await supabase.auth.signUp({
      email: probe,
      password: "ProbeSementara123!",
    });
    return NextResponse.json({
      mode,
      ok: !sErr,
      ms: Date.now() - started,
      probe,
      message: sErr?.message ?? null,
      status: sErr?.status ?? null,
      code: (sErr as { code?: string } | null)?.code ?? null,
      userId: sData?.user?.id ?? null,
    });
  }

  try {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    const ms = Date.now() - started;

    if (error) {
      return NextResponse.json({
        ok: false,
        ms,
        message: error.message,
        status: error.status,
        code: (error as { code?: string }).code ?? null,
        name: error.name,
        // detail mentah dari respons GoTrue, bila ada
        raw: JSON.parse(JSON.stringify(error)),
      });
    }

    return NextResponse.json({
      ok: true,
      ms,
      userId: data.user?.id ?? null,
      email: data.user?.email ?? null,
      expiresAt: data.session?.expires_at ?? null,
    });
  } catch (e) {
    return NextResponse.json({
      ok: false,
      ms: Date.now() - started,
      thrown: String(e),
      stack: e instanceof Error ? e.stack : null,
    });
  }
}
