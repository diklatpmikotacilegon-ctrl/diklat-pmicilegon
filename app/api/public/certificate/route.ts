import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { fetchCertificate } from "@/lib/certificate";

export const dynamic = "force-dynamic";

/** API publik verifikasi sertifikat berdasarkan PIN (tanpa service-role key). */
export async function GET(request: Request) {
  const pin = new URL(request.url).searchParams.get("pin")?.trim();
  if (!pin) {
    return NextResponse.json({ error: "Parameter pin wajib diisi." }, { status: 400 });
  }

  const supabase = await createClient();
  const cert = await fetchCertificate(supabase, pin);

  if (!cert) {
    return NextResponse.json({ error: "Sertifikat tidak ditemukan." }, { status: 404 });
  }

  return NextResponse.json({ data: cert, verified_at: new Date().toISOString() });
}
