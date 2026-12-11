import { NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";

export const dynamic = "force-dynamic";

/**
 * ENDPOINT DIAGNOSTIK SEMENTARA — bukan bagian fitur aplikasi.
 *
 * Setelah Server Action memanggil redirect(), peramban TIDAK meminta HTML
 * biasa; ia meminta payload RSC (header `RSC: 1`). Jalur itu memakai kode
 * render yang berbeda dari permintaan halaman penuh, jadi 404 hanya pada
 * jalur ini akan menjelaskan mengapa pengguna melihat halaman 404 meski
 * server merender normal.
 *
 * Tidak mengembalikan token. Hapus setelah diagnosis selesai.
 */
export async function GET() {
  const jar: { name: string; value: string }[] = [];
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => jar,
        setAll: (list) => list.forEach((c) => jar.push({ name: c.name, value: c.value })),
      },
    }
  );

  const { error } = await supabase.auth.signInWithPassword({
    email: "admin@diklatpmi.test",
    password: "Simdiklat2026!",
  });
  if (error) return NextResponse.json({ login: "gagal", message: error.message });

  const cookie = jar.map((c) => `${c.name}=${c.value}`).join("; ");
  const origin = new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost").origin;

  async function probe(path: string, rsc: boolean) {
    const url = origin + path + (rsc ? "?_rsc=probe1" : "");
    const res = await fetch(url, {
      headers: {
        cookie,
        ...(rsc ? { RSC: "1", "Next-Router-State-Tree": encodeURIComponent(JSON.stringify(["", { children: ["(app)", { children: ["dashboard", { children: ["__PAGE__", {}] }] }] }, null, null, true])) } : {}),
      },
      redirect: "manual",
      cache: "no-store",
    });
    const body = await res.text();
    return {
      status: res.status,
      location: res.headers.get("location"),
      contentType: res.headers.get("content-type"),
      panjang: body.length,
      // Penanda khas Next untuk hasil "not found" pada payload RSC.
      adaLempar404: /NEXT_HTTP_ERROR_FALLBACK|NEXT_NOT_FOUND/.test(body),
      adaIsi404: /GALAT 404/.test(body),
      // Penanda isi dasbor yang sebenarnya.
      adaIsiDasbor: /Selamat datang,|Kegiatan aktif/.test(body),
      awal: body.slice(0, 220).replace(/\s+/g, " "),
    };
  }

  return NextResponse.json({
    origin,
    html: await probe("/dashboard", false),
    rsc: await probe("/dashboard", true),
  });
}
