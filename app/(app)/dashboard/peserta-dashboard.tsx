import Link from "next/link";
import { Award, BookOpen, CalendarCheck, GraduationCap, TrendingUp } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { kegiatanStatus } from "@/lib/constants";
import { formatDate, formatNumber, gradeOf } from "@/lib/utils";
import { EmptyState, PageHeader, ProgressBar, SectionCard, StatCard } from "@/components/ui/page";

export async function PesertaDashboard({
  profileId,
  fullName,
}: {
  profileId: string;
  fullName?: string | null;
}) {
  const supabase = await createClient();
  // `full_name` di tabel profiles boleh NULL. Sebelumnya `fullName.split(" ")`
  // melempar "Cannot read properties of null" dan menggagalkan seluruh dasbor
  // peserta (terbukti lewat reproduksi produksi lokal).
  const nama = (fullName ?? "").trim() || "Relawan";

  const { data: regs } = await supabase
    .from("registrations")
    .select("*, kegiatan(*)")
    .eq("profile_id", profileId)
    .order("created_at", { ascending: false });

  const regIds = (regs ?? []).map((r) => r.id);

  const [{ data: scores }, { data: certs }, { data: attendance }] = await Promise.all([
    regIds.length
      ? supabase.from("final_assessments").select("*").in("registration_id", regIds)
      : Promise.resolve({ data: [] as { registration_id: string; final_score: number | null }[] }),
    regIds.length
      ? supabase.from("certificates").select("*").in("registration_id", regIds)
      : Promise.resolve({ data: [] as { registration_id: string; pin_number: string | null; status: string }[] }),
    regIds.length
      ? supabase.from("attendance").select("registration_id, status").in("registration_id", regIds)
      : Promise.resolve({ data: [] as { registration_id: string; status: string }[] }),
  ]);

  const scoreMap = new Map((scores ?? []).map((s) => [s.registration_id, s]));
  const certMap = new Map((certs ?? []).map((c) => [c.registration_id, c]));
  const hadir = (attendance ?? []).filter((a) => a.status === "hadir").length;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Dasbor Peserta"
        title={`Halo, ${nama.split(" ")[0]}`}
        description="Pantau status pendaftaran Diklat, capaian nilai KAP, dan sertifikat Anda."
      >
        <Link href="/kegiatan" className="btn-primary">
          <BookOpen className="h-4 w-4" /> Lihat katalog Diklat
        </Link>
      </PageHeader>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Diklat diikuti" value={(regs ?? []).length} icon={GraduationCap} tone="pmi" />
        <StatCard label="Kehadiran sesi" value={hadir} hint="hari hadir tercatat" icon={CalendarCheck} tone="sky" />
        <StatCard
          label="Nilai akhir"
          value={
            scoreMap.size
              ? formatNumber([...scoreMap.values()][0]?.final_score ?? 0, 2)
              : "—"
          }
          hint={scoreMap.size ? `Grade ${gradeOf([...scoreMap.values()][0]?.final_score ?? 0)}` : "belum dinilai"}
          icon={TrendingUp}
          tone="emerald"
        />
        <StatCard label="Sertifikat" value={(certs ?? []).length} icon={Award} tone="amber" />
      </div>

      <SectionCard title="Riwayat Diklat" description="Pendaftaran dan progres Anda" bodyClassName="p-0">
        {(regs ?? []).length === 0 ? (
          <EmptyState
            icon={GraduationCap}
            title="Belum ada pendaftaran"
            description="Lihat katalog Diklat yang sedang dibuka dan daftarkan diri Anda."
            action={
              <Link href="/kegiatan" className="btn-primary">
                Lihat katalog
              </Link>
            }
          />
        ) : (
          <ul className="divide-y divide-ink-100">
            {(regs ?? []).map((r) => {
              const k = (r as unknown as { kegiatan: { name: string; status: string; start_date: string; id: string; location: string | null } | null }).kegiatan;
              const st = k ? kegiatanStatus(k.status) : null;
              const score = scoreMap.get(r.id);
              const cert = certMap.get(r.id);
              return (
                <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-ink-950">{k?.name ?? "Kegiatan Diklat"}</p>
                    <p className="mt-0.5 text-xs text-ink-500">
                      {formatDate(k?.start_date)} · {k?.location ?? "—"} · No. {r.reg_no ?? "—"}
                    </p>
                    {score && (
                      <div className="mt-2 flex w-56 items-center gap-2">
                        <ProgressBar value={score.final_score ?? 0} tone={(score.final_score ?? 0) >= 76.57 ? "emerald" : "amber"} />
                        <span className="text-xs font-semibold text-ink-800">
                          {formatNumber(score.final_score, 2)}
                        </span>
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    {cert?.pin_number && (
                      <span className="badge bg-ink-100 font-mono text-[10px] text-ink-700">
                        {cert.pin_number}
                      </span>
                    )}
                    {st && <span className={`badge ${st.badge}`}>{st.label}</span>}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </SectionCard>

      <div className="grid gap-4 sm:grid-cols-2">
        <Link href="/nilai-saya" className="card card-pad transition hover:border-pmi-300 hover:shadow-md">
          <TrendingUp className="h-6 w-6 text-pmi-600" />
          <p className="mt-3 font-semibold text-ink-950">Nilai & capaian saya</p>
          <p className="mt-1 text-sm text-ink-500">
            Rincian nilai pengetahuan, sikap, dan keterampilan beserta status kelulusan.
          </p>
        </Link>
        <Link href="/sertifikat-saya" className="card card-pad transition hover:border-pmi-300 hover:shadow-md">
          <Award className="h-6 w-6 text-pmi-600" />
          <p className="mt-3 font-semibold text-ink-950">Sertifikat saya</p>
          <p className="mt-1 text-sm text-ink-500">
            Unduh sertifikat dan pantau status register ke PMI Provinsi/Badiklat Pusat.
          </p>
        </Link>
      </div>
    </div>
  );
}
