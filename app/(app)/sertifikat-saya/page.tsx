import Link from "next/link";
import { Award, ExternalLink, ShieldCheck } from "lucide-react";
import { getSession } from "@/lib/auth";
import { formatDate } from "@/lib/utils";
import { EmptyState, PageHeader, SectionCard } from "@/components/ui/page";

export const metadata = { title: "Sertifikat Saya" };

const STAGES = [
  { key: "draft", label: "Draft PMI Kota" },
  { key: "registered", label: "Register Provinsi" },
  { key: "approved", label: "Persetujuan Badiklat" },
  { key: "issued", label: "Sertifikat terbit" },
];

export default async function SertifikatSayaPage() {
  const { supabase, profile } = await getSession();

  const { data: regs } = await supabase
    .from("registrations")
    .select("id, reg_no, kegiatan(name, batch)")
    .eq("profile_id", profile.id);

  const ids = (regs ?? []).map((r) => r.id);
  const { data: certs } = ids.length
    ? await supabase.from("certificates").select("*").in("registration_id", ids)
    : { data: [] as never[] };

  const certRows = certs ?? [];
  const regMap = new Map((regs ?? []).map((r) => [r.id, r]));

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Peserta"
        title="Sertifikat Saya"
        description="Pantau status register sertifikat Anda — dari draft PMI Kota Cilegon hingga persetujuan Badiklat PMI Pusat."
      />

      {certRows.length === 0 ? (
        <SectionCard>
          <EmptyState
            icon={Award}
            title="Belum ada sertifikat"
            description="Sertifikat diterbitkan setelah Anda dinyatakan lulus Diklat dan dokumen register disetujui."
            action={
              <Link href="/kegiatan" className="btn-primary">
                Lihat kegiatan
              </Link>
            }
          />
        </SectionCard>
      ) : (
        <div className="space-y-5">
          {certRows.map((c) => {
            const r = regMap.get(c.registration_id) as unknown as
              | { reg_no: string | null; kegiatan: { name: string; batch: string } | null }
              | undefined;
            const stageIndex = STAGES.findIndex((s) => s.key === c.status);
            return (
              <div key={c.id} className="card card-pad">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wide text-pmi-600">
                      {r?.kegiatan?.batch ?? "Diklat"}
                    </p>
                    <h2 className="mt-1 text-base font-semibold text-ink-950">{r?.kegiatan?.name}</h2>
                    <p className="mt-0.5 text-xs text-ink-500">
                      No. registrasi {r?.reg_no} · PIN{" "}
                      <span className="font-mono">{c.pin_number ?? "—"}</span>
                    </p>
                  </div>
                  <span
                    className={`badge ${
                      c.status === "issued" ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700"
                    }`}
                  >
                    {STAGES.find((s) => s.key === c.status)?.label ?? c.status}
                  </span>
                </div>

                <ol className="mt-5 grid gap-2 sm:grid-cols-4">
                  {STAGES.map((s, i) => {
                    const done = i <= stageIndex;
                    return (
                      <li
                        key={s.key}
                        className={`rounded-lg border p-2.5 text-center text-[11px] ${
                          done
                            ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                            : "border-ink-100 bg-ink-50 text-ink-400"
                        }`}
                      >
                        <ShieldCheck className="mx-auto mb-1 h-4 w-4" />
                        {s.label}
                      </li>
                    );
                  })}
                </ol>

                <div className="mt-4 grid gap-3 text-xs sm:grid-cols-3">
                  <div className="rounded-lg bg-ink-50 p-2.5">
                    <p className="text-ink-400">Nomor sertifikat</p>
                    <p className="font-mono text-ink-800">{c.cert_number ?? "belum terbit"}</p>
                  </div>
                  <div className="rounded-lg bg-ink-50 p-2.5">
                    <p className="text-ink-400">Tanggal terbit</p>
                    <p className="text-ink-800">{formatDate(c.issued_date)}</p>
                  </div>
                  <div className="rounded-lg bg-ink-50 p-2.5">
                    <p className="text-ink-400">Ditandatangani</p>
                    <p className="text-ink-800">{c.signed_by ?? "—"}</p>
                  </div>
                </div>

                <Link
                  href={`/cek-sertifikat?pin=${c.pin_number ?? ""}`}
                  className="btn-secondary mt-4 w-full sm:w-auto"
                >
                  <ExternalLink className="h-4 w-4" /> Verifikasi publik
                </Link>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
