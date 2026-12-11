import { FileText, MessageSquare, PenLine, Send } from "lucide-react";
import { requireStaff } from "@/lib/auth";
import { formatDate } from "@/lib/utils";
import { EmptyState, PageHeader, SectionCard, StatCard } from "@/components/ui/page";
import { ReportForm } from "./report-form";
import { UnduhDocxButton } from "./unduh-docx";

export const metadata = { title: "Laporan Diklat" };

export default async function LaporanPage({
  searchParams,
}: {
  searchParams: Promise<{ kegiatan?: string }>;
}) {
  const { kegiatan: selected } = await searchParams;
  const { supabase } = await requireStaff();

  const [{ data: kegiatan }, { data: reports }] = await Promise.all([
    supabase.from("kegiatan").select("id, name, batch").order("start_date", { ascending: false }),
    supabase.from("reports").select("*").order("created_at", { ascending: false }),
  ]);

  const aktif = selected ?? kegiatan?.[0]?.id;
  const list = reports ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Pelaporan"
        title="Laporan Diklat"
        description="Susun laporan panitia, laporan pelatih, dan notulensi sesuai template resmi PMI: latar belakang, dasar pelaksanaan, proses, evaluasi, hingga rekomendasi."
      >
        {aktif && <ReportForm kegiatanId={aktif} />}
      </PageHeader>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total laporan" value={list.length} icon={FileText} tone="pmi" />
        <StatCard label="Draft" value={list.filter((r) => r.status === "draft").length} icon={PenLine} tone="amber" />
        <StatCard label="Diajukan" value={list.filter((r) => r.status === "submitted").length} icon={Send} tone="sky" />
        <StatCard label="Disahkan" value={list.filter((r) => r.status === "approved").length} icon={MessageSquare} tone="emerald" />
      </div>

      <SectionCard title="Daftar laporan" description="Ketuk laporan untuk melihat ringkasan bagian" bodyClassName="p-0">
        {list.length === 0 ? (
          <EmptyState icon={FileText} title="Belum ada laporan" description="Buat draft laporan pertama dari tombol di atas." />
        ) : (
          <ul className="divide-y divide-ink-100">
            {list.map((r) => {
              const sections = (r.sections ?? {}) as Record<string, string | null>;
              return (
                <li key={r.id} className="px-5 py-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-ink-950">{r.title}</p>
                      <p className="text-xs text-ink-500">
                        Tipe: <span className="capitalize">{r.type}</span> · {formatDate(r.created_at)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <UnduhDocxButton reportId={r.id} />
                      <span
                        className={`badge ${
                          r.status === "approved"
                            ? "bg-emerald-100 text-emerald-700"
                            : r.status === "submitted"
                              ? "bg-sky-100 text-sky-700"
                              : "bg-ink-100 text-ink-600"
                        }`}
                      >
                        {r.status}
                      </span>
                    </div>
                  </div>
                  <dl className="mt-3 grid gap-x-6 gap-y-1.5 text-xs sm:grid-cols-2">
                    {Object.entries(sections)
                      .filter(([, v]) => v)
                      .slice(0, 4)
                      .map(([k, v]) => (
                        <div key={k}>
                          <dt className="font-medium capitalize text-ink-600">{k.replace(/_/g, " ")}</dt>
                          <dd className="line-clamp-2 text-ink-500">{v}</dd>
                        </div>
                      ))}
                  </dl>
                </li>
              );
            })}
          </ul>
        )}
      </SectionCard>

      <SectionCard title="Kerangka laporan resmi" description="Sesuai template Laporan Pelaksanaan Diklat PMI">
        <ol className="grid gap-2 text-xs text-ink-600 sm:grid-cols-2">
          {[
            "Latar belakang",
            "Dasar pelaksanaan (program kerja & memo)",
            "Waktu dan tempat",
            "Peserta & rekapitulasi kehadiran",
            "Fasilitator dan panitia",
            "Proses pelaksanaan per hari/sesi",
            "Evaluasi pembelajaran (pre/post test)",
            "Evaluasi perilaku (6–12 bulan pasca)",
            "Perbaikan dan pengembangan",
            "Rekomendasi & penutup",
          ].map((s, i) => (
            <li key={s} className="flex items-start gap-2 rounded-lg border border-ink-100 px-3 py-2">
              <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-pmi-100 text-[10px] font-bold text-pmi-700">
                {i + 1}
              </span>
              {s}
            </li>
          ))}
        </ol>
      </SectionCard>
    </div>
  );
}
