import Link from "next/link";
import { ClipboardList, KeyRound, LineChart, Sparkles } from "lucide-react";
import { requireStaff } from "@/lib/auth";
import { JENIS_DESKRIPSI, JENIS_LABEL } from "@/lib/penilaian";
import { isAdminRole } from "@/lib/auth";
import { EmptyState, PageHeader, SectionCard } from "@/components/ui/page";
import { FormNilai } from "@/components/penilaian/form-nilai";
import { FormEvaluasi } from "@/components/penilaian/form-evaluasi";
import { PanelTugas } from "./panel-tugas";
import { Riwayat, type BarisRiwayat } from "./riwayat";
import { daftarTugas } from "@/app/actions/penilaian";

export const metadata = { title: "Input Penilaian" };

const MODES = ["kap", "pretest", "posttest", "harian", "simulasi", "sikap", "akhir"] as const;

/** Susun riwayat nilai terbaru dari lima tabel penilaian. */
async function muatRiwayat(kegiatanId: string): Promise<BarisRiwayat[]> {
  const { supabase } = await requireStaff();

  const [regs, kap, tes, sim, sikap, evalRows] = await Promise.all([
    supabase.from("registrations").select("id, full_name").eq("kegiatan_id", kegiatanId),
    supabase.from("kap_records").select("id, registration_id, date, aspect, score").eq("kegiatan_id", kegiatanId).order("date", { ascending: false }).limit(60),
    supabase.from("test_results").select("id, registration_id, kind, material_code, date, score").eq("kegiatan_id", kegiatanId).order("date", { ascending: false }).limit(60),
    supabase.from("simulation_scores").select("id, registration_id, sim_no, score").eq("kegiatan_id", kegiatanId).limit(60),
    supabase.from("attitude_scores").select("id, registration_id, date, total").eq("kegiatan_id", kegiatanId).order("date", { ascending: false }).limit(60),
    supabase.from("evaluations").select("id, evaluator_registration_id, form_type, date, avg_score").eq("kegiatan_id", kegiatanId).order("date", { ascending: false }).limit(60),
  ]);

  const nama = new Map((regs.data ?? []).map((r) => [r.id, r.full_name]));
  const siapa = (id: string | null) => (id ? (nama.get(id) ?? "—") : "Tanpa nama");

  const out: BarisRiwayat[] = [
    ...(kap.data ?? []).map((r) => ({
      id: r.id,
      jenis: "kap" as const,
      peserta: siapa(r.registration_id),
      tanggal: r.date,
      ringkas: `${r.aspect}: ${r.score}`,
    })),
    ...(tes.data ?? []).map((r) => ({
      id: r.id,
      jenis: (r.kind === "daily" ? "harian" : r.kind) as BarisRiwayat["jenis"],
      peserta: siapa(r.registration_id),
      tanggal: r.date,
      ringkas: `${r.score}${r.material_code ? ` · ${r.material_code}` : ""}`,
    })),
    ...(sim.data ?? []).map((r) => ({
      id: r.id,
      jenis: "simulasi" as const,
      peserta: siapa(r.registration_id),
      tanggal: null,
      ringkas: `Simulasi ${r.sim_no}: ${r.score}`,
    })),
    ...(sikap.data ?? []).map((r) => ({
      id: r.id,
      jenis: "sikap" as const,
      peserta: siapa(r.registration_id),
      tanggal: r.date,
      ringkas: `Total ${r.total ?? 0}`,
    })),
    ...(evalRows.data ?? []).map((r) => ({
      id: r.id,
      jenis: "evaluasi" as const,
      peserta: siapa(r.evaluator_registration_id),
      tanggal: r.date,
      ringkas: `${r.form_type} · rata-rata ${r.avg_score ?? 0}`,
    })),
  ];

  return out.sort((a, b) => (b.tanggal ?? "").localeCompare(a.tanggal ?? "")).slice(0, 60);
}

export default async function PenilaianPage({
  searchParams,
}: {
  searchParams: Promise<{ kegiatan?: string; reg?: string; mode?: string }>;
}) {
  const sp = await searchParams;
  const { supabase, profile } = await requireStaff();

  const { data: kegiatan } = await supabase
    .from("kegiatan")
    .select("id, name, batch, status")
    .order("start_date", { ascending: false });

  const aktif = sp.kegiatan ?? kegiatan?.[0]?.id;
  const mode = (MODES as readonly string[]).includes(sp.mode ?? "") ? (sp.mode as (typeof MODES)[number]) : "kap";

  const [{ data: regs }, { data: trainers }, tugas, riwayat] = await Promise.all([
    aktif
      ? supabase
          .from("registrations")
          .select("id, full_name, reg_no, status")
          .eq("kegiatan_id", aktif)
          .order("full_name")
      : Promise.resolve({ data: [] as never[] }),
    supabase.from("trainers").select("id, full_name").eq("is_active", true).order("full_name"),
    aktif ? daftarTugas(aktif) : Promise.resolve([]),
    aktif ? muatRiwayat(aktif) : Promise.resolve([] as BarisRiwayat[]),
  ]);

  const peserta = regs ?? [];
  const regDipilih = sp.reg ?? peserta[0]?.id;
  const namaDipilih = peserta.find((p) => p.id === regDipilih)?.full_name;
  const admin = isAdminRole(profile.role);
  const trainerList = (trainers ?? []).map((t) => ({ id: t.id, full_name: t.full_name }));
  const hariIni = new Date().toISOString().slice(0, 10);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Penilaian"
        title="Input Nilai Peserta"
        description="Masukkan nilai KAP, tes, simulasi, dan sikap — atau tugaskan pengisian kepada peserta tanpa perlu akun."
      >
        <Link href="/nilai" className="btn-secondary text-sm">
          <LineChart className="h-4 w-4" /> Rekap nilai
        </Link>
      </PageHeader>

      <form className="grid gap-3 rounded-xl border border-ink-200 bg-white p-4 sm:grid-cols-3">
        <label className="block sm:col-span-1">
          <span className="label">Kegiatan</span>
          <select name="kegiatan" defaultValue={aktif} className="input">
            {(kegiatan ?? []).map((k) => (
              <option key={k.id} value={k.id}>
                {k.name} — {k.batch}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="label">Peserta</span>
          <select name="reg" defaultValue={regDipilih} className="input">
            {peserta.map((p) => (
              <option key={p.id} value={p.id}>
                {p.full_name} {p.reg_no ? `· ${p.reg_no}` : ""}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="label">Jenis penilaian</span>
          <select name="mode" defaultValue={mode} className="input">
            {MODES.map((m) => (
              <option key={m} value={m}>
                {JENIS_LABEL[m]}
              </option>
            ))}
          </select>
        </label>
        <div className="sm:col-span-3">
          <button type="submit" className="btn-primary text-sm">
            <Sparkles className="h-4 w-4" /> Tampilkan form
          </button>
        </div>
      </form>

      {!aktif || peserta.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="Belum ada peserta"
          description="Tambahkan peserta terlebih dahulu pada halaman detail kegiatan."
        />
      ) : (
        <SectionCard title={JENIS_LABEL[mode]} description={JENIS_DESKRIPSI[mode]}>
          {mode === "akhir" ? (
            <div className="space-y-8">
              <FormEvaluasi
                kegiatanId={aktif}
                formType="harian_umum"
                hariKe={1}
                tanggal={hariIni}
              />
              <div className="border-t border-ink-100 pt-6">
                <FormEvaluasi
                  kegiatanId={aktif}
                  formType="harian_pelatih"
                  hariKe={1}
                  tanggal={hariIni}
                  trainers={trainerList}
                  kolomPelatih
                />
              </div>
              <div className="border-t border-ink-100 pt-6">
                <FormEvaluasi kegiatanId={aktif} formType="akhir" tanggal={hariIni} />
              </div>
            </div>
          ) : (
            <FormNilai mode={mode} kegiatanId={aktif} registrationId={regDipilih} namaPeserta={namaDipilih} />
          )}
        </SectionCard>
      )}

      <SectionCard
        title="Riwayat nilai tersimpan"
        description="Hapus baris bila terjadi salah input. Perubahan langsung memengaruhi perhitungan Nilai Akhir."
        bodyClassName="p-0"
      >
        <Riwayat rows={riwayat} kegiatanId={aktif ?? ""} />
      </SectionCard>

      <SectionCard
        title="Tugas input nilai (tanpa login)"
        description="Buat tautan sekali-tampil yang bisa dibuka peserta untuk mengisi nilainya sendiri tanpa akun."
        action={
          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-ink-400">
            <KeyRound className="h-3.5 w-3.5" /> {tugas.length} tugas aktif
          </span>
        }
        bodyClassName="p-0"
      >
        <PanelTugas
          kegiatanId={aktif ?? ""}
          peserta={peserta.map((p) => ({ id: p.id, full_name: p.full_name }))}
          tugas={tugas}
          admin={admin}
        />
      </SectionCard>
    </div>
  );
}
