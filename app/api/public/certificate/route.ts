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
  const lookup = await fetchCertificate(supabase, pin);

  if (lookup.status === "not_found") {
    return NextResponse.json({ error: "Sertifikat tidak ditemukan." }, { status: 404 });
  }

  if (lookup.status === "error") {
    // Bedakan gangguan layanan dari PIN yang salah agar pemanggil API tidak
    // menyimpulkan sertifikat tidak sah.
    console.error("[SIMDIKLAT] Verifikasi sertifikat gagal:", lookup.message);
    return NextResponse.json(
      { error: "Layanan verifikasi sedang tidak tersedia. Coba lagi nanti." },
      { status: 503 }
    );
  }

  return NextResponse.json({ data: lookup.certificate, verified_at: new Date().toISOString() });
}
