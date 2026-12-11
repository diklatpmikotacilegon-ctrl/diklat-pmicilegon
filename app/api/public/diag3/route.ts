import { NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";

export const dynamic = "force-dynamic";

/**
 * ENDPOINT DIAGNOSTIK SEMENTARA — bukan bagian fitur aplikasi.
 *
 * Membandingkan dua jalur permintaan Next:
 *  - HTML penuh (navigasi keras / muat ulang)
 *  - payload RSC (`RSC: 1`), yang dipakai navigasi sisi-klien SETELAH
 *    Server Action memanggil redirect()
 *
 * Keluaran sengaja ringkas (hanya angka & boolean) supaya tidak terpotong.
 * Hapus setelah diagnosis selesai.
 */
export async function GET(request: Request) {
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
  const origin = new URL(request.url).origin;

  type Hasil = {
    s: number; // status
    loc: string | null; // location header
    n: number; // panjang body
    lempar404: boolean; // penanda NEXT_NOT_FOUND / NEXT_HTTP_ERROR_FALLBACK
    isiDasbor: boolean;
    judul404: number; // berapa kali teks 404 muncul
    ctype: string | null;
  };

  async function probe(path: string, rsc: boolean): Promise<Hasil> {
    const res = await fetch(origin + path + (rsc ? "?_rsc=p1" : ""), {
      headers: rsc ? { cookie, RSC: "1" } : { cookie },
      redirect: "manual",
      cache: "no-store",
    });
    const body = await res.text();
    const hitung = (body.match(/GALAT 404/g) ?? []).length;
    return {
      s: res.status,
      loc: res.headers.get("location"),
      n: body.length,
      lempar404: /NEXT_NOT_FOUND|NEXT_HTTP_ERROR_FALLBACK/.test(body),
      isiDasbor: /Kegiatan aktif|Selamat datang,/.test(body),
      judul404: hitung,
      ctype: res.headers.get("content-type"),
    };
  }

  const hasil: Record<string, Hasil> = {};
  // Path yang dilalui pengguna saat login.
  hasil["/ html"] = await probe("/", false);
  hasil["/ rsc"] = await probe("/", true);
  hasil["/login rsc"] = await probe("/login", true);
  hasil["/dashboard html"] = await probe("/dashboard", false);
  hasil["/dashboard rsc"] = await probe("/dashboard", true);
  hasil["/kegiatan rsc"] = await probe("/kegiatan", true);
  // Pembanding: path yang memang tidak ada.
  hasil["/tidak-ada html"] = await probe("/tidak-ada-ini", false);
  hasil["/tidak-ada rsc"] = await probe("/tidak-ada-ini", true);

  return NextResponse.json({ origin, hasil });
}
