import { FileCheck2, FileText, FolderCheck, Upload } from "lucide-react";
import { requireStaff } from "@/lib/auth";
import { CHECKLIST_24, CHECKLIST_CATEGORY_LABEL } from "@/lib/constants";
import { percent } from "@/lib/utils";
import { PageHeader, ProgressBar, SectionCard, StatCard } from "@/components/ui/page";
import { DocStatusButton } from "./doc-status-button";
import { DocUpload } from "./doc-upload";

export const metadata = { title: "Kelengkapan Dokumen" };

const STATUS_META = {
  missing: { label: "Belum ada", badge: "bg-ink-100 text-ink-600" },
  uploaded: { label: "Diunggah", badge: "bg-sky-100 text-sky-700" },
  verified: { label: "Terverifikasi", badge: "bg-emerald-100 text-emerald-700" },
  rejected: { label: "Ditolak", badge: "bg-red-100 text-red-700" },
} as const;

export default async function DokumenPage({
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

  const { data: docs } = aktif
    ? await supabase.from("compliance_documents").select("*").eq("kegiatan_id", aktif)
    : { data: [] as never[] };

  const statusByCode = new Map((docs ?? []).map((d) => [d.checklist_code, d]));
  const verified = CHECKLIST_24.filter((c) => statusByCode.get(c.code)?.status === "verified").length;
  const uploaded = CHECKLIST_24.filter((c) => statusByCode.get(c.code)?.status === "uploaded").length;
  const missing = CHECKLIST_24.filter(
    (c) => !statusByCode.get(c.code) || statusByCode.get(c.code)?.status === "missing"
  ).length;

  const categories = ["adm", "laporan", "nilai", "sertifikasi"] as const;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Sertifikasi"
        title="Kelengkapan Dokumen Register"
        description="24 dokumen wajib sesuai Surat Pengantar Register & Kelengkapan Dokument. Dokumen terverifikasi menjadi syarat penerbitan register PMI Provinsi dan Badiklat Pusat."
      />

      <form className="flex flex-wrap items-end gap-3 rounded-xl border border-ink-200 bg-white p-4">
        <div className="min-w-[280px] flex-1">
          <label className="label" htmlFor="kegiatan">Kegiatan</label>
          <select id="kegiatan" name="kegiatan" defaultValue={aktif} className="input">
            {(kegiatan ?? []).map((k) => (
              <option key={k.id} value={k.id}>{k.name} — {k.batch}</option>
            ))}
          </select>
        </div>
        <button className="btn-secondary" type="submit">Tampilkan</button>
      </form>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total dokumen" value={24} hint="checklist standar PMI" icon={FolderCheck} tone="pmi" />
        <StatCard label="Terverifikasi" value={verified} hint={`${percent(verified, 24)}% lengkap`} icon={FileCheck2} tone="emerald" />
        <StatCard label="Sudah diunggah" value={uploaded} hint="menunggu verifikasi" icon={Upload} tone="sky" />
        <StatCard label="Belum ada" value={missing} hint="wajib dilengkapi" icon={FileText} tone="amber" />
      </div>

      <SectionCard title="Progres kelengkapan" description="Kesiapan pengajuan register">
        <div className="flex items-center gap-4">
          <ProgressBar value={percent(verified, 24)} tone="emerald" className="h-3 flex-1" />
          <span className="text-sm font-semibold text-ink-900">{verified}/24</span>
        </div>
      </SectionCard>

      <div className="grid gap-5 lg:grid-cols-2">
        {categories.map((cat) => {
          const items = CHECKLIST_24.filter((c) => c.category === cat);
          const ok = items.filter((c) => statusByCode.get(c.code)?.status === "verified").length;
          return (
            <SectionCard
              key={cat}
              title={CHECKLIST_CATEGORY_LABEL[cat]}
              description={`${ok}/${items.length} terverifikasi`}
              bodyClassName="p-0"
            >
              <ul className="divide-y divide-ink-100">
                {items.map((c) => {
                  const rec = statusByCode.get(c.code);
                  const meta = STATUS_META[rec?.status as keyof typeof STATUS_META] ?? STATUS_META.missing;
                  return (
                    <li key={c.code} className="flex items-center justify-between gap-3 px-5 py-3">
                      <div className="flex min-w-0 items-start gap-3">
                        <span className="mt-0.5 font-mono text-[10px] text-ink-400">{c.code}</span>
                        <p className="min-w-0 text-sm text-ink-800">{c.name}</p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <span className={`badge ${meta.badge}`}>{meta.label}</span>
                        {aktif && (
                          <>
                            <DocUpload
                              kegiatanId={aktif}
                              code={c.code}
                              doc={{
                                file_name: rec?.file_name ?? null,
                                file_size: rec?.file_size ?? null,
                                status: rec?.status ?? "missing",
                              }}
                            />
                            <DocStatusButton kegiatanId={aktif} code={c.code} status={rec?.status ?? "missing"} />
                          </>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </SectionCard>
          );
        })}
      </div>
    </div>
  );
}
