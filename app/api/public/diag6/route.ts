import { NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";

export const dynamic = "force-dynamic";

/** SEMENTARA: buka halaman cetak sertifikat sebagai tiap peran, laporkan status. */
export async function GET(request: Request) {
  const u = new URL(request.url);
  const email = u.searchParams.get("email") ?? "relawan@diklatpmi.test";
  const id = u.searchParams.get("id") ?? "d115390c-a4e6-4478-9105-b15eef897bf8";

  const jar: { name: string; value: string }[] = [];
  const sb = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { cookies: { getAll: () => jar, setAll: (l) => l.forEach((c) => jar.push(c)) } }
  );
  const { error } = await sb.auth.signInWithPassword({ email, password: "Simdiklat2026!" });
  if (error) return NextResponse.json({ login: "gagal", pesan: error.message });

  const cookie = jar.map((c) => `${c.name}=${c.value}`).join("; ");
  const origin = u.origin;
  const hasil: Record<string, unknown> = {};
  for (const pid of [id, "00000000-0000-0000-0000-000000000000"]) {
    const r = await fetch(`${origin}/sertifikat/cetak/${pid}`, {
      headers: { cookie },
      redirect: "manual",
      cache: "no-store",
    });
    const body = await r.text();
    const teks = body
      .replace(/<script[\s\S]*?<\/script>/g, "")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ");
    hasil[pid] = {
      status: r.status,
      loc: r.headers.get("location"),
      judul404: /GALAT 404/.test(teks),
      adaTeksSertifikat: /Sertifikat Kompetensi/.test(teks),
      awal: teks.slice(0, 90).trim(),
    };
  }
  return NextResponse.json({ email, id, hasil });
}
