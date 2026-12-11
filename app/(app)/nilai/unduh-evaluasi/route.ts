import { requireStaff } from "@/lib/auth";
import {
  ITEM_FORM,
  JUMLAH_BUTIR,
  LABEL_FORM,
  PREFIX_FORM,
  kodeButir,
  type FormEvaluasiBaku,
} from "@/lib/penilaian";

export const dynamic = "force-dynamic";

function csvEscape(v: unknown) {
  const s = String(v ?? "");
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/**
 * Tabulasi evaluasi dalam susunan template Drive
 * ("Tabulasi Perhitungan Evaluasi Harian/Akhir"):
 *
 *   Butir Pernyataan | Jumlah Responden (Skala 4/3/2/1) |
 *   Total Persentase (Sangat Baik/Baik/Cukup/Buruk) | Kesimpulan (Baik/Kurang)
 *
 * Angka persentase dihitung dari jumlah jawaban per skala dibagi total
 * jawaban butir tersebut — sama seperti rumus di template.
 */
export async function GET(request: Request) {
  const { supabase } = await requireStaff();
  const url = new URL(request.url);
  const kegiatan = url.searchParams.get("kegiatan");
  const form = (url.searchParams.get("form") ?? "harian_umum") as FormEvaluasiBaku;
  const hari = url.searchParams.get("hari");

  if (!kegiatan) {
    return new Response("Parameter kegiatan wajib diisi.", {
      status: 400,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }
  if (!(form in PREFIX_FORM)) {
    return new Response("Jenis form tidak dikenal.", {
      status: 400,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }

  let query = supabase.from("evaluations").select("answers, day_no, date").eq("kegiatan_id", kegiatan).eq("form_type", form);
  if (hari) query = query.eq("day_no", Number(hari));

  const { data, error } = await query;

  if (error) {
    return new Response(`Gagal memuat evaluasi: ${error.message}`, {
      status: 500,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }

  const rows = (data ?? []) as { answers: { code: string; score: number }[]; day_no: number | null; date: string | null }[];
  const jumlahButir = JUMLAH_BUTIR[form];
  const skalaBaku = form === "perilaku" ? [4, 3, 2, 1, 0] : [4, 3, 2, 1];

  const butir = ITEM_FORM[form];
  const header = [
    "Form",
    hari ? `Hari ke-${hari}` : "Semua hari",
    "No",
    "Kode",
    form === "harian_pelatih" ? "Indikator" : "Butir Pernyataan",
    ...skalaBaku.map((s) => `Skala ${s}`),
    ...skalaBaku.map((s) => `Persen Skala ${s}`),
    "Baik (%)",
    "Kurang Baik (%)",
    "Kesimpulan",
  ];

  const lines: string[] = [header.map(csvEscape).join(",")];

  for (let i = 0; i < jumlahButir; i += 1) {
    const kode = kodeButir(form, i);

    // Hitung distribusi jawaban untuk butir ini di seluruh evaluasi terpilih.
    const skorButir = rows
      .flatMap((r) => r.answers ?? [])
      .filter((a) => a.code === kode)
      .map((a) => a.score);

    const total = skorButir.length;
    const distribusi = skalaBaku.map((s) => skorButir.filter((v) => v === s).length);
    const persen = distribusi.map((n) => (total ? Number(((n / total) * 100).toFixed(2)) : 0));

    // "Baik" = skala 4 + 3, "Kurang Baik" = skala ≤ 2 (sesuai template).
    const baik = skalaBaku.reduce((acc, s, idx) => (s >= 3 ? acc + distribusi[idx] : acc), 0);
    const kurang = total - baik;
    const pctBaik = total ? Number(((baik / total) * 100).toFixed(2)) : 0;
    const pctKurang = total ? Number(((kurang / total) * 100).toFixed(2)) : 0;

    lines.push(
      [
        LABEL_FORM[form],
        rows.length,
        i + 1,
        kode,
        butir[i],
        ...distribusi,
        ...persen,
        pctBaik,
        pctKurang,
        pctBaik >= pctKurang ? "Baik" : "Kurang Baik",
      ]
        .map(csvEscape)
        .join(",")
    );
  }

  const nama = `${form}${hari ? `-hari${hari}` : ""}`;
  return new Response("\uFEFF" + lines.join("\r\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="tabulasi-${nama}-${kegiatan.slice(0, 8)}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
