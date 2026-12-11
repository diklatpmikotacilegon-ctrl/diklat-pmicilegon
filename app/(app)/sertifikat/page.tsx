import Link from "next/link";
import { Award, BadgeCheck, FileCheck2, Printer, Send } from "lucide-react";
import { isAdminRole, requireVerifier } from "@/lib/auth";
import { formatDate, formatNumber } from "@/lib/utils";
import { EmptyState, PageHeader, SectionCard, StatCard } from "@/components/ui/page";
import { IssueButton, SubmitRegisterForm } from "./sertifikat-tools";

export const metadata = { title: "Sertifikat & Register" };

const CERT_STATUS: Record<string, { label: string; badge: string }> = {
  draft: { label: "Draft", badge: "bg-ink-100 text-ink-600" },
  registered: { label: "Terdaftar", badge: "bg-sky-100 text-sky-700" },
  approved: { label: "Disetujui", badge: "bg-indigo-100 text-indigo-700" },
  issued: { label: "Terbit", badge: "bg-emerald-100 text-emerald-700" },
  revoked: { label: "Dicabut", badge: "bg-red-100 text-red-700" },
};

export default async function SertifikatPage({
  searchParams,
}: {
  searchParams: Promise<{ kegiatan?: string }>;
}) {
  const { kegiatan: selected } = await searchParams;
  const { supabase, profile } = await requireVerifier();

  const { data: kegiatan } = await supabase
    .from("kegiatan")
    .select("id, name, batch, status, start_date")
    .order("start_date", { ascending: false });

  const aktif = selected ?? kegiatan?.[0]?.id;

  const [{ data: certs }, { data: scores }, { data: subs }, { data: docs }] = await Promise.all([
    aktif ? supabase.from("certificates").select("*").eq("kegiatan_id", aktif) : Promise.resolve({ data: [] as never[] }),
    aktif ? supabase.from("v_final_scores").select("*").eq("kegiatan_id", aktif) : Promise.resolve({ data: [] as never[] }),
    aktif
      ? supabase.from("register_submissions").select("*").eq("kegiatan_id", aktif).order("created_at", { ascending: false })
      : Promise.resolve({ data: [] as never[] }),
    aktif ? supabase.from("compliance_documents").select("status").eq("kegiatan_id", aktif) : Promise.resolve({ data: [] as never[] }),
  ]);

  const certRows = certs ?? [];
  const certMap = new Map(certRows.map((c) => [c.registration_id, c]));
  const passed = (scores ?? []).filter((s) => s.is_passed);

  const issued = certRows.filter((c) => c.status === "issued").length;
  const missingDocs = (docs ?? []).filter((d) => d.status === "missing").length;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Sertifikasi"
        title="Sertifikat & Register"
        description="Terbitkan sertifikat, susun nomor register, dan ajukan ke PMI Provinsi Banten lalu Badiklat PMI Pusat."
      >
        {aktif && isAdminRole(profile.role) && (
          <IssueButton kegiatanId={aktif} disabled={missingDocs > 0} />
        )}
      </PageHeader>

      <form className="flex flex-wrap items-end gap-3 rounded-xl border border-ink-200 bg-white p-4">
        <div className="min-w-[260px] flex-1">
          <label className="label" htmlFor="kegiatan">Kegiatan</label>
          <select id="kegiatan" name="kegiatan" defaultValue={aktif} className="input">
            {(kegiatan ?? []).map((k) => (
              <option key={k.id} value={k.id}>{k.name} — {k.batch}</option>
            ))}
          </select>
        </div>
        <button className="btn-secondary" type="submit">Tampilkan</button>
        <Link href="/verifikasi" className="btn-ghost text-xs">
          <FileCheck2 className="h-4 w-4" /> Halaman verifikasi
        </Link>
      </form>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Peserta lulus" value={passed.length} hint="memenuhi SMK" icon={Award} tone="emerald" />
        <StatCard label="Sertifikat terbit" value={issued} hint={`${certRows.length} draft`} icon={BadgeCheck} tone="pmi" />
        <StatCard label="Pengajuan register" value={(subs ?? []).length} hint="ke Provinsi / Pusat" icon={Send} tone="sky" />
        <StatCard label="Dokumen kurang" value={missingDocs} hint="wajib sebelum register" icon={FileCheck2} tone="amber" />
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <SectionCard title="Pengajuan register" description="Berkas untuk PMI Provinsi Banten" className="lg:col-span-2" bodyClassName="p-0">
          {(subs ?? []).length === 0 ? (
            <EmptyState icon={Send} title="Belum ada pengajuan" description="Lengkapi 24 dokumen lalu ajukan register." />
          ) : (
            <ul className="divide-y divide-ink-100">
              {(subs ?? []).map((s) => (
                <li key={s.id} className="flex items-center justify-between gap-3 px-5 py-3.5">
                  <div>
                    <p className="font-mono text-xs text-ink-700">{s.submission_no}</p>
                    <p className="text-[11px] text-ink-400">
                      Tujuan: PMI {s.submitted_to === "provinsi" ? "Provinsi Banten" : "Badiklat Pusat"} ·{" "}
                      {formatDate(s.created_at)}
                    </p>
                  </div>
                  <span
                    className={`badge ${
                      s.status === "approved"
                        ? "bg-emerald-100 text-emerald-700"
                        : s.status === "rejected"
                          ? "bg-red-100 text-red-700"
                          : s.status === "revision"
                            ? "bg-amber-100 text-amber-700"
                            : "bg-sky-100 text-sky-700"
                    }`}
                  >
                    {s.status}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>

        <SectionCard title="Ajukan register" description="Pastikan dokumen lengkap">
          {!isAdminRole(profile.role) ? (
            <p className="text-sm text-ink-500">
              Pengajuan register dilakukan oleh administrator PMI Kota Cilegon.
            </p>
          ) : aktif ? (
            <SubmitRegisterForm kegiatanId={aktif} missingDocs={missingDocs} />
          ) : (
            <p className="text-sm text-ink-500">Pilih kegiatan terlebih dahulu.</p>
          )}
        </SectionCard>
      </div>

      <SectionCard title="Daftar sertifikat" description="PIN, nomor sertifikat, dan status" bodyClassName="p-0">
        {(scores ?? []).length === 0 ? (
          <EmptyState icon={Award} title="Belum ada peserta dinilai" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[880px]">
              <thead className="border-b border-ink-100 bg-ink-50">
                <tr>
                  <th className="th w-10">#</th>
                  <th className="th">Peserta</th>
                  <th className="th w-40">PIN</th>
                  <th className="th w-48">No. Sertifikat</th>
                  <th className="th w-20 text-right">Nilai</th>
                  <th className="th w-24">Status</th>
                  <th className="th w-20 text-right">Cetak</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100">
                {[...passed]
                  .sort((a, b) => (b.final_score ?? 0) - (a.final_score ?? 0))
                  .map((s, i) => {
                    const c = certMap.get(s.registration_id);
                    const cs = CERT_STATUS[c?.status ?? "draft"];
                    return (
                      <tr key={s.id}>
                        <td className="td text-ink-400">{i + 1}</td>
                        <td className="td">
                          <p className="font-medium text-ink-900">{s.full_name}</p>
                          <p className="text-[11px] text-ink-400">{s.origin}</p>
                        </td>
                        <td className="td font-mono text-xs">{c?.pin_number ?? "—"}</td>
                        <td className="td font-mono text-xs">{c?.cert_number ?? "belum diterbitkan"}</td>
                        <td className="td text-right tabular-nums">{formatNumber(s.final_score, 2)}</td>
                        <td className="td"><span className={`badge ${cs.badge}`}>{cs.label}</span></td>
                        <td className="td text-right">
                          {c ? (
                            <Link
                              href={`/sertifikat/cetak/${c.id}`}
                              className="btn-ghost !px-2 !py-1 text-xs"
                              title="Pratinjau & cetak sertifikat"
                            >
                              <Printer className="h-3.5 w-3.5" />
                            </Link>
                          ) : (
                            <span className="text-[11px] text-ink-300">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        )}
      </SectionCard>
    </div>
  );
}
