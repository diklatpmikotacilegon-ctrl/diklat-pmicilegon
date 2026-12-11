import { NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";

export const dynamic = "force-dynamic";

/**
 * ENDPOINT DIAGNOSTIK SEMENTARA — bukan bagian fitur aplikasi.
 *
 * Mereproduksi persis yang dilakukan peramban setelah login: masuk lewat
 * Supabase Auth, lalu meminta halaman tujuan memakai cookie sesi yang baru
 * terbentuk. Dengan begitu terlihat apakah 404 berasal dari routing,
 * middleware, atau dari halamannya sendiri.
 *
 * Tidak mengembalikan token. Hapus setelah diagnosis selesai.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const cookieJar: { name: string; value: string }[] = [];

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => cookieJar,
        setAll: (list) => {
          list.forEach(({ name, value }) => cookieJar.push({ name, value }));
        },
      },
    }
  );

  const { error } = await supabase.auth.signInWithPassword({
    email: "admin@diklatpmi.test",
    password: "Simdiklat2026!",
  });

  if (error) {
    return NextResponse.json({ step: "login", ok: false, message: error.message, status: error.status });
  }

  const cookieHeader = cookieJar.map((c) => `${c.name}=${c.value}`).join("; ");
  const origin = url.origin;

  const target = url.searchParams.get("to") ?? "/dashboard";
  const results: Record<string, unknown> = {};

  for (const path of ["/dashboard", "/kegiatan", "/pengguna"]) {
    try {
      const res = await fetch(origin + path, {
        headers: { cookie: cookieHeader },
        redirect: "manual",
        cache: "no-store",
      });
      const body = res.status >= 200 && res.status < 300 ? await res.text() : "";
      // Cari konteks di sekitar kemunculan teks 404 untuk tahu bagian mana yang merendernya.
      const idx = body.search(/GALAT 404|Halaman tidak ditemukan/);
      const sekitar404 = idx >= 0 ? body.slice(Math.max(0, idx - 700), idx + 300).replace(/\s+/g, " ") : null;
      const sebelumDasbor = body.search(/Selamat datang|Dasbor/);
      const sekitarDasbor = sebelumDasbor >= 0 ? body.slice(Math.max(0, sebelumDasbor - 300), sebelumDasbor + 200).replace(/\s+/g, " ") : null;
      results[path] = {
        status: res.status,
        location: res.headers.get("location"),
        adaTeks404: /GALAT 404|Halaman tidak ditemukan/.test(body),
        adaDasbor: /Selamat datang|Dasbor|Kegiatan/.test(body),
        posisi404: idx,
        posisiDasbor: sebelumDasbor,
        panjangHtml: body.length,
        sekitar404,
        sekitarDasbor,
      };
    } catch (e) {
      results[path] = { thrown: String(e) };
    }
  }

  return NextResponse.json({
    step: "login",
    ok: true,
    jumlahCookie: cookieJar.length,
    namaCookie: cookieJar.map((c) => c.name),
    target,
    hasil: results,
  });
}
