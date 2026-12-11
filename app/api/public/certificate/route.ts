import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/** API publik verifikasi sertifikat berdasarkan PIN. */
export async function GET(request: Request) {
  const pin = new URL(request.url).searchParams.get("pin")?.trim();
  if (!pin) {
    return NextResponse.json({ error: "Parameter pin wajib diisi." }, { status: 400 });
  }

  const supabase = await createAdminClient();
  const { data, error } = await supabase
    .from("certificates")
    .select(
      "pin_number, cert_number, status, issued_date, signed_by, kegiatan(name, batch), registrations(full_name, origin)"
    )
    .eq("pin_number", pin)
    .maybeSingle();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (!data) return NextResponse.json({ error: "Sertifikat tidak ditemukan." }, { status: 404 });

  return NextResponse.json({ data, verified_at: new Date().toISOString() });
}
