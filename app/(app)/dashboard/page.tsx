import Link from "next/link";
import {
  Award,
  CalendarDays,
  CheckCircle2,
  Clock,
  FileWarning,
  GraduationCap,
  TrendingUp,
  Users,
} from "lucide-react";
import { getSession, isOperatorRole, isStaffRole } from "@/lib/auth";
import { kegiatanStatus } from "@/lib/constants";
import { formatDate, formatNumber, percent } from "@/lib/utils";
import { PageHeader, SectionCard, StatCard, ProgressBar, EmptyState } from "@/components/ui/page";
import { BarChart, Donut } from "@/components/ui/charts";
import { PesertaDashboard } from "./peserta-dashboard";

export const metadata = { title: "Dasbor" };

export default async function DashboardPage() {
  const { profile, supabase } = await getSession();

  const staff = isStaffRole(profile.role);
  const operator = isOperatorRole(profile.role);

  if (!staff && !operator) {
    return <PesertaDashboard profileId={profile.id} fullName={profile.full_name} />;
  }

  // Operator hanya melihat ringkasan kegiatannya sendiri. RLS memang sudah
  // membatasi baris yang terbaca; menghitung "milik saya" di sini membuat
  // angka dashboard tidak pernah bercampur dengan kegiatan unit lain.
  const hanyaMilikSaya = operator;

  const [{ data: kegiatan }, { data: registrations }, { data: scores }, { data: docs }, { count: trainerCount }] =
    await Promise.all([
      supabase.from("kegiatan").select("*").order("start_date", { ascending: false }),
      supabase.from("registrations").select("id, kegiatan_id, status, gender, origin"),
      supabase.from("v_final_scores").select("*"),
      supabase.from("compliance_documents").select("status, kegiatan_id"),
      supabase.from("trainers").select("id", { count: "exact", head: true }).eq("is_active", true),
    ]);

  const list = (kegiatan ?? []).filter((k) => (hanyaMilikSaya ? k.created_by === profile.id : true));
  const idKegiatan = new Set(list.map((k) => k.id));
  const regs = (registrations ?? []).filter((r) => (hanyaMilikSaya ? idKegiatan.has(r.kegiatan_id) : true));
  const finalScores = (scores ?? []).filter((s) => (hanyaMilikSaya ? idKegiatan.has(s.kegiatan_id) : true));
  // Dokumen dihitung untuk kegiatan yang terlihat saja; tanpa ini dashboard
  // operator menampilkan "dokumen belum lengkap" milik kegiatan unit lain.
  const documents = (docs ?? []).filter((d) =>
    hanyaMilikSaya ? idKegiatan.has(d.kegiatan_id) : true
  );

  const active = list.filter((k) =>
    ["registration", "selection", "ongoing", "grading", "certifying"].includes(k.status)
  );
  const accepted = regs.filter((r) => r.status === "accepted");
  const passed = finalScores.filter((s) => s.is_passed);
  const failed = finalScores.filter((s) => !s.is_passed);
  const avgFinal =
    finalScores.length > 0
      ? finalScores.reduce((a, s) => a + (s.final_score ?? 0), 0) / finalScores.length
      : 0;
  const missingDocs = documents.filter((d) => d.status === "missing").length;
  const verifiedDocs = documents.filter((d) => d.status === "verified").length;

  // Distribusi grade
  const gradeCount = ["A", "B", "C", "D", "E"].map((g) => ({
    label: g,
    value: finalScores.filter((s) => s.grade === g).length,
    tone:
      g === "A" ? "bg-emerald-500" : g === "B" ? "bg-sky-500" : g === "C" ? "bg-amber-500" : "bg-pmi-500",
  }));

  // Sebaran asal peserta
  const originMap = new Map<string, number>();
  accepted.forEach((r) => {
    const key = r.origin ?? "Lainnya";
    originMap.set(key, (originMap.get(key) ?? 0) + 1);
  });

  // Progres tiap kegiatan: peserta terdaftar vs target
  const progress = list.slice(0, 4).map((k) => {
    const total = regs.filter((r) => r.kegiatan_id === k.id).length;
    return { k, total, pct: percent(total, k.target_participants ?? 30) };
  });

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Dasbor"
        title={`Selamat datang, ${profile.full_name.split(",")[0]}`}
        description="Ringkasan pelaksanaan Diklat, capaian peserta, dan status kelengkapan dokumen PMI Kota Cilegon."
      >
        <Link href="/kegiatan" className="btn-secondary">
          <CalendarDays className="h-4 w-4" /> Semua kegiatan
        </Link>
        {operator ? (
          <Link href="/kegiatan" className="btn-primary">
            <GraduationCap className="h-4 w-4" /> Kelola kegiatan saya
          </Link>
        ) : (
          <Link href="/nilai" className="btn-primary">
            <TrendingUp className="h-4 w-4" /> Rekap nilai
          </Link>
        )}
      </PageHeader>

      {/* Setiap kartu angka menautkan ke halaman tempat angka itu bisa
          diubah — dashboard tidak lagi berhenti sebagai laporan pasif. */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Link href="/kegiatan" className="block transition hover:-translate-y-0.5">
          <StatCard
            label="Kegiatan aktif"
            value={active.length}
            hint={`${list.length} kegiatan tercatat · klik untuk kelola`}
            icon={GraduationCap}
            tone="pmi"
          />
        </Link>
        <Link href={operator ? "/peserta" : "/peserta"} className="block transition hover:-translate-y-0.5">
          <StatCard
            label="Peserta diterima"
            value={accepted.length}
            hint={`dari ${regs.length} pendaftar · klik untuk kelola`}
            icon={Users}
            tone="sky"
          />
        </Link>
        <Link href="/nilai" className="block transition hover:-translate-y-0.5">
          <StatCard
            label="Kelulusan"
            value={`${passed.length}/${finalScores.length}`}
            hint={`rata-rata nilai ${formatNumber(avgFinal, 2)}`}
            icon={Award}
            tone="emerald"
          />
        </Link>
        <Link href="/dokumen" className="block transition hover:-translate-y-0.5">
          <StatCard
            label="Dokumen belum lengkap"
            value={missingDocs}
            hint={`${verifiedDocs} dokumen terverifikasi · klik untuk lengkapi`}
            icon={FileWarning}
            tone="amber"
          />
        </Link>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <SectionCard
          title="Kegiatan berjalan"
          description="Status dan progres pendaftaran"
          className="lg:col-span-2"
          bodyClassName="p-0"
        >
          {progress.length === 0 ? (
            <EmptyState
              icon={GraduationCap}
              title="Belum ada kegiatan"
              description="Tambahkan kegiatan Diklat pertama Anda lewat tombol Kegiatan baru di halaman Kegiatan."
            />
          ) : (
            <ul className="divide-y divide-ink-100">
              {progress.map(({ k, total, pct }) => {
                const st = kegiatanStatus(k.status);
                return (
                  <li key={k.id} className="px-5 py-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <Link
                          href={`/kegiatan/${k.id}`}
                          className="truncate text-sm font-semibold text-ink-950 hover:text-pmi-600"
                        >
                          {k.name}
                        </Link>
                        <p className="mt-0.5 text-xs text-ink-500">
                          {k.batch} · {formatDate(k.start_date)} – {formatDate(k.end_date)} ·{" "}
                          {k.location}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className={`badge ${st.badge}`}>{st.label}</span>
                        <Link
                          href={`/kegiatan/${k.id}`}
                          className="text-[11px] font-semibold text-pmi-600 hover:text-pmi-700"
                        >
                          Kelola →
                        </Link>
                      </div>
                    </div>
                    <div className="mt-3 flex items-center gap-3">
                      <ProgressBar value={pct} tone={pct >= 100 ? "emerald" : "pmi"} className="flex-1" />
                      <span className="w-24 shrink-0 text-right text-xs text-ink-500">
                        {total}/{k.target_participants ?? "—"} peserta
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </SectionCard>

        <SectionCard title="Status peserta" description="Distribusi pendaftaran" bodyClassName="p-5">
          <Donut
            centerValue={String(regs.length)}
            centerLabel="pendaftar"
            segments={[
              { label: "Diterima", value: accepted.length, color: "#059669" },
              {
                label: "Terverifikasi",
                value: regs.filter((r) => r.status === "verified").length,
                color: "#0284c7",
              },
              {
                label: "Diajukan",
                value: regs.filter((r) => r.status === "submitted").length,
                color: "#d97706",
              },
              {
                label: "Ditolak",
                value: regs.filter((r) => r.status === "rejected").length,
                color: "#c73030",
              },
            ]}
          />
          <div className="mt-5 space-y-2 border-t border-ink-100 pt-4 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-ink-500">Pelatih aktif</span>
              <span className="font-semibold text-ink-900">{trainerCount ?? 0}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-ink-500">Ada catatan kesehatan</span>
              <span className="font-semibold text-ink-900">
                {regs.filter((r) => r.gender === "P").length} peserta putri
              </span>
            </div>
          </div>
        </SectionCard>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <SectionCard
          title="Distribusi nilai akhir"
          description="Berdasarkan konversi grade A–E"
          className="lg:col-span-2"
        >
          {finalScores.length === 0 ? (
            <EmptyState icon={Award} title="Belum ada nilai akhir" />
          ) : (
            <>
              <BarChart data={gradeCount} height={150} />
              <div className="mt-5 grid grid-cols-2 gap-4 border-t border-ink-100 pt-4 sm:grid-cols-4">
                <div>
                  <p className="text-xs text-ink-500">Rata-rata</p>
                  <p className="text-lg font-bold text-ink-950">{formatNumber(avgFinal, 2)}</p>
                </div>
                <div>
                  <p className="text-xs text-ink-500">Nilai tertinggi</p>
                  <p className="text-lg font-bold text-emerald-600">
                    {formatNumber(
                      finalScores.length
                        ? Math.max(...finalScores.map((s) => s.final_score ?? 0))
                        : null,
                      2
                    )}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-ink-500">Lulus</p>
                  <p className="text-lg font-bold text-ink-950">{passed.length}</p>
                </div>
                <div>
                  <p className="text-xs text-ink-500">Remidi</p>
                  <p className="text-lg font-bold text-pmi-600">{failed.length}</p>
                </div>
              </div>
            </>
          )}
        </SectionCard>

        <SectionCard title="Asal peserta" description="Sebaran wilayah pendaftar" bodyClassName="p-5">
          {originMap.size === 0 ? (
            <EmptyState icon={Users} title="Belum ada peserta" />
          ) : (
            <ul className="space-y-3">
              {[...originMap.entries()]
                .sort((a, b) => b[1] - a[1])
                .slice(0, 6)
                .map(([origin, count]) => (
                  <li key={origin}>
                    <div className="mb-1 flex items-center justify-between text-xs">
                      <span className="text-ink-600">{origin}</span>
                      <span className="font-semibold text-ink-900">{count}</span>
                    </div>
                    <ProgressBar value={percent(count, accepted.length)} tone="sky" />
                  </li>
                ))}
            </ul>
          )}
          <div className="mt-5 rounded-lg bg-ink-50 p-3 text-xs text-ink-500">
            <p className="flex items-center gap-1.5 font-medium text-ink-700">
              <Clock className="h-3.5 w-3.5" /> Siklus Diklat
            </p>
            <ol className="mt-2 space-y-1">
              {[
                "Sosialisasi & pendaftaran",
                "Seleksi administrasi, wawancara, kesehatan, fisik",
                "Pra-diklat (min. 10 JPL)",
                "Pelaksanaan 70 JPL",
                "Penilaian KAP & SMK",
                "Register sertifikat ke Provinsi/Badiklat",
              ].map((step, i) => (
                <li key={step} className="flex gap-2">
                  <span className="grid h-4 w-4 shrink-0 place-items-center rounded-full bg-pmi-100 text-[9px] font-bold text-pmi-700">
                    {i + 1}
                  </span>
                  {step}
                </li>
              ))}
            </ol>
          </div>
        </SectionCard>
      </div>

      <SectionCard
        title="Kesiapan dokumen register"
        description="24 dokumen wajib sesuai Surat Pengantar Register & Kelengkapan Dokument"
        action={
          <Link href="/dokumen" className="text-xs font-semibold text-pmi-600 hover:text-pmi-700">
            Kelola dokumen →
          </Link>
        }
      >
        <div className="grid gap-4 sm:grid-cols-3">
          {[
            {
              label: "Terverifikasi",
              value: verifiedDocs,
              icon: CheckCircle2,
              tone: "text-emerald-600",
            },
            {
              label: "Sudah diunggah",
              value: documents.filter((d) => d.status === "uploaded").length,
              icon: Clock,
              tone: "text-sky-600",
            },
            { label: "Belum ada", value: missingDocs, icon: FileWarning, tone: "text-pmi-600" },
          ].map((s) => (
            <div key={s.label} className="flex items-center gap-3 rounded-lg border border-ink-100 p-3">
              <s.icon className={`h-8 w-8 ${s.tone}`} />
              <div>
                <p className="text-xl font-bold text-ink-950">{s.value}</p>
                <p className="text-xs text-ink-500">{s.label}</p>
              </div>
            </div>
          ))}
        </div>
      </SectionCard>
    </div>
  );
}
