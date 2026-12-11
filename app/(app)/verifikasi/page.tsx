import Link from "next/link";
import { CheckCircle2, Clock, FileCheck2, MessageSquareWarning, ShieldCheck } from "lucide-react";
import { requireVerifier } from "@/lib/auth";
import { formatDate } from "@/lib/utils";
import { EmptyState, PageHeader, SectionCard, StatCard } from "@/components/ui/page";
import { ReviewForm } from "./review-form";

export const metadata = { title: "Verifikasi Register" };

export default async function VerifikasiPage() {
  const { supabase, profile } = await requireVerifier();

  const [{ data: subs }, { data: kegiatan }] = await Promise.all([
    supabase.from("register_submissions").select("*").order("created_at", { ascending: false }),
    supabase.from("kegiatan").select("id, name, batch"),
  ]);

  const kegiatanMap = new Map((kegiatan ?? []).map((k) => [k.id, k]));
  const list = subs ?? [];
  const waiting = list.filter((s) => s.status === "submitted" || s.status === "in_review");
  const approved = list.filter((s) => s.status === "approved");
  const revision = list.filter((s) => s.status === "revision");

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Sertifikasi"
        title="Verifikasi Register"
        description="Alur verifikasi berjenjang: PMI Kota Cilegon → PMI Provinsi Banten → Badiklat PMI Pusat. Setiap keputusan tercatat lengkap dengan catatan reviewer."
      >
        <span className="badge bg-pmi-50 text-pmi-700">
          <ShieldCheck className="h-3.5 w-3.5" /> Anda: {profile.role}
        </span>
      </PageHeader>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Menunggu" value={waiting.length} icon={Clock} tone="amber" />
        <StatCard label="Disetujui" value={approved.length} icon={CheckCircle2} tone="emerald" />
        <StatCard label="Revisi" value={revision.length} icon={MessageSquareWarning} tone="pmi" />
        <StatCard label="Total pengajuan" value={list.length} icon={FileCheck2} tone="sky" />
      </div>

      <SectionCard title="Daftar pengajuan register" description="Urut dari yang terbaru" bodyClassName="p-0">
        {list.length === 0 ? (
          <EmptyState
            icon={FileCheck2}
            title="Belum ada pengajuan register"
            description="Ajukan register setelah 24 dokumen lengkap terverifikasi."
            action={<Link href="/sertifikat" className="btn-primary">Buka sertifikasi</Link>}
          />
        ) : (
          <ul className="divide-y divide-ink-100">
            {list.map((s) => {
              const k = kegiatanMap.get(s.kegiatan_id);
              const snap = (s.checklist_snapshot as { checklist_code: string; status: string }[] | null) ?? [];
              const verified = snap.filter((d) => d.status === "verified").length;
              return (
                <li key={s.id} className="px-5 py-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-ink-950">{k?.name ?? "Kegiatan"}</p>
                      <p className="mt-0.5 text-xs text-ink-500">
                        <span className="font-mono">{s.submission_no}</span> · ke{" "}
                        {s.submitted_to === "provinsi" ? "PMI Provinsi Banten" : "Badiklat Pusat"} ·{" "}
                        {formatDate(s.created_at)}
                      </p>
                      <p className="mt-1 text-[11px] text-ink-400">
                        {verified}/{snap.length || 24} dokumen terverifikasi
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
                  </div>

                  {s.review_notes && (
                    <p className="mt-3 rounded-lg bg-ink-50 px-3 py-2 text-xs text-ink-600">
                      Catatan reviewer: {s.review_notes}
                    </p>
                  )}

                  {(s.status === "submitted" || s.status === "in_review") && (
                    <ReviewForm id={s.id} />
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </SectionCard>
    </div>
  );
}
