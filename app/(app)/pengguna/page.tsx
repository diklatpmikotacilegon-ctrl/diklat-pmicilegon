import { AlertTriangle, Users } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { ROLE_BADGE, ROLE_LABEL } from "@/lib/constants";
import { formatDateTimeWib, formatDateShort, initials } from "@/lib/utils";
import { EmptyState, PageHeader, SectionCard } from "@/components/ui/page";
import { RoleSelect } from "./role-select";
import { PanelOperator } from "./panel-operator";
import type { UserRole } from "@/lib/supabase/types";

export const metadata = { title: "Pengguna & Peran" };

export default async function PenggunaPage() {
  await requireAdmin();
  const { createClient } = await import("@/lib/supabase/server");
  const supabase = await createClient();

  const [{ data: profiles }, { data: operator }, { data: units }] = await Promise.all([
    supabase.from("v_profiles").select("*").order("created_at", { ascending: true }),
    supabase
      .from("v_operator_unit")
      .select("*")
      .order("full_name", { ascending: true }),
    supabase.from("units").select("id, name, code").eq("is_active", true).order("name"),
  ]);

  const list = profiles ?? [];
  // View operator mungkin belum ada pada basis data yang belum menjalankan
  // migrasi 0016. Jangan sampai halaman Pengguna ikut gagal karena itu:
  // panel operator ditampilkan kosong dengan pesan yang bisa ditindaklanjuti.
  const daftarOperator = (operator ?? []) as {
    id: string;
    full_name: string;
    email: string | null;
    phone: string | null;
    unit_id: string | null;
    unit_name: string | null;
    is_active: boolean;
    jumlah_kegiatan: number | null;
  }[];

  // Galat render terakhir, dicatat oleh error boundary lewat lib/galat.ts.
  // Tanpa panel ini catatan tersebut hanya bisa dibaca lewat SQL, padahal
  // justru admin yang perlu tahu halaman mana yang sedang bermasalah.
  const { data: galatRows } = await supabase
    .from("audit_logs")
    .select("id, entity_id, detail, created_at")
    .eq("action", "error.render")
    .order("created_at", { ascending: false })
    .limit(20);

  const galat = (galatRows ?? []).map((g) => {
    const d = (g.detail ?? {}) as { pesan?: string; halaman?: string; jejak?: string };
    return {
      id: g.id,
      digest: g.entity_id,
      halaman: d.halaman ?? "—",
      pesan: d.pesan ?? "(tanpa pesan)",
      jejak: d.jejak ?? null,
      waktu: g.created_at,
    };
  });

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Pengaturan"
        title="Pengguna & Peran"
        description="Kelola akses pengguna: Administrator Markas, Verifikator Provinsi, Verifikator Badiklat Pusat, Pelatih, Operator Unit, dan Peserta."
      />

      <PanelOperator operator={daftarOperator} units={units ?? []} />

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
                      <RoleSelect
                        id={p.id}
                        role={p.role as UserRole}
                        unitId={p.unit_id}
                        units={units ?? []}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </SectionCard>

      <p className="text-xs text-ink-400">
        Perubahan peran langsung berlaku pada permintaan berikutnya. Peran <strong>Operator Unit</strong>
        {" "}memerlukan unit penyelenggara; tanpa unit, akun tidak dapat mengelola kegiatan apa pun.
      </p>

      <SectionCard
        title="Galat halaman terakhir"
        description="Dicatat otomatis saat sebuah halaman gagal dimuat. Berguna untuk melaporkan gangguan tanpa perlu membuka log server."
        bodyClassName="p-0"
      >
        {galat.length === 0 ? (
          <EmptyState
            icon={AlertTriangle}
            title="Tidak ada galat tercatat"
            description="Sejak pencatatan diaktifkan, belum ada halaman yang gagal dirender."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px]">
              <thead className="border-b border-ink-100 bg-ink-50">
                <tr>
                  <th className="th">Waktu</th>
                  <th className="th">Halaman</th>
                  <th className="th">Kode</th>
                  <th className="th">Pesan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100">
                {galat.map((g) => (
                  <tr key={g.id}>
                    <td className="td whitespace-nowrap text-xs text-ink-500">{formatDateTimeWib(g.waktu)}</td>
                    <td className="td whitespace-nowrap font-mono text-xs">{g.halaman}</td>
                    <td className="td whitespace-nowrap font-mono text-xs text-ink-400">{g.digest}</td>
                    <td className="td">
                      <p className="max-w-[420px] break-words text-xs text-ink-700">{g.pesan}</p>
                      {g.jejak && (
                        <details className="mt-1">
                          <summary className="cursor-pointer text-[11px] text-sky-700">Jejak teknis</summary>
                          <pre className="mt-1 max-h-56 overflow-auto whitespace-pre-wrap break-words rounded bg-ink-50 p-2 font-mono text-[10px] leading-relaxed text-ink-600">
                            {g.jejak}
                          </pre>
                        </details>
                      )}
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
                { role: "Operator Unit", v: ["kelola miliknya", "kelola miliknya", "kelola miliknya", "—", "—"] },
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
