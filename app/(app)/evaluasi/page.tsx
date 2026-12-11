import { ClipboardCheck, MessageSquare, Star, TrendingUp } from "lucide-react";
import { requireStaff } from "@/lib/auth";
import { DAILY_EVAL_ITEMS, FINAL_EVAL_ITEMS, TRAINER_EVAL_ITEMS } from "@/lib/constants";
import { formatNumber } from "@/lib/utils";
import { EmptyState, PageHeader, ProgressBar, SectionCard, StatCard } from "@/components/ui/page";
import { BarChart } from "@/components/ui/charts";
import { EvaluationForm } from "./evaluation-form";

export const metadata = { title: "Evaluasi Diklat" };

export default async function EvaluasiPage({
  searchParams,
}: {
  searchParams: Promise<{ kegiatan?: string }>;
}) {
  const { kegiatan: selected } = await searchParams;
  const { supabase } = await requireStaff();

  const { data: kegiatan } = await supabase
    .from("kegiatan")
    .select("id, name, batch")
    .order("start_date", { ascending: false });

  const aktif = selected ?? kegiatan?.[0]?.id;

  const [{ data: evals }, { data: trainers }] = await Promise.all([
    aktif ? supabase.from("evaluations").select("*").eq("kegiatan_id", aktif) : Promise.resolve({ data: [] as never[] }),
    supabase.from("trainers").select("id, full_name").eq("is_active", true),
  ]);

  const rows = evals ?? [];
  const harianUmum = rows.filter((e) => e.form_type === "harian_umum");
  const harianPelatih = rows.filter((e) => e.form_type === "harian_pelatih");
  const akhir = rows.filter((e) => e.form_type === "akhir");
  const allAvg = rows.length ? rows.reduce((a, e) => a + (e.avg_score ?? 0), 0) / rows.length : 0;
  const trainerMap = new Map((trainers ?? []).map((t) => [t.id, t.full_name]));

  // Skor rata-rata per indikator pelatih
  const perItem = TRAINER_EVAL_ITEMS.map((label, i) => {
    const code = `p${i + 1}`;
    const vals = harianPelatih.flatMap((e) => {
      const arr = (e.answers as { code: string; score: number }[]) ?? [];
      const found = arr.find((a) => a.code === code);
      return found ? [found.score] : [];
    });
    return {
      label: label.split(" ").slice(0, 2).join(" "),
      value: vals.length ? Number((vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(2)) : 0,
    };
  });

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Penilaian"
        title="Evaluasi Diklat"
        description="Rekap kepuasan peserta harian, penilaian fasilitator (13 indikator), dan evaluasi akhir pelatihan dengan skala Likert 1–4."
      >
        {aktif && <EvaluationForm kegiatanId={aktif} trainers={trainers ?? []} />}
      </PageHeader>

      <form className="flex flex-wrap items-end gap-3 rounded-xl border border-ink-200 bg-white p-4">
        <div className="min-w-[280px] flex-1">
          <label className="label" htmlFor="kegiatan">Kegiatan</label>
          <select id="kegiatan" name="kegiatan" defaultValue={aktif} className="input">
            {(kegiatan ?? []).map((k) => (
              <option key={k.id} value={k.id}>{k.name} — {k.batch}</option>
            ))}
          </select>
        </div>
        <button type="submit" className="btn-secondary">Tampilkan</button>
      </form>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total evaluasi" value={rows.length} icon={ClipboardCheck} tone="pmi" />
        <StatCard label="Rata-rata skor" value={formatNumber(allAvg, 2)} hint="skala 1–4" icon={Star} tone="amber" />
        <StatCard label="Evaluasi fasilitator" value={harianPelatih.length} hint="13 indikator" icon={TrendingUp} tone="sky" />
        <StatCard label="Evaluasi akhir" value={akhir.length} hint="10 pertanyaan" icon={MessageSquare} tone="emerald" />
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <SectionCard title="Capaian indikator fasilitator" description="Rata-rata skor per aspek (maks. 4)">
          <BarChart data={perItem} max={4} height={170} format={(v) => v.toFixed(2)} />
        </SectionCard>

        <SectionCard title="Rekap per form" description="Jumlah dan rata-rata">
          <ul className="space-y-4">
            {[
              { label: "Evaluasi harian peserta", items: harianUmum, target: 5 },
              { label: "Evaluasi fasilitator", items: harianPelatih, target: 13 },
              { label: "Evaluasi akhir", items: akhir, target: 10 },
            ].map((g) => {
              const avg = g.items.length
                ? g.items.reduce((a, e) => a + (e.avg_score ?? 0), 0) / g.items.length
                : 0;
              return (
                <li key={g.label}>
                  <div className="mb-1 flex items-center justify-between text-sm">
                    <span className="text-ink-700">{g.label}</span>
                    <span className="text-xs text-ink-500">
                      {g.items.length} entri · <span className="font-semibold text-ink-900">{formatNumber(avg, 2)}</span>/4
                    </span>
                  </div>
                  <ProgressBar value={(avg / 4) * 100} tone={avg >= 3 ? "emerald" : avg >= 2 ? "amber" : "pmi"} />
                </li>
              );
            })}
          </ul>

          <div className="mt-5 rounded-lg bg-ink-50 p-3 text-xs text-ink-600">
            <p className="font-medium text-ink-800">Interpretasi skala</p>
            <div className="mt-2 grid grid-cols-2 gap-1 text-[11px]">
              <span>3,1 – 4,0 → Sangat Baik</span>
              <span>2,1 – 3,0 → Baik</span>
              <span>1,1 – 2,0 → Cukup</span>
              <span>0 – 1,0 → Buruk</span>
            </div>
          </div>
        </SectionCard>
      </div>

      <SectionCard title="Catatan & saran peserta" description="Kritik, saran, dan masukan terbuka" bodyClassName="p-0">
        {rows.filter((e) => e.comment).length === 0 ? (
          <EmptyState icon={MessageSquare} title="Belum ada catatan" />
        ) : (
          <ul className="divide-y divide-ink-100">
            {rows
              .filter((e) => e.comment)
              .slice(0, 12)
              .map((e) => (
                <li key={e.id} className="px-5 py-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-medium text-ink-700">
                      {e.form_type === "harian_pelatih"
                        ? `Fasilitator: ${trainerMap.get(e.subject_trainer_id ?? "") ?? "—"}`
                        : e.form_type === "akhir"
                          ? "Evaluasi akhir"
                          : "Evaluasi harian"}
                    </p>
                    <span className="text-[11px] text-ink-400">skor {formatNumber(e.avg_score, 2)}/4</span>
                  </div>
                  <p className="mt-1 text-sm text-ink-600">“{e.comment}”</p>
                </li>
              ))}
          </ul>
        )}
      </SectionCard>

      <div className="grid gap-4 sm:grid-cols-2">
        <SectionCard title="Form evaluasi harian" description="5 pertanyaan peserta">
          <ol className="list-decimal space-y-1.5 pl-4 text-xs text-ink-600">
            {DAILY_EVAL_ITEMS.map((q) => <li key={q}>{q}</li>)}
          </ol>
        </SectionCard>
        <SectionCard title="Form evaluasi akhir" description="10 pertanyaan skala 1–4">
          <ol className="list-decimal space-y-1.5 pl-4 text-xs text-ink-600">
            {FINAL_EVAL_ITEMS.slice(0, 5).map((q) => <li key={q}>{q}</li>)}
            <li className="text-ink-400">…</li>
          </ol>
        </SectionCard>
      </div>
    </div>
  );
}
