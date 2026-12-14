import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  Award,
  CalendarDays,
  Clock,
  FileText,
  MapPin,
  Users,
} from "lucide-react";
import { canManageKegiatan, getSession, isAdminRole, isOperatorRole, isStaffRole } from "@/lib/auth";
import { kegiatanStatus, registrationStatus } from "@/lib/constants";
import { formatDate, formatNumber, percent } from "@/lib/utils";
import { EmptyState, ProgressBar, SectionCard, StatCard } from "@/components/ui/page";
import { Donut, ScoreScale } from "@/components/ui/charts";
import { PesertaManager } from "./peserta-manager";
import { PanelDrive } from "./panel-drive";
import { AksiKegiatan } from "../aksi-kegiatan";
import { driveEmail, driveSiap } from "@/lib/drive/google";


export const metadata = { title: "Detail Kegiatan" };

export default async function KegiatanDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { profile, supabase } = await getSession();
  const staff = isStaffRole(profile.role);
  const admin = isAdminRole(profile.role);
  const operator = isOperatorRole(profile.role);

  const { data: k, error: galatKegiatan } = await supabase
    .from("kegiatan")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  // Bedakan "datanya tidak ada" dari "kuerinya gagal".
  //
  // Sebelumnya keduanya berujung 404. Akibatnya gangguan sesaat (RLS belum
  // siap, token baru saja terbentuk, jaringan tersendat) tampil sebagai
  // "Halaman tidak ditemukan" — pesan yang menyesatkan, karena halaman dan
  // kegiatannya sama-sama ada. Kegagalan kueri kini dilempar sebagai galat
  // agar ditangani boundary `(app)/error.tsx` yang menawarkan "Coba lagi".
  if (galatKegiatan) {
    console.error("[SIMDIKLAT] Gagal memuat kegiatan:", galatKegiatan.message);
    throw new Error(`Gagal memuat kegiatan: ${galatKegiatan.message}`);
  }
  if (!k) notFound();

  // Operator hanya boleh membuka kegiatan unitnya. RLS sudah menolak baris di
  // luar lingkup (hasilnya null → 404 di atas), pengecekan ini menjaga bila
  // policy berubah tanpa perubahan UI.
  if (operator && k.unit_id !== profile.unit_id) notFound();
  const bolehUbah = admin || canManageKegiatan(profile, k);
  // Operator dilihat sebagai pengelola kegiatan yang ia buat: bagian peserta
  // dan panel lain yang memakai `staff` ikut terbuka untuknya.
  const masihBerjalan = operator && bolehUbah;

  const [
    { data: training },
    { data: unit },
    { data: sessions },
    { data: regs },
    { data: scores },
    { data: docs },
    { data: trainers },
    { data: kegiatanTrainers },
    { data: certs },
    { data: driveFiles },
  ] = await Promise.all([
    supabase.from("trainings").select("*").eq("id", k.training_id).maybeSingle(),
    k.unit_id
      ? supabase.from("units").select("*").eq("id", k.unit_id).maybeSingle()
      : Promise.resolve({ data: null }),
    supabase.from("sessions").select("*").eq("kegiatan_id", id).order("day_no").order("session_no"),
    supabase.from("registrations").select("*").eq("kegiatan_id", id).order("reg_no"),
    supabase.from("v_final_scores").select("*").eq("kegiatan_id", id),
    supabase.from("compliance_documents").select("*").eq("kegiatan_id", id),
    supabase.from("trainers").select("id, full_name, organization"),
    supabase.from("kegiatan_trainers").select("*").eq("kegiatan_id", id),
    supabase.from("certificates").select("id, status").eq("kegiatan_id", id),
    supabase
      .from("kegiatan_drive_files")
      .select("kunci, nama, subfolder, file_id, web_view_link")
      .eq("kegiatan_id", id)
      .order("subfolder"),
  ]);

  const list = regs ?? [];
  const accepted = list.filter((r) => r.status === "accepted");
  const finalScores = scores ?? [];
  const passed = finalScores.filter((s) => s.is_passed).length;
  const avg = finalScores.length
    ? finalScores.reduce((a, s) => a + (s.final_score ?? 0), 0) / finalScores.length
    : 0;
  const st = kegiatanStatus(k.status);
  const trainerMap = new Map((trainers ?? []).map((t) => [t.id, t.full_name]));
  const totalJpl = (sessions ?? []).reduce((a, s) => a + s.jpl, 0);
  const verifiedDocs = (docs ?? []).filter((d) => d.status === "verified").length;

  // Hari pelaksanaan dihitung dari tanggal, bukan dari jumlah baris sesi:
  // kegiatan yang baru dijadwalkan belum punya sesi, tetapi tanggalnya sudah
  // pasti dan itulah yang dibaca panitia.
  const jumlahHari =
    k.start_date && k.end_date
      ? Math.max(
          1,
          Math.round(
            (new Date(k.end_date).getTime() - new Date(k.start_date).getTime()) / 86_400_000
          ) + 1
        )
      : (training?.duration_days ?? 0);

  return (
    <div className="space-y-6">
      <Link
        href="/kegiatan"
        className="inline-flex items-center gap-1.5 text-sm text-ink-500 hover:text-ink-800"
      >
        <ArrowLeft className="h-4 w-4" /> Kembali ke daftar kegiatan
      </Link>

      <div className="card card-pad">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`badge ${st.badge}`}>{st.label}</span>
              <span className="badge bg-ink-100 text-ink-600">{k.batch}</span>
              <span className="badge bg-ink-100 text-ink-600">{k.mode}</span>
            </div>
            <h1 className="mt-2 text-xl font-bold text-ink-950 sm:text-2xl">{k.name}</h1>
            <p className="mt-1 text-sm text-ink-500">
              {training?.name ?? "Diklat"} · {unit?.name ?? "PMI Kota Cilegon"} · {k.code}
            </p>
            <dl className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm text-ink-600">
              <div className="flex items-center gap-1.5">
                <CalendarDays className="h-4 w-4 text-ink-400" />
                {formatDate(k.start_date)} – {formatDate(k.end_date)}
              </div>
              <div className="flex items-center gap-1.5">
                <MapPin className="h-4 w-4 text-ink-400" /> {k.location ?? "—"}
              </div>
              <div className="flex items-center gap-1.5">
                <Clock className="h-4 w-4 text-ink-400" /> {training?.duration_jpl ?? 70} JPL ·{" "}
                {training?.duration_days ?? 14} hari
              </div>
              <div className="flex items-center gap-1.5">
                <Users className="h-4 w-4 text-ink-400" /> {k.target_participants} peserta
              </div>
            </dl>
          </div>
          <div className="flex flex-col items-end gap-2">
            <p className="text-xs text-ink-400">Jumlah hari</p>
            <p className="text-lg font-bold text-ink-950">{jumlahHari} hari</p>
            <p className="text-xs text-ink-400">PIC {k.pic_name ?? "—"}</p>
            {bolehUbah && <AksiKegiatan kegiatan={k} variant="header" />}
            <p className="text-[11px] text-ink-400">
              {unit ? `Diselenggarakan ${unit.name}` : "Markas Kota Cilegon"}
            </p>
          </div>
        </div>
      </div>

      {(k.status === "failed" || k.status === "cancelled") && k.failure_reason && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-red-700">
            Kegiatan {k.status === "failed" ? "gagal" : "dibatalkan"}
            {k.failed_at ? ` · ${formatDate(k.failed_at)}` : ""}
          </p>
          <p className="mt-1 text-sm text-red-800">{k.failure_reason}</p>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Peserta diterima" value={accepted.length} hint={`${list.length} pendaftar`} icon={Users} tone="pmi" />
        <StatCard label="Lulus" value={`${passed}/${finalScores.length}`} hint={finalScores.length ? `rata-rata ${formatNumber(avg, 2)}` : "belum dinilai"} icon={Award} tone="emerald" />
        <StatCard label="Terverifikasi nilai" value={`${verifiedDocs}/24`} hint="dokumen register" icon={FileText} tone="sky" />
        <StatCard label="Sertifikat" value={(certs ?? []).length} hint={`${(certs ?? []).filter((c) => c.status === "issued").length} terbit`} icon={Award} tone="amber" />
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <SectionCard
          title="Jadwal pelatihan"
          description={`${(sessions ?? []).length} sesi · ${totalJpl} JPL terjadwal`}
          className="lg:col-span-2"
          bodyClassName="p-0"
        >
          {(sessions ?? []).length === 0 ? (
            <EmptyState icon={CalendarDays} title="Jadwal belum disusun" />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px]">
                <thead className="border-b border-ink-100 bg-ink-50">
                  <tr>
                    <th className="th w-16">Hari</th>
                    <th className="th">Materi</th>
                    <th className="th w-28">Waktu</th>
                    <th className="th w-24">JPL</th>
                    <th className="th">Fasilitator</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink-100">
                  {(sessions ?? []).map((s) => (
                    <tr key={s.id}>
                      <td className="td font-medium">H{s.day_no}</td>
                      <td className="td">
                        <p className="font-medium text-ink-900">{s.material_name}</p>
                        <p className="text-[11px] text-ink-400">
                          {s.material_code} · {s.method}
                        </p>
                      </td>
                      <td className="td whitespace-nowrap text-xs">
                        {s.start_time?.slice(0, 5)}–{s.end_time?.slice(0, 5)}
                      </td>
                      <td className="td">{s.jpl}</td>
                      <td className="td text-xs">{trainerMap.get(s.trainer_id ?? "") ?? "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </SectionCard>

        <div className="space-y-5">
          <SectionCard title="Komposisi peserta" description="Status pendaftaran">
            <Donut
              centerValue={String(list.length)}
              centerLabel="pendaftar"
              segments={[
                { label: "Diterima", value: accepted.length, color: "#059669" },
                { label: "Terverifikasi", value: list.filter((r) => r.status === "verified").length, color: "#0284c7" },
                { label: "Diajukan", value: list.filter((r) => r.status === "submitted").length, color: "#d97706" },
                { label: "Lainnya", value: list.filter((r) => !["accepted", "verified", "submitted"].includes(r.status)).length, color: "#c73030" },
              ]}
            />
          </SectionCard>

          <SectionCard title="Fasilitator" description="Tim pelatih kegiatan">
            {(kegiatanTrainers ?? []).length === 0 ? (
              <p className="text-sm text-ink-500">Belum ada fasilitator ditugaskan.</p>
            ) : (
              <ul className="space-y-2.5">
                {(kegiatanTrainers ?? []).map((kt) => (
                  <li key={kt.trainer_id} className="flex items-center justify-between gap-2 text-sm">
                    <span className="truncate text-ink-800">{trainerMap.get(kt.trainer_id)}</span>
                    <span className="badge bg-pmi-50 text-pmi-700">{kt.role}</span>
                  </li>
                ))}
              </ul>
            )}
          </SectionCard>
        </div>
      </div>

      {(staff || masihBerjalan) && (
        <div className="grid gap-5 lg:grid-cols-2">
          <SectionCard
            title="Peserta & nilai akhir"
            description="Nilai KAP dengan bobot 40/20/40"
            action={
              <Link href="/nilai" className="text-xs font-semibold text-pmi-600 hover:text-pmi-700">
                Rekap lengkap →
              </Link>
            }
            bodyClassName="p-0"
          >
            {finalScores.length === 0 ? (
              <EmptyState icon={Award} title="Nilai belum dihitung" description="Buka menu Rekap KAP untuk menghitung nilai akhir." />
            ) : (
              <div className="max-h-[380px] overflow-y-auto">
                <table className="w-full">
                  <thead className="sticky top-0 border-b border-ink-100 bg-ink-50">
                    <tr>
                      <th className="th">Nama</th>
                      <th className="th w-20 text-right">Akhir</th>
                      <th className="th w-16 text-center">Grade</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-ink-100">
                    {[...finalScores]
                      .sort((a, b) => (b.final_score ?? 0) - (a.final_score ?? 0))
                      .map((s) => (
                        <tr key={s.id}>
                          <td className="td">
                            {s.full_name}
                            <span className="block text-[11px] text-ink-400">{s.origin}</span>
                          </td>
                          <td className="td text-right">
                            <ScoreScale value={s.final_score ?? 0} />
                          </td>
                          <td className="td text-center">
                            <span
                              className={`badge ${
                                s.is_passed ? "bg-emerald-100 text-emerald-700" : "bg-pmi-100 text-pmi-700"
                              }`}
                            >
                              {s.grade}
                            </span>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            )}
          </SectionCard>

          <SectionCard title="Kelengkapan dokumen" description="24 dokumen wajib register">
            <div className="mb-4">
              <div className="flex items-center justify-between text-sm">
                <span className="text-ink-600">Terverifikasi</span>
                <span className="font-semibold text-ink-900">{verifiedDocs}/24</span>
              </div>
              <ProgressBar value={percent(verifiedDocs, 24)} tone="emerald" className="mt-2" />
            </div>
            <ul className="grid grid-cols-2 gap-2 text-xs">
              {[
                { label: "Belum ada", value: (docs ?? []).filter((d) => d.status === "missing").length, tone: "text-pmi-600" },
                { label: "Diunggah", value: (docs ?? []).filter((d) => d.status === "uploaded").length, tone: "text-sky-600" },
                { label: "Terverifikasi", value: verifiedDocs, tone: "text-emerald-600" },
                { label: "Ditolak", value: (docs ?? []).filter((d) => d.status === "rejected").length, tone: "text-red-600" },
              ].map((s) => (
                <li key={s.label} className="rounded-lg border border-ink-100 p-2.5">
                  <p className={`text-lg font-bold ${s.tone}`}>{s.value}</p>
                  <p className="text-ink-500">{s.label}</p>
                </li>
              ))}
            </ul>
            <Link href="/dokumen" className="btn-secondary mt-4 w-full">
              <FileText className="h-4 w-4" /> Kelola dokumen
            </Link>
          </SectionCard>
        </div>
      )}

      <SectionCard
        title="Folder Google Drive kegiatan"
        description="Tempat seluruh dokumen baku kegiatan: ADM, TRANSKIP NILAI, dan LAPORAN."
      >
        <PanelDrive
          kegiatanId={id}
          kegiatanNama={k.name}
          folderUrl={k.drive_folder_url ?? null}
          manual={Boolean(k.drive_folder_manual)}
          driveAktif={driveSiap()}
          driveEmail={driveEmail()}
          admin={admin}
          dokumen={(driveFiles ?? []).map((d) => ({
            kunci: d.kunci,
            nama: d.nama,
            subfolder: d.subfolder,
            file_id: d.file_id,
            web_view_link: d.web_view_link,
          }))}
        />
      </SectionCard>

      {(staff || masihBerjalan) && (
        <SectionCard
          title="Daftar peserta"
          description={`${list.length} pendaftar`}
          action={bolehUbah ? <PesertaManager kegiatanId={id} baru /> : undefined}
          bodyClassName="p-0"
        >
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px]">
              <thead className="border-b border-ink-100 bg-ink-50">
                <tr>
                  <th className="th w-12">#</th>
                  <th className="th">Nama</th>
                  <th className="th">No. Registrasi</th>
                  <th className="th">Asal</th>
                  <th className="th">Kontak</th>
                  <th className="th">Status</th>
                  {bolehUbah && <th className="th w-28 text-right">Aksi</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100">
                {list.map((r, i) => {
                  const rs = registrationStatus(r.status);
                  return (
                    <tr key={r.id}>
                      <td className="td text-ink-400">{i + 1}</td>
                      <td className="td">
                        <p className="font-medium text-ink-900">{r.full_name}</p>
                        <p className="text-[11px] text-ink-400">
                          {r.gender === "P" ? "Perempuan" : "Laki-laki"} · {r.institution}
                        </p>
                      </td>
                      <td className="td font-mono text-xs">{r.reg_no}</td>
                      <td className="td text-xs">{r.origin}</td>
                      <td className="td text-xs">{r.phone}</td>
                      <td className="td">
                        <span className={`badge ${rs.badge}`}>{rs.label}</span>
                      </td>
                      {bolehUbah && (
                        <td className="td">
                          <PesertaManager kegiatanId={id} peserta={r} />
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </SectionCard>
      )}
    </div>
  );
}
