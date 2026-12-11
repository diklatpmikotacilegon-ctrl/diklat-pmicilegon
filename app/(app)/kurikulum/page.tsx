import { BookOpen, Clock, Layers, Target } from "lucide-react";
import { getSession } from "@/lib/auth";
import { KSR_CURRICULUM } from "@/lib/constants";
import { formatNumber } from "@/lib/utils";
import { PageHeader, ProgressBar, SectionCard, StatCard } from "@/components/ui/page";

export const metadata = { title: "Kurikulum" };

export default async function KurikulumPage() {
  const { supabase } = await getSession();

  const [{ data: trainings }, { data: curriculum }] = await Promise.all([
    supabase.from("trainings").select("*").order("name"),
    supabase.from("training_curriculum").select("*").order("sort_order"),
  ]);

  const list = trainings ?? [];
  const rows = curriculum ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Operasional"
        title="Kurikulum Diklat"
        description="Katalog jenis Diklat beserta unit kompetensi, durasi JPL, kriteria peserta, dan standar minimum kelulusan."
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Jenis Diklat" value={list.length} icon={BookOpen} tone="pmi" />
        <StatCard label="Unit kompetensi KSR" value={KSR_CURRICULUM.length} icon={Layers} tone="sky" />
        <StatCard
          label="Total JPL KSR Dasar"
          value={KSR_CURRICULUM.reduce((a, c) => a + c.jpl, 0)}
          icon={Clock}
          tone="emerald"
        />
        <StatCard label="SMK KSR" value="76,57" hint="ambang kelulusan" icon={Target} tone="amber" />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {list.map((t) => {
          const items = rows.filter((c) => c.training_id === t.id);
          const totalJpl = items.reduce((a, c) => a + c.jpl, 0);
          return (
            <SectionCard
              key={t.id}
              title={t.name}
              description={`${t.code} · ${t.duration_days} hari · ${t.duration_jpl} JPL · SMK ${t.sk_percentage}`}
            >
              {t.objective && (
                <p className="mb-3 text-sm text-ink-600">{t.objective}</p>
              )}
              {items.length > 0 && (
                <>
                  <div className="mb-2 flex items-center justify-between text-xs text-ink-500">
                    <span>{items.length} unit kompetensi</span>
                    <span>{totalJpl} JPL</span>
                  </div>
                  <ul className="max-h-64 space-y-1.5 overflow-y-auto pr-1">
                    {items.map((c) => (
                      <li key={c.id} className="flex items-start justify-between gap-2 rounded-md px-2 py-1.5 text-xs hover:bg-ink-50">
                        <div className="min-w-0">
                          <p className="text-ink-800">{c.material_name}</p>
                          <p className="font-mono text-[10px] text-ink-400">{c.code}</p>
                        </div>
                        <span className="shrink-0 rounded bg-pmi-50 px-1.5 py-0.5 text-[10px] font-semibold text-pmi-700">
                          {c.jpl} JPL
                        </span>
                      </li>
                    ))}
                  </ul>
                </>
              )}
              {t.participant_criteria && (
                <p className="mt-3 rounded-lg bg-ink-50 p-2.5 text-[11px] text-ink-500">
                  <span className="font-semibold text-ink-700">Kriteria peserta: </span>
                  {t.participant_criteria}
                </p>
              )}
            </SectionCard>
          );
        })}
      </div>

      <SectionCard
        title="Peta bobot materi Diklat Dasar KSR"
        description="Distribusi JPL — Pertolongan Pertama mendominasi dengan 22 JPL"
      >
        <ul className="space-y-2">
          {KSR_CURRICULUM.map((c) => (
            <li key={c.code} className="grid grid-cols-[1fr_auto] items-center gap-3">
              <div>
                <p className="truncate text-xs text-ink-700">{c.material_name}</p>
                <ProgressBar value={(c.jpl / 22) * 100} tone={c.jpl >= 10 ? "pmi" : "sky"} className="mt-1" />
              </div>
              <span className="text-xs font-semibold tabular-nums text-ink-600">{c.jpl} JPL</span>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-xs text-ink-400">
          Total {formatNumber(KSR_CURRICULUM.reduce((a, c) => a + c.jpl, 0))} JPL × 45 menit = 52,5 jam pelatihan efektif.
        </p>
      </SectionCard>
    </div>
  );
}
