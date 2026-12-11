import Link from "next/link";
import { CalendarDays, GraduationCap, MapPin, Plus, Users } from "lucide-react";
import { getSession, isAdminRole, isStaffRole } from "@/lib/auth";
import { KEGIATAN_STATUS } from "@/lib/constants";
import { formatDate, formatNumber, percent } from "@/lib/utils";
import { EmptyState, PageHeader, ProgressBar, SectionCard, StatCard } from "@/components/ui/page";
import { Tabs } from "@/components/ui/tabs";
import { NewKegiatanDialog } from "./new-kegiatan-dialog";

export const metadata = { title: "Kegiatan Diklat" };

export default async function KegiatanPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const { status } = await searchParams;
  const { profile, supabase } = await getSession();
  const staff = isStaffRole(profile.role);

  const [{ data: kegiatan }, { data: trainings }, { data: units }, { data: regs }] =
    await Promise.all([
      supabase.from("kegiatan").select("*").order("start_date", { ascending: false }),
      supabase.from("trainings").select("id, code, name, duration_jpl"),
      supabase.from("units").select("id, name"),
      supabase.from("registrations").select("kegiatan_id, status"),
    ]);

  const list = kegiatan ?? [];
  const filtered = status && status !== "semua" ? list.filter((k) => k.status === status) : list;
  const trainingMap = new Map((trainings ?? []).map((t) => [t.id, t]));

  const counts = {
    semua: list.length,
    registration: list.filter((k) => k.status === "registration").length,
    ongoing: list.filter((k) => k.status === "ongoing").length,
    grading: list.filter((k) => k.status === "grading" || k.status === "certifying").length,
    completed: list.filter((k) => k.status === "completed").length,
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Operasional"
        title="Kegiatan Diklat"
        description="Seluruh angkatan Diklat PMI Kota Cilegon — dari perencanaan, pelaksanaan, penilaian hingga sertifikasi."
      >
        {isAdminRole(profile.role) && (
          <NewKegiatanDialog trainings={trainings ?? []} units={units ?? []} />
        )}
      </PageHeader>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total kegiatan" value={counts.semua} icon={GraduationCap} tone="pmi" />
        <StatCard label="Sedang pendaftaran" value={counts.registration} icon={Users} tone="sky" />
        <StatCard label="Pelaksanaan" value={counts.ongoing} icon={CalendarDays} tone="emerald" />
        <StatCard label="Selesai" value={counts.completed} icon={GraduationCap} tone="amber" />
      </div>

      <Tabs
        basePath="/kegiatan"
        current={status ?? "semua"}
        items={[
          { value: "semua", label: "Semua", count: counts.semua },
          { value: "registration", label: "Pendaftaran", count: counts.registration },
          { value: "ongoing", label: "Pelaksanaan", count: counts.ongoing },
          { value: "grading", label: "Penilaian", count: counts.grading },
          { value: "completed", label: "Selesai", count: counts.completed },
        ]}
      />

      {filtered.length === 0 ? (
        <SectionCard>
          <EmptyState
            icon={GraduationCap}
            title="Tidak ada kegiatan pada filter ini"
            description="Coba pilih status lain atau buat kegiatan baru."
          />
        </SectionCard>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {filtered.map((k) => {
            const st = KEGIATAN_STATUS[k.status];
            const training = trainingMap.get(k.training_id);
            const peserta = (regs ?? []).filter((r) => r.kegiatan_id === k.id);
            const accepted = peserta.filter((r) => r.status === "accepted").length;
            const pct = percent(accepted, k.target_participants ?? 30);

            return (
              <Link
                key={k.id}
                href={`/kegiatan/${k.id}`}
                className="card card-pad group block transition hover:border-pmi-300 hover:shadow-md"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-pmi-600">
                      {k.batch ?? training?.code ?? "Diklat"}
                    </p>
                    <h3 className="mt-1 text-base font-semibold leading-snug text-ink-950 group-hover:text-pmi-700">
                      {k.name}
                    </h3>
                  </div>
                  <span className={`badge shrink-0 ${st.badge}`}>{st.label}</span>
                </div>

                <dl className="mt-4 grid grid-cols-2 gap-y-2 text-xs">
                  <div className="flex items-center gap-1.5 text-ink-500">
                    <CalendarDays className="h-3.5 w-3.5" />
                    {formatDate(k.start_date)}
                  </div>
                  <div className="flex items-center gap-1.5 text-ink-500">
                    <MapPin className="h-3.5 w-3.5" />
                    <span className="truncate">{k.location ?? "—"}</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-ink-500">
                    <GraduationCap className="h-3.5 w-3.5" />
                    {training?.duration_jpl ?? 70} JPL · {k.mode}
                  </div>
                  <div className="flex items-center gap-1.5 text-ink-500">
                    <Users className="h-3.5 w-3.5" />
                    {accepted}/{k.target_participants ?? "—"} peserta
                  </div>
                </dl>

                <div className="mt-4">
                  <ProgressBar value={pct} tone={pct >= 100 ? "emerald" : "pmi"} />
                  <p className="mt-1.5 text-[11px] text-ink-400">
                    Anggaran {formatNumber(k.budget)} · PIC {k.pic_name ?? "—"}
                  </p>
                </div>
              </Link>
            );
          })}
        </div>
      )}

      {!staff && (
        <p className="text-center text-xs text-ink-400">
          Ingin mendaftar? Hubungi panitia Diklat PMI Kota Cilegon atau buka katalog Diklat.
        </p>
      )}
    </div>
  );
}
