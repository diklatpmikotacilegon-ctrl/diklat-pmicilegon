import { requireStaff } from "@/lib/auth";

export const dynamic = "force-dynamic";

function csvEscape(v: unknown) {
  const s = String(v ?? "");
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** Tabulasi nilai akhir dalam format CSV (dapat dibuka di Excel/Sheets). */
export async function GET(request: Request) {
  const { supabase } = await requireStaff();
  const id = new URL(request.url).searchParams.get("kegiatan");

  // Tanpa parameter kegiatan, kueri akan memakai string kosong dan menghasilkan
  // CSV kosong tanpa pesan apa pun. Tolak dengan jelas.
  if (!id) {
    return new Response("Parameter kegiatan wajib diisi.", {
      status: 400,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }

  const { data, error } = await supabase.from("v_final_scores").select("*").eq("kegiatan_id", id);

  if (error) {
    return new Response(`Gagal memuat nilai: ${error.message}`, {
      status: 500,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }

  const rows = (data ?? []).sort((a, b) => (b.final_score ?? 0) - (a.final_score ?? 0));
  const header = [
    "No", "Nama", "Asal", "Pengetahuan", "Sikap", "Keterampilan",
    "Nilai Akhir", "SMK", "Grade", "Status",
  ];

  const lines = [
    header.join(","),
    ...rows.map((r, i) =>
      [
        i + 1, r.full_name, r.origin ?? "", r.knowledge_score, r.attitude_score, r.skill_score,
        r.final_score, r.threshold, r.grade, r.is_passed ? "LULUS" : "REMIDI",
      ]
        .map(csvEscape)
        .join(",")
    ),
  ];

  return new Response("\uFEFF" + lines.join("\r\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="tabulasi-nilai-${id.slice(0, 8)}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
