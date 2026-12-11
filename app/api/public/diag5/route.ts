import { NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";

export const dynamic = "force-dynamic";

/** SEMENTARA: minta halaman (app) dengan sesi nyata + ID nyata, hasilkan ringkas. */
export async function GET(request: Request) {
  const jar: { name: string; value: string }[] = [];
  const sb = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { cookies: { getAll: () => jar, setAll: (l) => l.forEach((c) => jar.push(c)) } }
  );
  const email = new URL(request.url).searchParams.get("email") ?? "admin@diklatpmi.test";
  const { error } = await sb.auth.signInWithPassword({ email, password: "Simdiklat2026!" });
  if (error) return NextResponse.json({ login: "gagal", pesan: error.message, status: error.status });

  const cookie = jar.map((c) => `${c.name}=${c.value}`).join("; ");
  const origin = new URL(request.url).origin;
  const kunci = "55555555-5555-5555-5555-000000000001";

  const out: Record<string, unknown> = {};
  for (const p of [`/kegiatan/${kunci}`, "/kegiatan", "/dashboard", "/sertifikat-saya"]) {
    const r = await fetch(origin + p, { headers: { cookie }, redirect: "manual", cache: "no-store" });
    const body = await r.text();
    const terlihat = body
      .replace(/<script[\s\S]*?<\/script>/g, "")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ");
    out[p] = {
      status: r.status,
      loc: r.headers.get("location"),
      ada404: /Halaman tidak ditemukan/.test(terlihat),
      adaTitle404: /GALAT 404/.test(terlihat),
      adaGangguan: /Terjadi gangguan|gagal dimuat/.test(terlihat),
      cuplikan: terlihat.slice(0, 160).trim(),
    };
  }
  return NextResponse.json(out);
}
