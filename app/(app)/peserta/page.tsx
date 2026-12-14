import Link from "next/link";
import { Search, UserCheck, UserX, Users, Clock } from "lucide-react";
import { isAdminRole, requireStaff } from "@/lib/auth";
import { registrationStatus } from "@/lib/constants";
import { formatDateShort, initials } from "@/lib/utils";
import { EmptyState, PageHeader, SectionCard, StatCard } from "@/components/ui/page";
import { Tabs } from "@/components/ui/tabs";
import { StatusSelect } from "./status-select";
import { SelectionDialog } from "./selection-dialog";
import { PesertaManager } from "../kegiatan/[id]/peserta-manager";
import { TambahPesertaDialog } from "./tambah-peserta-dialog";

export const metadata = { title: "Peserta & Seleksi" };

export default async function PesertaPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; q?: string }>;
}) {
  const { tab = "semua", q = "" } = await searchParams;
  const { profile, supabase } = await requireStaff();
  const admin = isAdminRole(profile.role);

  const [{ data: regs }, { data: kegiatan }, { data: selections }] = await Promise.all([
    supabase.from("registrations").select("*").order("created_at", { ascending: false }),
    supabase.from("kegiatan").select("id, name, batch"),
    supabase.from("selection_assessments").select("*"),
  ]);

  const list = regs ?? [];
  const kegiatanMap = new Map((kegiatan ?? []).map((k) => [k.id, k]));
  const selMap = new Map((selections ?? []).map((s) => [s.registration_id, s]));

  const counts = {
    semua: list.length,
    submitted: list.filter((r) => r.status === "submitted").length,
    verified: list.filter((r) => r.status === "verified").length,
    accepted: list.filter((r) => r.status === "accepted").length,
    rejected: list.filter((r) => r.status === "rejected").length,
  };

  let filtered = tab === "semua" ? list : list.filter((r) => r.status === tab);
  if (q) {
    const key = q.toLowerCase();
    filtered = filtered.filter(
      (r) =>
        r.full_name.toLowerCase().includes(key) ||
        (r.email ?? "").toLowerCase().includes(key) ||
        (r.reg_no ?? "").toLowerCase().includes(key) ||
        (r.origin ?? "").toLowerCase().includes(key)
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Operasional"
        title="Peserta & Seleksi"
        description="Verifikasi berkas pendaftar, catat hasil seleksi administrasi, wawancara, kesehatan, dan fisik."
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total pendaftar" value={counts.semua} icon={Users} tone="pmi" />
        <StatCard label="Menunggu verifikasi" value={counts.submitted} icon={Clock} tone="amber" />
        <StatCard label="Terverifikasi" value={counts.verified} icon={UserCheck} tone="sky" />
        <StatCard label="Diterima" value={counts.accepted} icon={UserCheck} tone="emerald" />
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Tabs
          basePath="/peserta"
          current={tab}
          items={[
            { value: "semua", label: "Semua", count: counts.semua },
            { value: "submitted", label: "Menunggu", count: counts.submitted },
            { value: "verified", label: "Terverifikasi", count: counts.verified },
            { value: "accepted", label: "Diterima", count: counts.accepted },
            { value: "rejected", label: "Ditolak", count: counts.rejected },
          ]}
        />
        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
        <form className="relative w-full sm:w-72">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
          <input name="q" defaultValue={q} placeholder="Cari nama / no. registrasi" className="input pl-9" />
          <input type="hidden" name="tab" value={tab} />
        </form>
        {admin && <TambahPesertaDialog kegiatan={kegiatan ?? []} />}
        </div>
      </div>

      <SectionCard bodyClassName="p-0">
        {filtered.length === 0 ? (
          <EmptyState icon={UserX} title="Tidak ada peserta" description="Ubah kata kunci atau filter status." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px]">
              <thead className="border-b border-ink-100 bg-ink-50">
                <tr>
                  <th className="th">Peserta</th>
                  <th className="th">Kegiatan</th>
                  <th className="th">Asal / Institusi</th>
                  <th className="th">Seleksi</th>
                  <th className="th">Status</th>
                  <th className="th w-56">Tindakan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100">
                {filtered.map((r) => {
                  const k = kegiatanMap.get(r.kegiatan_id);
                  const sel = selMap.get(r.id);
                  const rs = registrationStatus(r.status);
                  return (
                    <tr key={r.id} className="hover:bg-ink-50/60">
                      <td className="td">
                        <div className="flex items-center gap-2.5">
                          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-pmi-100 text-[11px] font-semibold text-pmi-700">
                            {initials(r.full_name)}
                          </span>
                          <div className="min-w-0">
                            <p className="font-medium text-ink-900">{r.full_name}</p>
                            <p className="truncate text-[11px] text-ink-400">
                              {r.reg_no} · {r.email}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="td text-xs">
                        <p className="max-w-[200px] truncate text-ink-700">{k?.name ?? "—"}</p>
                        <p className="text-ink-400">{k?.batch}</p>
                      </td>
                      <td className="td text-xs">
                        <p>{r.origin}</p>
                        <p className="text-ink-400">{r.institution}</p>
                      </td>
                      <td className="td text-xs">
                        {sel ? (
                          <span
                            className={`badge ${
                              sel.final_status === "lulus"
                                ? "bg-emerald-100 text-emerald-700"
                                : sel.final_status === "cadangan"
                                  ? "bg-amber-100 text-amber-700"
                                  : "bg-pmi-100 text-pmi-700"
                            }`}
                          >
                            {sel.final_status ?? "—"}
                          </span>
                        ) : (
                          <span className="text-ink-400">belum dinilai</span>
                        )}
                        <span className="mt-1 block text-[10px] text-ink-400">
                          Wawancara: {sel?.interview_score ?? "—"}/5
                        </span>
                      </td>
                      <td className="td">
                        <span className={`badge ${rs.badge}`}>{rs.label}</span>
                        {r.verified_at && (
                          <span className="mt-1 block text-[10px] text-ink-400">
                            {formatDateShort(r.verified_at)}
                          </span>
                        )}
                      </td>
                      <td className="td">
                        <div className="flex flex-wrap items-start gap-1">
                          <StatusSelect id={r.id} status={r.status} />
                          <SelectionDialog
                            registrationId={r.id}
                            nama={r.full_name}
                            selection={sel ?? null}
                          />
                          {/* Peserta lama (hasil impor/registrasi di luar sistem)
                              sebelumnya hanya bisa diubah lewat kegiatan;
                              sekarang ubah & hapus tersedia langsung di sini. */}
                          {admin && (
                            <PesertaManager
                              kegiatanId={r.kegiatan_id}
                              peserta={{
                                id: r.id,
                                reg_no: r.reg_no,
                                full_name: r.full_name,
                                nik: r.nik,
                                gender: r.gender,
                                birth_place: r.birth_place,
                                birth_date: r.birth_date,
                                address: r.address,
                                phone: r.phone,
                                email: r.email,
                                education: r.education,
                                institution: r.institution,
                                origin: r.origin,
                                status: r.status,
                              }}
                            />
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </SectionCard>

      <p className="text-xs text-ink-400">
        Catatan: perubahan status, data peserta (termasuk peserta lama), dan penghapusan tercatat pada audit log.{" "}
        <Link href="/dokumen" className="font-medium text-pmi-600 hover:text-pmi-700">
          Lihat kelengkapan dokumen →
        </Link>
      </p>
    </div>
  );
}
