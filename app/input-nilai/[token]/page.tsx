import Link from "next/link";
import { AlertTriangle, ShieldCheck } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { createClient } from "@/lib/supabase/server";
import { FormNilai, type ModeNilai } from "@/components/penilaian/form-nilai";
import { FormEvaluasi } from "@/components/penilaian/form-evaluasi";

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

const JUDUL_MODE: Record<string, string> = {
  kap: "Nilai KAP harian (pengetahuan, sikap, keterampilan)",
  pretest: "Pre Test",
  posttest: "Post Test",
  harian: "Tes materi harian",
  simulasi: "Nilai simulasi praktik",
  sikap: "Skor sikap harian",
  akhir: "Evaluasi akhir pelatihan",
};

const SCOPE_KE_MODE: Record<string, ModeNilai[]> = {
  kap: ["kap"],
  pretest: ["pretest"],
  posttest: ["posttest"],
  harian: ["harian"],
  simulasi: ["simulasi"],
  sikap: ["sikap"],
  akhir: ["akhir"],
  semua: ["kap", "pretest", "posttest", "harian", "simulasi", "sikap", "akhir"],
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
  const hariIni = new Date().toISOString().slice(0, 10);
  const modes = SCOPE_KE_MODE[k.scope] ?? ["kap"];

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
        modes.map((mode) => (
          <section key={mode} className="card card-pad">
            <h2 className="mb-3 text-sm font-semibold text-ink-950">{JUDUL_MODE[mode] ?? mode}</h2>
            {mode === "akhir" ? (
              <div className="space-y-6">
                <FormEvaluasi
                  kegiatanId={k.kegiatan_id}
                  formType="harian_umum"
                  hariKe={1}
                  tanggal={hariIni}
                  simpan={async (payload) => {
                    "use server";
                    return simpanLewatToken(token, peserta[0].id, "akhir", payload);
                  }}
                />
                <div className="border-t border-ink-100 pt-6">
                  <FormEvaluasi
                    kegiatanId={k.kegiatan_id}
                    formType="harian_pelatih"
                    hariKe={1}
                    tanggal={hariIni}
                    kolomPelatih
                    simpan={async (payload) => {
                      "use server";
                      return simpanLewatToken(token, peserta[0].id, "akhir", payload);
                    }}
                  />
                </div>
                <div className="border-t border-ink-100 pt-6">
                  <FormEvaluasi
                    kegiatanId={k.kegiatan_id}
                    formType="akhir"
                    tanggal={hariIni}
                    simpan={async (payload) => {
                      "use server";
                      return simpanLewatToken(token, peserta[0].id, "akhir", payload);
                    }}
                  />
                </div>
              </div>
            ) : (
              peserta.map((p) => (
                <div key={p.id} className="mb-6 border-b border-ink-100 pb-6 last:mb-0 last:border-0 last:pb-0">
                  <FormNilai
                    mode={mode}
                    kegiatanId={k.kegiatan_id}
                    registrationId={p.id}
                    namaPeserta={`${p.full_name}${p.reg_no ? ` · ${p.reg_no}` : ""}`}
                    simpan={async (payload) => {
                      "use server";
                      return simpanLewatToken(token, p.id, mode, payload);
                    }}
                  />
                </div>
              ))
            )}
          </section>
        ))
      )}

      <InputToken />
    </main>
  );
}

async function simpanLewatToken(
  token: string,
  registrationId: string,
  mode: ModeNilai,
  payload: Record<string, unknown>
) {
  "use server";
  const supabase = await createClient();

  // Bentuk payload disesuaikan dengan yang diharapkan task_write_scores.
  let body: Record<string, unknown> = { date: payload.date };
  if (mode === "akhir") {
    body = {
      date: payload.date,
      // Form baku harian mengirim day_no; evaluasi akhir tidak.
      form_type: payload.form_type ?? "akhir",
      day_no: payload.day_no ?? null,
      comment: payload.comment ?? null,
      answers: payload.answers,
    };
  } else if (mode === "kap") {
    body = {
      date: payload.date,
      // Level + catatan digabung seperti pada aksi staf agar template KAP
      // tetap bisa dipisah per hari.
      notes: [payload.level, payload.notes].filter(Boolean).join(" — ") || null,
      items: [
        { aspect: "pengetahuan", score: Number(payload.pengetahuan) || null },
        { aspect: "sikap", score: Number(payload.sikap) || null },
        { aspect: "keterampilan", score: Number(payload.keterampilan) || null },
      ].filter((i) => i.score !== null),
    };
  } else if (mode === "sikap") {
    body = {
      date: payload.date,
      disiplin: payload.disiplin,
      kesopanan: payload.kesopanan,
      motivasi: payload.motivasi,
      kerjasama: payload.kerjasama,
      kreativitas: payload.kreativitas,
    };
  } else if (mode === "simulasi") {
    body = { sim_no: payload.sim_no, score: payload.score, notes: payload.notes ?? null };
  } else {
    body = {
      date: payload.date,
      material_code: payload.material_code ?? null,
      correct: payload.correct,
      total_questions: payload.total_questions,
      score:
        payload.total_questions && Number(payload.total_questions) > 0
          ? Math.round((Number(payload.correct) / Number(payload.total_questions)) * 10000) / 100
          : 0,
    };
  }

  const { data, error } = await supabase.rpc("task_write_scores" as never, {
    p_token: token,
    p_registration_id: registrationId,
    p_kind: mode,
    p_payload: body,
  } as never);

  if (error) return { ok: false, message: error.message };
  const res = data as { ok?: boolean; message?: string; rows?: number } | null;
  return {
    ok: Boolean(res?.ok),
    message: res?.ok ? `Tersimpan (${res?.rows ?? 1} baris).` : (res?.message ?? "Gagal menyimpan."),
  };
}
