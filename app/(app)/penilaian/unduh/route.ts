import { NextResponse } from "next/server";
import { isStaffRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { muatPenilai, muatPenilaian } from "@/lib/laporan/penilaian";
import {
  lembarCatatan,
  lembarEvaluasiAkhir,
  lembarEvaluasiHarian,
  lembarKap,
  lembarKapRekap,
  lembarSikapDetail,
  lembarSikapRekap,
  lembarTranskrip,
} from "@/lib/laporan/lembar-penilaian";
import { buatXlsx, responsXlsx } from "@/lib/laporan/xlsx";

export const dynamic = "force-dynamic";

/**
 * Unduh laporan penilaian dalam format Excel (.xlsx).
 *
 *   /penilaian/unduh?kegiatan=<id>                       → semua lembar, semua penilai
 *   /penilaian/unduh?kegiatan=<id>&jenis=transkrip       → Nilai Akhir + Catatan
 *   /penilaian/unduh?kegiatan=<id>&jenis=kap|sikap|…     → satu kelompok lembar
 *   /penilaian/unduh?kegiatan=<id>&penilai=<profile-id>  → hanya data penilai itu
 *
 * `penilai` menyaring data di server basis data (assessor_id pada
 * kap_records, attitude_scores, simulation_scores). Seluruh data mentah tetap
 * dimuat agar judul, daftar peserta, dan SMK tidak berubah; hanya nilai yang
 * berasal dari orang lain yang tidak ikut dihitung.
 *
 * Catatan penting: route handler TIDAK boleh memakai `requireStaff()` MAUPUN
 * `getSession()`. Keduanya memanggil `redirect()`, dan `redirect()` di dalam
 * route handler berubah menjadi galat 500 alih-alih pengalihan — kelas masalah
 * yang dulu membuat `/penilaian` menampilkan "Terjadi gangguan". Di sini sesi
 * dibaca langsung lewat klien Supabase lalu dijawab 401/403 JSON.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const kegiatanId = searchParams.get("kegiatan");
  const jenis = searchParams.get("jenis") ?? "semua";
  const penilaiId = searchParams.get("penilai");

  if (!kegiatanId) {
    return NextResponse.json({ ok: false, pesan: "Parameter kegiatan wajib diisi." }, { status: 400 });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ ok: false, pesan: "Sesi tidak ditemukan. Silakan masuk kembali." }, { status: 401 });
  }

  const { data: profil } = await supabase.from("profiles").select("id, role").eq("id", user.id).maybeSingle();
  const peran = (profil as { role?: string } | null)?.role ?? "peserta";
  if (!isStaffRole(peran as Parameters<typeof isStaffRole>[0])) {
    return NextResponse.json({ ok: false, pesan: "Hanya staf yang dapat mengunduh laporan." }, { status: 403 });
  }

  // Penilai yang diminta harus benar-benar punya catatan pada kegiatan ini;
  // selain itu lebih baik menolak daripada diam-diam mengirim laporan kosong.
  let penilai: Awaited<ReturnType<typeof muatPenilai>>["penilai"][number] | null = null;
  if (penilaiId) {
    const { penilai: daftar } = await muatPenilai(supabase, kegiatanId);
    penilai = daftar.find((p) => p.id === penilaiId) ?? null;
    if (!penilai) {
      return NextResponse.json(
        { ok: false, pesan: "Penilai tersebut tidak memiliki catatan penilaian pada kegiatan ini." },
        { status: 404 }
      );
    }
  }

  const k = await muatPenilaian(supabase, kegiatanId, penilai, user.id);
  if (!k) {
    return NextResponse.json({ ok: false, pesan: "Kegiatan tidak ditemukan." }, { status: 404 });
  }

  const semua = {
    transkrip: lembarTranskrip,
    kap: lembarKap,
    sikap: lembarSikapDetail,
    harian: lembarEvaluasiHarian,
    akhir: lembarEvaluasiAkhir,
  } as const;

  type Kunci = keyof typeof semua;

  const pilihan: Record<string, Kunci[]> = {
    transkrip: ["transkrip"],
    kap: ["kap"],
    sikap: ["sikap"],
    "evaluasi-harian": ["harian"],
    "evaluasi-akhir": ["akhir"],
    semua: ["transkrip", "kap", "sikap", "harian", "akhir"],
  };

  const daftar = pilihan[jenis];
  if (!daftar) {
    return NextResponse.json(
      {
        ok: false,
        pesan: "Jenis laporan tidak dikenal. Gunakan transkrip, kap, sikap, evaluasi-harian, evaluasi-akhir, atau semua.",
      },
      { status: 400 }
    );
  }

  let lembar;
  try {
    lembar = daftar.flatMap((kunci) => {
      const hasil = semua[kunci](k);
      // KAP dan Sikap punya lembar rekap pendamping.
      if (kunci === "kap") return [hasil, lembarKapRekap(k)];
      if (kunci === "sikap") return [hasil, lembarSikapRekap(k)];
      return [hasil];
    });

    const tambahan: string[] = [];
    if (penilai) {
      tambahan.push(
        `Laporan ini hanya menghitung penilaian yang dicatat oleh ${penilai.nama}: ` +
          `KAP ${penilai.kap} baris, Sikap ${penilai.sikap} baris, Simulasi ${penilai.simulasi} baris.`
      );
      tambahan.push(
        "Nilai Akhir dan status kelulusan tetap diambil dari v_final_scores tingkat kegiatan, karena " +
          "penghitungan resmi dilakukan sekali untuk seluruh penilai. Rincian KAP/Sikap di atas menggambarkan " +
          "penilaian orang tersebut."
      );
      if (!penilai.kap && !penilai.sikap) {
        tambahan.push("Penilai ini tidak mencatat KAP maupun Sikap; lembar nilai hanya berisi data simulasi.");
      }
    }
    lembar.push(lembarCatatan(k, tambahan));
  } catch (e) {
    const galat = e instanceof Error ? e : new Error(String(e));
    console.error("[SIMDIKLAT] Gagal menyusun laporan penilaian:", galat);
    return NextResponse.json({ ok: false, pesan: `Gagal menyusun laporan: ${galat.message}` }, { status: 500 });
  }

  const berkas = buatXlsx(lembar);
  const aman = (s: string) =>
    s
      .normalize("NFKD")
      .replace(/[^\w\s-]+/g, "")
      .trim()
      .replace(/\s+/g, "-")
      .slice(0, 60) || "laporan";
  const bagian = [
    jenis === "semua" ? "laporan-penilaian" : `laporan-${jenis}`,
    penilai ? `penilai-${penilai.nama}` : null,
    k.kegiatan.name,
    k.kegiatan.batch,
  ]
    .filter(Boolean)
    .map((v) => aman(String(v)))
    .join("-");

  return responsXlsx(`${bagian}.xlsx`, berkas);
}
