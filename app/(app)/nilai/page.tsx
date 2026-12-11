import Link from "next/link";
import { Award, BarChart3, Calculator, Download, TrendingUp } from "lucide-react";
import { requireStaff } from "@/lib/auth";
import { ATTITUDE_ITEMS, GRADE_RANGE, SCORE_WEIGHTS } from "@/lib/constants";
import { formatDateShort, formatNumber } from "@/lib/utils";
import { EmptyState, PageHeader, ProgressBar, SectionCard, StatCard } from "@/components/ui/page";
import { ScoreScale } from "@/components/ui/charts";
import { ComputeButton, KapEntryDialog } from "./kap-tools";

export const metadata = { title: "Rekap KAP & Nilai" };

export default async function NilaiPage({
  searchParams,
}: {
  searchParams: Promise<{ kegiatan?: string }>;
}) {
  const { kegiatan: selected } = await searchParams;
  const { supabase } = await requireStaff();

  const { data: kegiatan } = await supabase
    .from("kegiatan")
    .select("id, name, batch, status")
    .order("start_date", { ascending: false });

  const aktif = selected ?? kegiatan?.[0]?.id;

  const [{ data: scores }, { data: regs }, { data: kap }, { data: attitude }] = await Promise.all([
    aktif
      ? supabase.from("v_final_scores").select("*").eq("kegiatan_id", aktif)
      : Promise.resolve({ data: [] as never[] }),
    aktif
      ? supabase.from("registrations").select("*").eq("kegiatan_id", aktif).eq("status", "accepted")
      : Promise.resolve({ data: [] as never[] }),
    aktif ? supabase.from("kap_records").select("*").eq("kegiatan_id", aktif) : Promise.resolve({ data: [] as never[] }),
    aktif
      ? supabase.from("attitude_scores").select("*").eq("kegiatan_id", aktif)
      : Promise.resolve({ data: [] as never[] }),
  ]);

  const finalScores = scores ?? [];
  const participants = regs ?? [];
  const kapRows = kap ?? [];
  const attitudeRows = attitude ?? [];

  const passed = finalScores.filter((s) => s.is_passed);
  const avg = finalScores.length
    ? finalScores.reduce((a, s) => a + (s.final_score ?? 0), 0) / finalScores.length
    : 0;

  const aspectAvg = (aspect: string) => {
    const rows = kapRows.filter((r) => r.aspect === aspect);
    return rows.length ? rows.reduce((a, r) => a + r.score, 0) / rows.length : 0;
  };

  const attitudeAvg = (key: keyof (typeof ATTITUDE_ITEMS)[number]) => {
    if (!attitudeRows.length) return 0;
    return attitudeRows.reduce((a, r) => a + Number(r[key as keyof typeof attitudeRows[0]] ?? 0), 0) / attitudeRows.length;
  };

  const gradeDist = GRADE_RANGE.map((g) => ({
    label: g.grade,
    value: finalScores.filter((s) => s.grade === g.grade).length,
  }));

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Penilaian"
        title="Rekap KAP & Nilai Akhir"
        description={`Nilai Akhir = ${SCORE_WEIGHTS.knowledge * 100}% Pengetahuan + ${SCORE_WEIGHTS.attitude * 100}% Sikap + ${SCORE_WEIGHTS.skill * 100}% Keterampilan, dibandingkan dengan Standar Minimum Kelulusan (SMK).`}
      >
        {aktif && (
          <>
            <KapEntryDialog
              kegiatanId={aktif}
              participants={participants.map((p) => ({ id: p.id, full_name: p.full_name }))}
            />
            <ComputeButton kegiatanId={aktif} />
          </>
        )}
      </PageHeader>

      <form className="flex flex-wrap items-end gap-3 rounded-xl border border-ink-200 bg-white p-4">
        <div className="min-w-[260px] flex-1">
          <label className="label" htmlFor="kegiatan">Kegiatan</label>
          <select id="kegiatan" name="kegiatan" defaultValue={aktif} className="input">
            {(kegiatan ?? []).map((k) => (
              <option key={k.id} value={k.id}>
                {k.name} — {k.batch}
              </option>
            ))}
          </select>
        </div>
        <button type="submit" className="btn-secondary">
          Tampilkan
        </button>
        <Link href={aktif ? `/nilai/unduh?kegiatan=${aktif}` : "/nilai"} className="btn-ghost text-xs">
          <Download className="h-4 w-4" /> Tabulasi (CSV)
        </Link>
        {aktif && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] text-ink-400">Tabulasi evaluasi:</span>
            {[
              { form: "harian_umum", label: "Harian umum" },
              { form: "harian_pelatih", label: "Fasilitator" },
              { form: "akhir", label: "Akhir" },
              { form: "perilaku", label: "Perilaku" },
            ].map((f) => (
              <Link
                key={f.form}
                href={`/nilai/unduh-evaluasi?kegiatan=${aktif}&form=${f.form}`}
                className="badge bg-ink-100 text-ink-700 hover:bg-ink-200"
                title={`Unduh tabulasi ${f.label} (CSV)`}
              >
                <Download className="mr-1 h-3 w-3" /> {f.label}
              </Link>
            ))}
          </div>
        )}
      </form>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Peserta dinilai" value={finalScores.length} hint={`${participants.length} peserta diterima`} icon={BarChart3} tone="pmi" />
        <StatCard label="Lulus" value={passed.length} hint={`SMK ${finalScores[0]?.threshold ?? 76.57}`} icon={Award} tone="emerald" />
        <StatCard label="Rata-rata nilai akhir" value={formatNumber(avg, 2)} icon={TrendingUp} tone="sky" />
        <StatCard label="Remidi" value={finalScores.length - passed.length} hint="di bawah SMK" icon={Calculator} tone="amber" />
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <SectionCard title="Rata-rata per aspek" description="Seluruh catatan KAP kegiatan" className="lg:col-span-2">
          <div className="space-y-4">
            {(["pengetahuan", "sikap", "keterampilan"] as const).map((aspect) => {
              const value = aspectAvg(aspect);
              return (
                <div key={aspect}>
                  <div className="mb-1.5 flex items-center justify-between text-sm">
                    <span className="font-medium capitalize text-ink-700">{aspect}</span>
                    <span className="text-ink-500">
                      bobot {(SCORE_WEIGHTS[aspect === "pengetahuan" ? "knowledge" : aspect === "sikap" ? "attitude" : "skill"] * 100)}% ·{" "}
                      <span className="font-semibold text-ink-900">{formatNumber(value, 2)}</span>
                    </span>
                  </div>
                  <ProgressBar
                    value={value}
                    tone={value >= 76 ? "emerald" : value >= 65 ? "amber" : "pmi"}
                  />
                </div>
              );
            })}
          </div>

          <div className="mt-6 grid grid-cols-5 gap-2 border-t border-ink-100 pt-4">
            {GRADE_RANGE.map((g) => (
              <div key={g.grade} className="rounded-lg bg-ink-50 p-2.5 text-center">
                <p className="text-lg font-bold text-ink-950">{gradeDist.find((d) => d.label === g.grade)?.value ?? 0}</p>
                <p className="text-[10px] font-semibold text-ink-600">Grade {g.grade}</p>
                <p className="text-[9px] text-ink-400">≥ {g.min}</p>
              </div>
            ))}
          </div>
        </SectionCard>

        <SectionCard title="Skala sikap" description="5 indikator perilaku">
          <ul className="space-y-3">
            {ATTITUDE_ITEMS.map((item) => {
              const v = attitudeAvg(item.key as "key");
              return (
                <li key={item.key}>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="text-ink-600">{item.label}</span>
                    <span className="font-semibold text-ink-900">{formatNumber(v, 1)}</span>
                  </div>
                  <ProgressBar value={v} tone="sky" />
                </li>
              );
            })}
          </ul>
          <p className="mt-4 rounded-lg bg-ink-50 p-2.5 text-[11px] text-ink-500">
            Diisi harian oleh pelatih berdasarkan observasi perilaku selama pelatihan.
          </p>
        </SectionCard>
      </div>

      <SectionCard
        title="Tabulasi nilai akhir"
        description="Diurutkan dari nilai tertinggi"
        bodyClassName="p-0"
      >
        {finalScores.length === 0 ? (
          <EmptyState
            icon={Award}
            title="Belum ada nilai akhir"
            description="Masukkan nilai KAP lalu tekan Hitung nilai akhir."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px]">
              <thead className="border-b border-ink-100 bg-ink-50">
                <tr>
                  <th className="th w-10">#</th>
                  <th className="th">Nama peserta</th>
                  <th className="th w-24 text-right">Pengetahuan 40%</th>
                  <th className="th w-24 text-right">Sikap 20%</th>
                  <th className="th w-24 text-right">Keterampilan 40%</th>
                  <th className="th w-28 text-right">Nilai akhir</th>
                  <th className="th w-16 text-center">Grade</th>
                  <th className="th w-24">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100">
                {[...finalScores]
                  .sort((a, b) => (b.final_score ?? 0) - (a.final_score ?? 0))
                  .map((s, i) => (
                    <tr key={s.id} className="hover:bg-ink-50/60">
                      <td className="td text-ink-400">{i + 1}</td>
                      <td className="td">
                        <p className="font-medium text-ink-900">{s.full_name}</p>
                        <p className="text-[11px] text-ink-400">{s.origin}</p>
                      </td>
                      <td className="td text-right tabular-nums">{formatNumber(s.knowledge_score, 2)}</td>
                      <td className="td text-right tabular-nums">{formatNumber(s.attitude_score, 2)}</td>
                      <td className="td text-right tabular-nums">{formatNumber(s.skill_score, 2)}</td>
                      <td className="td text-right">
                        <ScoreScale value={s.final_score ?? 0} />
                      </td>
                      <td className="td text-center">
                        <span className="badge bg-ink-100 font-bold text-ink-800">{s.grade}</span>
                      </td>
                      <td className="td">
                        <span
                          className={`badge ${
                            s.is_passed ? "bg-emerald-100 text-emerald-700" : "bg-pmi-100 text-pmi-700"
                          }`}
                        >
                          {s.is_passed ? "Lulus" : "Remidi"}
                        </span>
                        <span className="mt-1 block text-[10px] text-ink-400">
                          {formatDateShort(s.computed_at)}
                        </span>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        )}
      </SectionCard>
    </div>
  );
}
