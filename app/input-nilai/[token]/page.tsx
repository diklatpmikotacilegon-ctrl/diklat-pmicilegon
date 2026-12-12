import Link from "next/link";
import { AlertTriangle, ShieldCheck } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { createClient } from "@/lib/supabase/server";
import type { ModeNilai } from "@/components/penilaian/form-nilai";
import { LembarToken } from "@/components/penilaian/lembar-token";
import { barisKePayload } from "@/lib/penilaian/lembar";
import { tanggalKolom, type JenisWorksheet } from "@/lib/worksheet";

import { InputToken } from "./input-token";

export const dynamic = "force-dynamic";
export const metadata = { title: "Input Nilai" };

type Peserta = { id: string; full_name: string; reg_no: string | null };

type Konteks = {
  id: string;
  kegiatan_id: string;
  registration_id: string | null;
  assignee_name: string;
  scope: string;
  starts_at: string | null;
  expires_at: string | null;
  kegiatan: { id: string; name: string; batch: string | null; start_date: string | null } | null;
  peserta: Peserta[];
};

/** Jam berlaku dihitung dalam WIB walau server berjalan di UTC. */
function waktuLengkap(iso: string) {
  return new Date(iso).toLocaleString("id-ID", {
    timeZone: "Asia/Jakarta",
    weekday: "short",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}


const SCOPE_KE_MODE: Record<string, ModeNilai[]> = {
  kap: ["kap"],
  pretest: ["pretest"],
  posttest: ["posttest"],
  harian: ["harian"],
  simulasi: ["simulasi"],
  sikap: ["sikap"],
  // Cakupan "akhir" pada template = evaluasi harian (umum + fasilitator)
  // sekaligus evaluasi akhir, sama seperti tiga form yang digantikannya.
  akhir: ["harian_umum", "harian_pelatih", "akhir"],
  semua: [
    "kap",
    "pretest",
    "posttest",
    "harian",
    "simulasi",
    "sikap",
    "harian_umum",
    "harian_pelatih",
    "akhir",
  ],
};

export default async function InputNilaiPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const supabase = await createClient();

  // RPC ini (SECURITY DEFINER) mengembalikan konteks yang sudah divalidasi
  // server: kegiatan, peserta yang boleh dinilai, dan cakupan penilaian.
  // Halaman tidak membaca tabel langsung karena RLS menolak anon.
  const { data } = await supabase.rpc("assessment_task_context" as never, { p_token: token } as never);
  const k = (data as Konteks | null) ?? null;

  if (!k) {
    return (
      <main className="mx-auto max-w-xl px-4 py-16">
        <div className="card card-pad text-center">
          <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-amber-100 text-amber-700">
            <AlertTriangle className="h-7 w-7" />
          </div>
          <h1 className="mt-4 text-lg font-semibold text-ink-950">Tautan tidak berlaku</h1>
          <p className="mt-2 text-sm text-ink-600">
            Tugas ini tidak ditemukan, sudah dicabut panitia, atau tautannya kedaluwarsa. Minta tautan baru kepada
            panitia PMI Kota Cilegon.
          </p>
          <Link href="/" className="btn-secondary mt-5 text-sm">
            Buka SIMDIKLAT
          </Link>
        </div>
      </main>
    );
  }

  const peserta = k.peserta ?? [];
  const modes = SCOPE_KE_MODE[k.scope] ?? ["kap"];


  // Buka lembar yang sudah berisi nilai sebelumnya (seperti membuka Excel),
  // supaya penginput melihat sel yang kosong dan tinggal melengkapi.
  const nilaiAwal: Partial<Record<ModeNilai, { ok?: boolean; rows?: unknown[] }>> = {};
  await Promise.all(
    modes.map(async (m) => {
      const jenisWs: JenisWorksheet = m;
      const { data } = await supabase.rpc("task_read_scores" as never, {
        p_token: token,
        p_kind: jenisWs,
      } as never);
      const res = data as { ok?: boolean; rows?: unknown[] } | null;
      nilaiAwal[m] = res ?? { ok: false, rows: [] };
    })
  );

  // Kolom tanggal pada grid KAP/sikap = hari pertama kegiatan + tanggal yang
  // sudah berisi nilai + hari ini, supaya nilai lama selalu terlihat.
  const tanggalTerpakai = Object.values(nilaiAwal)
    .flatMap((v) => (v?.rows ?? []) as Record<string, unknown>[])
    .map((r) => String(r.date ?? "").slice(0, 10))
    .filter((t) => /^\d{4}-\d{2}-\d{2}$/.test(t));
  const kolomTanggal = tanggalKolom(k.kegiatan?.start_date ?? null, tanggalTerpakai, 14);

  return (
    <main className="mx-auto max-w-3xl space-y-5 px-4 py-10">
      <header className="flex items-start gap-3">
        <Logo size={44} className="rounded-full" />
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-widest text-pmi-700">
            SIMDIKLAT · PMI Kota Cilegon
          </p>
          <h1 className="mt-0.5 text-xl font-bold text-ink-950">Input Nilai Diklat</h1>
          <p className="mt-1 text-sm text-ink-600">
            Anda mengisi atas nama <strong className="text-ink-900">{k.assignee_name}</strong> untuk kegiatan{" "}
            <strong className="text-ink-900">{k.kegiatan?.name}</strong>
            {k.kegiatan?.batch ? ` — ${k.kegiatan.batch}` : ""}.
          </p>
        </div>
      </header>

      <div className="rounded-lg border border-sky-200 bg-sky-50 px-4 py-3 text-xs text-sky-900">
        <ShieldCheck className="mr-1 inline h-3.5 w-3.5" />
        Tautan ini hanya bisa mengisi nilai untuk kegiatan dan peserta yang ditugaskan panitia. Tidak perlu akun; jangan
        bagikan tautan ini kepada orang lain.
      </div>

      <div className="flex flex-wrap gap-x-6 gap-y-1 rounded-lg border border-ink-150 bg-white px-4 py-3 text-xs text-ink-600">
        <span>
          <span className="font-semibold text-ink-800">Berlaku mulai:</span>{" "}
          {k.starts_at ? waktuLengkap(k.starts_at) : "sekarang"}
        </span>
        <span>
          <span className="font-semibold text-ink-800">Berakhir:</span>{" "}
          {k.expires_at ? waktuLengkap(k.expires_at) : "tanpa batas waktu"}
        </span>
        <span className="text-ink-400">Semua waktu WIB (Asia/Jakarta)</span>
      </div>

      {peserta.length === 0 ? (
        <p className="card card-pad text-sm text-ink-600">Belum ada peserta pada kegiatan ini.</p>
      ) : (
        <LembarToken
          token={token}
          kegiatanId={k.kegiatan_id}
          modes={modes}
          peserta={peserta.map((p) => ({
            id: p.id,
            full_name: p.full_name,
            reg_no: p.reg_no,
            origin: null,
          }))}
          kolomTanggal={kolomTanggal}
          awal={nilaiAwal}
          simpan={async (payload, meta) => {
            "use server";
            return simpanToken(token, payload, meta);
          }}
        />
      )}

      <InputToken />
    </main>
  );
}

/**
 * Simpan worksheet dari halaman token.
 *
 * Setiap baris grid dipecah menjadi panggilan `task_write_scores` (RPC yang
 * memvalidasi token, jendela waktu, dan cakupan), jadi aturan keamanan tetap
 * satu pintu seperti sebelumnya. Berbeda dengan form lama yang mengirim satu
 * isian, di sini satu klik menyimpan seluruh tabel.
 */
async function simpanToken(
  token: string,
  payload: { jenis: JenisWorksheet; entri: Record<string, unknown>[] },
  meta: { tanggal: string; materi: string; hari: number; daftarTanggal: string[] }
) {
  const supabase = await createClient();
  let tersimpan = 0;
  let gagal: string | null = null;

  for (const baris of payload.entri) {
    const reg = String(baris.registration_id ?? "");
    if (!reg) continue;

    // Satu baris grid bisa memuat beberapa tanggal (KAP/sikap), jadi tiap
    // tanggal dikirim sebagai satu panggilan terpisah.
    const tanggal =
      payload.jenis === "kap" || payload.jenis === "sikap"
        ? meta.daftarTanggal.filter((t) =>
            Object.keys(baris).some((k) => k.endsWith(`_${t}`) && String(baris[k] ?? "").trim())
          )
        : [meta.tanggal];

    for (const t of tanggal) {
      const satuTanggal = { ...meta, tanggal: t, daftarTanggal: [t] };
      const hasil = barisKePayload(payload.jenis, baris, satuTanggal);
      if (!hasil) continue;

      const { data, error } = await supabase.rpc("task_write_scores" as never, {
        p_token: token,
        p_registration_id: reg,
        p_kind: hasil.kind,
        p_payload: hasil.payload,
      } as never);

      const res = data as { ok?: boolean; message?: string; rows?: number } | null;
      if (error) gagal ??= error.message;
      else if (!res?.ok) gagal ??= res?.message ?? "Gagal menyimpan.";
      else tersimpan += 1;
    }
  }

  if (!tersimpan) return { ok: false, message: gagal ?? "Belum ada sel yang diisi." };
  return {
    ok: true,
    message: `${tersimpan} baris tersimpan${gagal ? ` — sebagian gagal: ${gagal}` : ""}.`,
    rows: tersimpan,
  };
}


