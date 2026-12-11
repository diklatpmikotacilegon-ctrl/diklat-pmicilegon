import { Award, BookOpen, CheckCircle2, XCircle } from "lucide-react";
import { getSession } from "@/lib/auth";
import { ATTITUDE_ITEMS, GRADE_RANGE, SCORE_WEIGHTS } from "@/lib/constants";
import { formatDate, formatNumber, gradeOf, percent } from "@/lib/utils";
import { EmptyState, PageHeader, ProgressBar, SectionCard, StatCard } from "@/components/ui/page";

export const metadata = { title: "Nilai Saya" };

export default async function NilaiSayaPage() {
  const { supabase, profile } = await getSession();

  const { data: regs } = await supabase
    .from("registrations")
    .select("*, kegiatan(name, batch, start_date)")
    .eq("profile_id", profile.id)
    .order("created_at", { ascending: false });

  const reg = (regs ?? [])[0];

  if (!reg) {
    return (
      <div className="space-y-6">
        <PageHeader eyebrow="Peserta" title="Nilai Saya" />
        <SectionCard>
          <EmptyState
            icon={BookOpen}
            title="Belum ada data nilai"
            description="Nilai akan tampil setelah Anda terdaftar dan dinilai pada kegiatan Diklat."
          />
        </SectionCard>
      </div>
    );
  }

  const k = (reg as unknown as { kegiatan: { name: string; batch: string; start_date: string } | null }).kegiatan;

  const [{ data: final }, { data: kap }, { data: attitude }, { data: tests }, { data: attend }, { data: cert }] =
    await Promise.all([
      supabase.from("final_assessments").select("*").eq("registration_id", reg.id).maybeSingle(),
      supabase.from("kap_records").select("*").eq("registration_id", reg.id),
      supabase.from("attitude_scores").select("*").eq("registration_id", reg.id),
      supabase.from("test_results").select("*").eq("registration_id", reg.id),
      supabase.from("attendance").select("status").eq("registration_id", reg.id),
      supabase.from("certificates").select("*").eq("registration_id", reg.id).maybeSingle(),
    ]);

  const kapRows = kap ?? [];
  const aspect = (a: string) => {
    const rows = kapRows.filter((r) => r.aspect === a);
    return rows.length ? rows.reduce((x, r) => x + r.score, 0) / rows.length : 0;
  };
  const attitudeRows = attitude ?? [];
  const hadir = (attend ?? []).filter((a) => a.status === "hadir").length;
  const pre = (tests ?? []).find((t) => t.kind === "pretest");
  const post = (tests ?? []).find((t) => t.kind === "posttest");

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Peserta"
        title="Nilai Saya"
        description={`${k?.name ?? "Kegiatan"} · ${k?.batch ?? ""} · ${formatDate(k?.start_date)}`}
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Nilai akhir"
          value={final?.final_score ? formatNumber(final.final_score, 2) : "—"}
          hint={final ? `Grade ${gradeOf(final.final_score ?? 0)}` : "belum dinilai"}
          icon={Award}
          tone="pmi"
        />
        <StatCard
          label="Status kelulusan"
          value={final ? (final.is_passed ? "Lulus" : "Remidi") : "—"}
          hint={final ? `SMK ${final.threshold}` : ""}
          icon={final?.is_passed ? CheckCircle2 : XCircle}
          tone={final?.is_passed ? "emerald" : "amber"}
        />
        <StatCard label="Kehadiran" value={`${hadir} hari`} hint={`${percent(hadir, 5)}% sesi`} icon={CheckCircle2} tone="sky" />
        <StatCard
          label="Peningkatan tes"
          value={pre && post ? `+${formatNumber((post.score ?? 0) - (pre.score ?? 0), 1)}` : "—"}
          hint={pre && post ? `${formatNumber(pre.score, 1)} → ${formatNumber(post.score, 1)}` : "belum ada tes"}
          icon={Award}
          tone="emerald"
        />
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <SectionCard title="Komponen nilai KAP" description="Bobot 40% / 20% / 40%" className="lg:col-span-2">
          <ul className="space-y-4">
            {[
              { key: "pengetahuan", label: "Pengetahuan", weight: SCORE_WEIGHTS.knowledge, value: aspect("pengetahuan") },
              { key: "sikap", label: "Sikap", weight: SCORE_WEIGHTS.attitude, value: aspect("sikap") },
              { key: "keterampilan", label: "Keterampilan", weight: SCORE_WEIGHTS.skill, value: aspect("keterampilan") },
            ].map((c) => (
              <li key={c.key}>
                <div className="mb-1 flex items-center justify-between text-sm">
                  <span className="text-ink-700">
                    {c.label} <span className="text-xs text-ink-400">({c.weight * 100}%)</span>
                  </span>
                  <span className="font-semibold text-ink-900">{formatNumber(c.value, 2)}</span>
                </div>
                <ProgressBar value={c.value} tone={c.value >= 76 ? "emerald" : "amber"} />
              </li>
            ))}
          </ul>

          <div className="mt-5 grid grid-cols-5 gap-2 border-t border-ink-100 pt-4">
            {GRADE_RANGE.map((g) => (
              <div
                key={g.grade}
                className={`rounded-lg p-2 text-center ${
                  gradeOf(final?.final_score ?? 0) === g.grade ? "bg-pmi-600 text-white" : "bg-ink-50 text-ink-600"
                }`}
              >
                <p className="text-sm font-bold">{g.grade}</p>
                <p className="text-[9px]">≥ {g.min}</p>
              </div>
            ))}
          </div>
        </SectionCard>

        <SectionCard title="Sertifikat" description="Status penerbitan">
          {cert ? (
            <div className="space-y-3">
              <div className="rounded-lg bg-ink-50 p-3">
                <p className="text-[11px] text-ink-500">PIN</p>
                <p className="font-mono text-sm font-semibold text-ink-900">{cert.pin_number}</p>
              </div>
              <div className="rounded-lg bg-ink-50 p-3">
                <p className="text-[11px] text-ink-500">Nomor sertifikat</p>
                <p className="font-mono text-sm text-ink-900">{cert.cert_number ?? "belum terbit"}</p>
              </div>
              <span
                className={`badge ${
                  cert.status === "issued" ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700"
                }`}
              >
                {cert.status === "issued" ? "Terbit" : "Dalam proses"}
              </span>
            </div>
          ) : (
            <p className="text-sm text-ink-500">Sertifikat diterbitkan setelah dinyatakan lulus dan register disetujui PMI Provinsi.</p>
          )}
        </SectionCard>
      </div>

      <SectionCard title="Nilai sikap harian" description="Observasi 5 indikator perilaku">
        {attitudeRows.length === 0 ? (
          <p className="text-sm text-ink-500">Belum ada catatan sikap.</p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-5">
            {ATTITUDE_ITEMS.map((item) => {
              const v =
                attitudeRows.reduce((a, r) => a + Number(r[item.key as keyof typeof attitudeRows[0]] ?? 0), 0) /
                attitudeRows.length;
              return (
                <li key={item.key} className="rounded-lg border border-ink-100 p-3 text-center">
                  <p className="text-lg font-bold text-ink-950">{formatNumber(v, 1)}</p>
                  <p className="text-[11px] text-ink-500">{item.label}</p>
                </li>
              );
            })}
          </ul>
        )}
      </SectionCard>
    </div>
  );
}
