import { Users } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { ROLE_BADGE, ROLE_LABEL } from "@/lib/constants";
import { formatDateShort, initials } from "@/lib/utils";
import { EmptyState, PageHeader, SectionCard } from "@/components/ui/page";
import { RoleSelect } from "./role-select";
import type { UserRole } from "@/lib/supabase/types";

export const metadata = { title: "Pengguna & Peran" };

export default async function PenggunaPage() {
  await requireAdmin();
  const { createClient } = await import("@/lib/supabase/server");
  const supabase = await createClient();

  const { data: profiles } = await supabase
    .from("v_profiles")
    .select("*")
    .order("created_at", { ascending: true });

  const list = profiles ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Pengaturan"
        title="Pengguna & Peran"
        description="Kelola akses pengguna: Administrator Markas, Verifikator Provinsi, Verifikator Badiklat Pusat, Pelatih, dan Peserta."
      />

      <SectionCard bodyClassName="p-0">
        {list.length === 0 ? (
          <EmptyState icon={Users} title="Belum ada pengguna" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px]">
              <thead className="border-b border-ink-100 bg-ink-50">
                <tr>
                  <th className="th">Pengguna</th>
                  <th className="th">Unit / Organisasi</th>
                  <th className="th">Peran</th>
                  <th className="th">Terdaftar</th>
                  <th className="th w-48">Ubah peran</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100">
                {list.map((p) => (
                  <tr key={p.id}>
                    <td className="td">
                      <div className="flex items-center gap-2.5">
                        <span className="grid h-8 w-8 place-items-center rounded-full bg-ink-100 text-[11px] font-semibold text-ink-600">
                          {initials(p.full_name)}
                        </span>
                        <div>
                          <p className="font-medium text-ink-900">{p.full_name}</p>
                          <p className="text-[11px] text-ink-400">{p.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="td text-xs">
                      <p>{p.unit_name ?? "—"}</p>
                      <p className="text-ink-400">{p.organization_name ?? ""}</p>
                    </td>
                    <td className="td">
                      <span className={`badge ${ROLE_BADGE[p.role as UserRole] ?? "bg-ink-100 text-ink-700"}`}>
                        {ROLE_LABEL[p.role as UserRole] ?? p.role ?? "Tanpa peran"}
                      </span>
                    </td>
                    <td className="td text-xs text-ink-500">{formatDateShort(p.created_at)}</td>
                    <td className="td">
                      <RoleSelect id={p.id} role={p.role as UserRole} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </SectionCard>

      <SectionCard title="Matriks hak akses" description="Ringkasan wewenang tiap peran">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-xs">
            <thead>
              <tr className="border-b border-ink-100">
                <th className="th text-left">Peran</th>
                <th className="th text-center">Kegiatan</th>
                <th className="th text-center">Peserta</th>
                <th className="th text-center">Nilai</th>
                <th className="th text-center">Sertifikat</th>
                <th className="th text-center">Verifikasi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ink-100">
              {[
                { role: "Administrator", v: ["kelola", "kelola", "kelola", "kelola", "—"] },
                { role: "Verifikator Provinsi", v: ["lihat", "lihat", "lihat", "lihat", "menilai"] },
                { role: "Verifikator Pusat", v: ["lihat", "lihat", "lihat", "lihat", "menilai"] },
                { role: "Pelatih", v: ["lihat", "input", "input", "—", "—"] },
                { role: "Peserta", v: ["lihat", "—", "lihat sendiri", "lihat sendiri", "—"] },
              ].map((r) => (
                <tr key={r.role}>
                  <td className="td font-medium">{r.role}</td>
                  {r.v.map((c, i) => (
                    <td key={i} className="td text-center">
                      <span
                        className={`badge ${
                          c === "—"
                            ? "bg-ink-100 text-ink-400"
                            : c === "lihat" || c.startsWith("lihat")
                              ? "bg-sky-50 text-sky-700"
                              : "bg-emerald-50 text-emerald-700"
                        }`}
                      >
                        {c}
                      </span>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </SectionCard>
    </div>
  );
}
