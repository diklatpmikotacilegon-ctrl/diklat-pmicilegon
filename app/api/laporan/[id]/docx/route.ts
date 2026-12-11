import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isStaffRole } from "@/lib/auth";
import type { Profile } from "@/lib/supabase/types";
import {
  loadReportBundle,
  REPORT_TYPE_LABEL,
  type ReportType,
} from "@/lib/report/data";
import { buildReportDocx } from "@/lib/report/docx";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Unduh laporan sebagai dokumen Word.
 *
 * Hanya staf (admin/pelatih) yang boleh mengunduh — laporan berisi nilai dan
 * data pribadi peserta. Peserta tidak punya akses ke modul laporan.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Belum masuk." }, { status: 401 });
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile || !isStaffRole((profile as Pick<Profile, "role">).role)) {
    return NextResponse.json({ error: "Tidak berwenang." }, { status: 403 });
  }

  const bundle = await loadReportBundle(supabase, id);
  if (!bundle) {
    return NextResponse.json(
      { error: "Laporan tidak ditemukan." },
      { status: 404 },
    );
  }

  const buffer = await buildReportDocx(bundle);

  const typeLabel =
    REPORT_TYPE_LABEL[bundle.report.type as ReportType] ?? "Laporan";
  const namaFile = `${typeLabel} - ${bundle.kegiatan.code}.docx`
    .replace(/[\\/:*?"<>|]+/g, "-")
    .replace(/\s+/g, " ");

  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "Content-Disposition": `attachment; filename="${namaFile}"`,
      "Cache-Control": "no-store",
    },
  });
}
