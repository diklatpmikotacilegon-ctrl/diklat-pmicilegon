import { Award, Mail, Phone, UserSquare2 } from "lucide-react";
import { isAdminRole, requireStaff } from "@/lib/auth";
import { initials } from "@/lib/utils";
import { EmptyState, PageHeader, SectionCard, StatCard } from "@/components/ui/page";
import { FormPelatih } from "./form-pelatih";

export const metadata = { title: "Pelatih" };

export default async function PelatihPage() {
  const { profile, supabase } = await requireStaff();
  const admin = isAdminRole(profile.role);

  const [{ data: trainers }, { data: assignments }, { data: sessions }] = await Promise.all([
    supabase.from("trainers").select("*").order("full_name"),
    supabase.from("kegiatan_trainers").select("trainer_id, role, kegiatan_id"),
    supabase.from("sessions").select("trainer_id, jpl"),
  ]);

  const list = trainers ?? [];
  const asg = assignments ?? [];
  const jplByTrainer = new Map<string, number>();
  (sessions ?? []).forEach((s) => {
    if (s.trainer_id) jplByTrainer.set(s.trainer_id, (jplByTrainer.get(s.trainer_id) ?? 0) + s.jpl);
  });

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Operasional"
        title="Pelatih & Fasilitator"
        description="Basis data pelatih PMI Kota Cilegon, Provinsi Banten, dan Badiklat Pusat beserta bidang keahlian dan sertifikasi."
      >
        {admin && <FormPelatih baru />}
      </PageHeader>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total pelatih" value={list.length} icon={UserSquare2} tone="pmi" />
        <StatCard label="Aktif" value={list.filter((t) => t.is_active).length} icon={Award} tone="emerald" />
        <StatCard label="Penugasan" value={asg.length} hint="di seluruh kegiatan" icon={UserSquare2} tone="sky" />
        <StatCard
          label="Total JPL mengajar"
          value={[...jplByTrainer.values()].reduce((a, b) => a + b, 0)}
          icon={Award}
          tone="amber"
        />
      </div>

      {list.length === 0 ? (
        <SectionCard>
          <EmptyState icon={UserSquare2} title="Belum ada data pelatih" />
        </SectionCard>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {list.map((t) => {
            const tugas = asg.filter((a) => a.trainer_id === t.id);
            return (
              <div key={t.id} className="card card-pad">
                <div className="flex items-start gap-3">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-pmi-100 text-sm font-bold text-pmi-700">
                    {initials(t.full_name)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold leading-snug text-ink-950">{t.full_name}</p>
                    <p className="text-[11px] text-ink-500">{t.organization}</p>
                    {t.certification && (
                      <span className="badge mt-1.5 bg-emerald-50 text-[10px] text-emerald-700">
                        {t.certification}
                      </span>
                    )}
                  </div>
                </div>

                {t.expertise && t.expertise.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1">
                    {t.expertise.map((e) => (
                      <span key={e} className="rounded bg-ink-100 px-1.5 py-0.5 text-[10px] text-ink-600">
                        {e}
                      </span>
                    ))}
                  </div>
                )}

                <dl className="mt-3 space-y-1.5 border-t border-ink-100 pt-3 text-xs text-ink-500">
                  <div className="flex items-center gap-1.5">
                    <Phone className="h-3.5 w-3.5" /> {t.phone ?? "—"}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Mail className="h-3.5 w-3.5" /> <span className="truncate">{t.email ?? "—"}</span>
                  </div>
                </dl>

                <div className="mt-3 flex items-center justify-between rounded-lg bg-ink-50 px-3 py-2 text-[11px]">
                  <span className="text-ink-500">{tugas.length} penugasan</span>
                  <span className="font-semibold text-ink-800">
                    {jplByTrainer.get(t.id) ?? 0} JPL terjadwal
                  </span>
                </div>

                {admin && <FormPelatih pelatih={t} bolehHapus />}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
