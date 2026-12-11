import "server-only";

/**
 * Cermin data sistem → Drive.
 *
 * Dipakai setelah nilai dihitung / peserta berubah, agar panitia yang membuka
 * folder Drive melihat angka terbaru tanpa menekan ekspor. Semua fungsi di
 * sini "best effort": kegagalan Drive tidak boleh menggagalkan aksi utama.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { daftarAnak, driveSiap, tulisCsvKeDrive } from "@/lib/drive/google";

function sel(v: unknown) {
  return `"${String(v ?? "").replace(/"/g, '""')}"`;
}

async function subfolderAdm(supabase: SupabaseClient, kegiatanId: string) {
  const { data: keg } = await supabase
    .from("kegiatan")
    .select("drive_folder_id")
    .eq("id", kegiatanId)
    .maybeSingle();
  const induk = (keg as unknown as { drive_folder_id?: string | null } | null)?.drive_folder_id;
  if (!induk) return null;

  const anak = await daftarAnak(induk);
  const adm = anak.find((f) => f.mimeType === "application/vnd.google-apps.folder" && /adm/i.test(f.name));
  return { induk, folder: adm?.id ?? induk };
}

/** Tulis CSV ke Drive lalu catat id-nya (untuk pembaruan berikutnya). */
async function tulisDanCatat(
  supabase: SupabaseClient,
  kegiatanId: string,
  kunci: string,
  nama: string,
  subfolder: "adm" | "transkip" | "laporan",
  csv: string
) {
  const target = await subfolderAdm(supabase, kegiatanId);
  if (!target) return false;

  const { data: ada } = await supabase
    .from("kegiatan_drive_files")
    .select("file_id")
    .eq("kegiatan_id", kegiatanId)
    .eq("kunci", kunci)
    .maybeSingle();

  const hasil = await tulisCsvKeDrive({
    fileId: (ada as unknown as { file_id?: string } | null)?.file_id ?? null,
    nama,
    indukId: target.folder,
    csv: "\uFEFF" + csv,
  });

  await supabase.from("kegiatan_drive_files").upsert(
    {
      kegiatan_id: kegiatanId,
      kunci,
      nama,
      subfolder,
      file_id: hasil.id,
      web_view_link: hasil.webViewLink ?? null,
    } as never,
    { onConflict: "kegiatan_id,kunci" }
  );
  return true;
}

/** Cermin daftar peserta ke `ADM/peserta-sistem.csv`. */
export async function cerminkanPeserta(supabase: SupabaseClient, kegiatanId: string) {
  if (!driveSiap()) return false;
  const { data: regs } = await supabase
    .from("registrations")
    .select("reg_no, full_name, nik, gender, phone, email, institution, status")
    .eq("kegiatan_id", kegiatanId)
    .order("reg_no");

  const baris = (regs ?? []) as unknown as Record<string, unknown>[];
  const csv = [
    ["NO REG", "NAMA", "NIK", "L/P", "HP", "EMAIL", "INSTANSI", "STATUS"].join(","),
    ...baris.map((r) =>
      [r.reg_no, r.full_name, r.nik, r.gender, r.phone, r.email, r.institution, r.status].map(sel).join(",")
    ),
  ].join("\r\n");

  return tulisDanCatat(supabase, kegiatanId, "peserta_sistem", "peserta-sistem.csv", "adm", csv);
}

/** Cermin nilai akhir ke `TRANSKIP NILAI/nilai-akhir-sistem.csv`. */
export async function cerminkanNilai(supabase: SupabaseClient, kegiatanId: string) {
  if (!driveSiap()) return false;
  const { data: skor } = await supabase
    .from("v_final_scores")
    .select("*")
    .eq("kegiatan_id", kegiatanId);

  const baris = (skor ?? []) as unknown as Record<string, unknown>[];
  if (!baris.length) return false;

  // Kolom mengikuti urutan tampilan transkip; nilai kosong dibiarkan kosong.
  const kunci = [
    "registration_id",
    "full_name",
    "knowledge_score",
    "attitude_score",
    "skill_score",
    "threshold",
    "final_score",
    "grade",
    "is_passed",
  ];
  const judul = ["ID REG", "NAMA", "KAP", "SIKAP", "KETERAMPILAN", "AMBANG", "NILAI AKHIR", "MUTU", "LULUS"];
  const csv = [
    judul.join(","),
    ...baris.map((r) =>
      kunci
        .map((k) => {
          const v = r[k];
          if (typeof v === "boolean") return sel(v ? "LULUS" : "TIDAK");
          return sel(v);
        })
        .join(",")
    ),
  ].join("\r\n");

  return tulisDanCatat(supabase, kegiatanId, "nilai_sistem", "nilai-akhir-sistem.csv", "transkip", csv);
}
