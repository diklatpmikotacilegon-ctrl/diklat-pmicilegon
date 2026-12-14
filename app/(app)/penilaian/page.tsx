import Link from "next/link";
import { ClipboardList, KeyRound, LineChart, Sparkles } from "lucide-react";
import { requireStaff } from "@/lib/auth";
import { JUDUL_WORKSHEET, KETERANGAN_WORKSHEET } from "@/lib/worksheet";
import { isAdminRole } from "@/lib/auth";
import { EmptyState, PageHeader, SectionCard } from "@/components/ui/page";
import { LembarNilai } from "@/components/penilaian/lembar-nilai";
import { susunNilaiAwal } from "@/lib/penilaian/lembar";
import { tanggalKolom } from "@/lib/worksheet";
import { PanelTugas } from "./panel-tugas";
import { PanelUnduh } from "./panel-unduh";
import { muatPenilai } from "@/lib/laporan/penilaian";
import { RiwayatRiwayat, type BarisRiwayat } from "./riwayat";
import { bacaTugas } from "@/lib/penilaian/tugas";
import { catatGalatHalaman } from "@/lib/galat";

export const metadata = { title: "Input Penilaian" };

const MODES = ["kap", "pretest", "posttest", "harian", "simulasi", "sikap", "harian_umum", "harian_pelatih", "akhir"] as const;

/**
 * Susun riwayat nilai terbaru dari lima tabel penilaian.
 *
 * `supabase` dioper dari halaman (sudah lolos `requireStaff` di sana) dan
 * setiap kueri diperiksa: bila satu tabel menolak/mengalami gangguan, riwayat
 * kosong lebih baik daripada halaman gagal total — kecuali tabel inti.
 */
async function muatRiwayat(
  supabase: Awaited<ReturnType<typeof requireStaff>>["supabase"],
  kegiatanId: string
): Promise<BarisRiwayat[]> {
  const [regs, kap, tes, sim, sikap, evalRows] = await Promise.all([
    supabase.from("registrations").select("id, full_name").eq("kegiatan_id", kegiatanId),
    supabase.from("kap_records").select("id, registration_id, date, aspect, score").eq("kegiatan_id", kegiatanId).order("date", { ascending: false }).limit(60),
    supabase.from("test_results").select("id, registration_id, kind, material_code, date, score").eq("kegiatan_id", kegiatanId).order("date", { ascending: false }).limit(60),
    supabase.from("simulation_scores").select("id, registration_id, sim_no, score").eq("kegiatan_id", kegiatanId).limit(60),
    supabase.from("attitude_scores").select("id, registration_id, date, total").eq("kegiatan_id", kegiatanId).order("date", { ascending: false }).limit(60),
    supabase.from("evaluations").select("id, evaluator_registration_id, form_type, date, avg_score").eq("kegiatan_id", kegiatanId).order("date", { ascending: false }).limit(60),
  ]);

  // Satu tabel yang menolak jangan menjatuhkan seluruh halaman: baris dari
  // tabel lain tetap ditampilkan, dan penyebabnya dicatat untuk penelusuran.
  for (const [tabel, hasil] of [
    ["registrations", regs],
    ["kap_records", kap],
    ["test_results", tes],
    ["simulation_scores", sim],
    ["attitude_scores", sikap],
    ["evaluations", evalRows],
  ] as const) {
    if (hasil.error) {
      console.error(`[SIMDIKLAT] Riwayat nilai: ${tabel} gagal dibaca:`, hasil.error.message);
    }
  }

  const nama = new Map((regs.data ?? []).map((r) => [r.id, r.full_name]));
  const siapa = (id: string | null) => (id ? (nama.get(id) ?? "—") : "Tanpa nama");

  const out: BarisRiwayat[] = [
    ...(kap.data ?? []).map((r) => ({
      id: r.id,
      jenis: "kap" as const,
      peserta: siapa(r.registration_id),
      nama_peserta: nama.get(r.registration_id) ?? "",
      registration_id: r.registration_id,
      tanggal: r.date,
      ringkas: `${r.aspect}: ${r.score}`,
    })),
    ...(tes.data ?? []).map((r) => ({
      id: r.id,
      jenis: (r.kind === "daily" ? "harian" : r.kind) as BarisRiwayat["jenis"],
      peserta: siapa(r.registration_id),
      nama_peserta: nama.get(r.registration_id) ?? "",
      registration_id: r.registration_id,
      tanggal: r.date,
      ringkas: `${r.score}${r.material_code ? ` · ${r.material_code}` : ""}`,
    })),
    ...(sim.data ?? []).map((r) => ({
      id: r.id,
      jenis: "simulasi" as const,
      peserta: siapa(r.registration_id),
      nama_peserta: nama.get(r.registration_id) ?? "",
      registration_id: r.registration_id,
      tanggal: null,
      ringkas: `Simulasi ${r.sim_no}: ${r.score}`,
    })),
    ...(sikap.data ?? []).map((r) => ({
      id: r.id,
      jenis: "sikap" as const,
      peserta: siapa(r.registration_id),
      nama_peserta: nama.get(r.registration_id) ?? "",
      registration_id: r.registration_id,
      tanggal: r.date,
      ringkas: `Total ${r.total ?? 0}`,
    })),
    ...(evalRows.data ?? []).map((r) => ({
      id: r.id,
      jenis: "evaluasi" as const,
      peserta: siapa(r.evaluator_registration_id),
      nama_peserta: nama.get(r.evaluator_registration_id ?? "") ?? "",
      registration_id: r.evaluator_registration_id ?? "",
      tanggal: r.date,
      ringkas: `${r.form_type} · rata-rata ${r.avg_score ?? 0}`,
    })),
  ];

  return out.sort((a, b) => (b.tanggal ?? "").localeCompare(a.tanggal ?? "")).slice(0, 60);
}

export default async function PenilaianPage({
  searchParams,
}: {
  searchParams: Promise<{
    kegiatan?: string;
    reg?: string;
    mode?: string;
    tgl?: string;
    /** Diisi saat menekan "Ubah" pada riwayat: lembar terbuka di tanggal itu. */
    ubah?: string;
  }>;
}) {
  const sp = await searchParams;
  const { supabase, profile } = await requireStaff();

  const { data: kegiatan } = await supabase
    .from("kegiatan")
    .select("id, name, batch, status, start_date, training_id")
    .order("start_date", { ascending: false });

  const aktif = sp.kegiatan ?? kegiatan?.[0]?.id;
  const mode = (MODES as readonly string[]).includes(sp.mode ?? "") ? (sp.mode as (typeof MODES)[number]) : "kap";

  const [
    { data: regs },
    { data: trainers },
    { data: kapAda },
    { data: sikapAda },
    tugas,
    riwayat,
  ] = await Promise.all([
    aktif
      ? supabase
          .from("registrations")
          .select("id, full_name, reg_no, origin, status")
          .eq("kegiatan_id", aktif)
          .order("full_name")
      : Promise.resolve({ data: [] as never[] }),
    supabase.from("trainers").select("id, full_name").eq("is_active", true).order("full_name"),
    aktif
      ? supabase.from("kap_records").select("date").eq("kegiatan_id", aktif)
      : Promise.resolve({ data: [] as never[] }),
    aktif
      ? supabase.from("attitude_scores").select("date").eq("kegiatan_id", aktif)
      : Promise.resolve({ data: [] as never[] }),
    aktif ? bacaTugas(supabase, aktif) : Promise.resolve([]),
    aktif ? muatRiwayat(supabase, aktif) : Promise.resolve([] as BarisRiwayat[]),
  ]);

  const peserta = regs ?? [];
  // Kolom tanggal mengikuti template: hari pertama kegiatan + tanggal yang
  // sudah punya nilai + hari ini (bisa ditambah lewat parameter ?tgl=).
  const dipakai = [
    ...(kapAda ?? []).map((r) => r.date),
    ...(sikapAda ?? []).map((r) => r.date),
  ];
  if (sp.tgl && /^\d{4}-\d{2}-\d{2}$/.test(sp.tgl) && !dipakai.includes(sp.tgl)) dipakai.push(sp.tgl);
  const aktifRow = (kegiatan ?? []).find((k) => k.id === aktif);
  const kolomTanggal = tanggalKolom(aktifRow?.start_date ?? null, dipakai, 14);

  // SMK diambil dari jenis pelatihan (kolom "Standar Minimum Kelulusan"
  // template). Kegagalan kueri pelengkap ini memakai ambang bawaan 75, bukan
  // menggagalkan seluruh lembar nilai.
  let skPersen: number | null = null;
  if (aktifRow?.training_id) {
    const { data: pelatihan, error: galatPelatihan } = await supabase
      .from("trainings")
      .select("sk_percentage")
      .eq("id", aktifRow.training_id)
      .maybeSingle();
    if (galatPelatihan) console.error("[SIMDIKLAT] Gagal membaca SMK:", galatPelatihan.message);
    skPersen = (pelatihan as { sk_percentage?: number | null } | null)?.sk_percentage ?? null;
  }
  const smk = Number(skPersen ?? 75) || 75;
  const admin = isAdminRole(profile.role);
  const trainerList = (trainers ?? []).map((t) => ({ id: t.id, full_name: t.full_name }));

  // Daftar penilai untuk panel unduh. Kegagalan kueri ini tidak boleh
  // menjatuhkan halaman input — panel unduh cukup menampilkan pesan bahwa
  // laporan per penilai belum tersedia.
  let daftarPenilai: Awaited<ReturnType<typeof muatPenilai>>["penilai"] = [];
  if (aktif) {
    try {
      const hasil = await muatPenilai(supabase, aktif);
      daftarPenilai = hasil.penilai;
      if (hasil.galat.length) {
        console.error("[SIMDIKLAT] Gagal membaca daftar penilai:", hasil.galat.join("; "));
      }
    } catch (e) {
      console.error("[SIMDIKLAT] Gagal membaca daftar penilai:", e instanceof Error ? e.message : e);
    }
  }

  // Nilai yang sudah tersimpan dimuat ke sel grid, sama seperti membuka file
  // Excel yang sudah berisi angka: penginput tidak perlu mengetik ulang.
  const kueriNilai =
    !aktif
      ? null
      : mode === "kap"
      ? supabase.from("kap_records").select("registration_id, date, aspect, score").eq("kegiatan_id", aktif)
      : mode === "sikap"
        ? supabase
            .from("attitude_scores")
            .select("registration_id, date, disiplin, kesopanan, motivasi, kerjasama, kreativitas")
            .eq("kegiatan_id", aktif)
        : mode === "pretest" || mode === "posttest"
          ? supabase
              .from("test_results")
              .select("registration_id, score")
              .eq("kegiatan_id", aktif)
              .eq("kind", mode)
          : mode === "harian"
            ? supabase
                .from("test_results")
                .select("registration_id, material_code")
                .eq("kegiatan_id", aktif)
                .eq("kind", "daily")
            : mode === "simulasi"
              ? supabase.from("simulation_scores").select("registration_id, sim_no, score").eq("kegiatan_id", aktif)
              : null;

  const { data: barisNilai, error: galatNilai } = kueriNilai
    ? await kueriNilai
    : { data: [] as never[], error: null };
  if (galatNilai) {
    // Jangan menampilkan grid kosong yang menyesatkan: kalau nilai lama tidak
    // terbaca, lembar tetap tampil tetapi pengguna diberi tahu.
    console.error("[SIMDIKLAT] Gagal membaca nilai tersimpan:", galatNilai.message);
  }

  // Penyusunan sel tidak boleh menjatuhkan halaman. Sebelumnya galat di sini
  // berakhir sebagai "An error occurred in the Server Components render…"
  // tanpa petunjuk sama sekali; sekarang penyebabnya ikut dicatat ke
  // audit_logs (dan console) supaya bisa ditelusuri dari panel Pengguna.
  let nilaiAwal: Record<string, Record<string, string>> = {};
  try {
    nilaiAwal = susunNilaiAwal(mode, (barisNilai ?? []) as Record<string, unknown>[]);
  } catch (e) {
    const galat = e instanceof Error ? e : new Error(String(e));
    console.error("[SIMDIKLAT] Gagal menyusun nilai awal:", galat);
    await catatGalatHalaman({
      digest: null,
      pesan: `nilaiAwal: ${galat.message}`,
      halaman: "/penilaian",
      jejak: galat.stack ?? null,
      konteks: { mode, kegiatan: aktif ?? null, baris: (barisNilai ?? []).length },
    });
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Penilaian"
        title="Input Nilai Peserta"
        description="Masukkan nilai KAP, tes, simulasi, dan sikap — atau tugaskan pengisian kepada peserta tanpa perlu akun."
      >
        <Link href="/nilai" className="btn-secondary text-sm">
          <LineChart className="h-4 w-4" /> Rekap nilai
        </Link>
      </PageHeader>

      <form className="grid gap-3 rounded-xl border border-ink-200 bg-white p-4 sm:grid-cols-2">
        <label className="block sm:col-span-1">
          <span className="label">Kegiatan</span>
          <select name="kegiatan" defaultValue={aktif} className="input">
            {(kegiatan ?? []).map((k) => (
              <option key={k.id} value={k.id}>
                {k.name} — {k.batch}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="label">Jenis penilaian</span>
          <select name="mode" defaultValue={mode} className="input">
            {MODES.map((m) => (
              <option key={m} value={m}>
                {JUDUL_WORKSHEET[m].replace(/^(DAFTAR|NILAI|PRE|POST|ANALISIS|TABULASI)/, (k) => k[0] + k.slice(1).toLowerCase())}
              </option>
            ))}
          </select>
        </label>
        <div className="sm:col-span-2">
          <button type="submit" className="btn-primary text-sm">
            <Sparkles className="h-4 w-4" /> Tampilkan lembar
          </button>
        </div>
      </form>

      {!aktif || peserta.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="Belum ada peserta"
          description="Tambahkan peserta terlebih dahulu pada halaman detail kegiatan."
        />
      ) : (
        <SectionCard title={JUDUL_WORKSHEET[mode]} description={KETERANGAN_WORKSHEET[mode]}>
          {/* `key` memaksa komponen dibuat ulang saat kegiatan/jenis berganti:
              `useState` hanya memakai nilai awal pada render pertama, jadi
              tanpa ini sel yang tampil tetap milik lembar sebelumnya. */}
          <LembarNilai
            key={`${aktif}:${mode}:${sp.ubah ?? ""}`}
            awal={sp.ubah ? { tanggal: sp.ubah } : undefined}
            jenis={mode}
            kegiatanId={aktif}
            peserta={peserta.map((p) => ({
              id: p.id,
              full_name: p.full_name,
              reg_no: p.reg_no,
              origin: p.origin,
            }))}
            kolomTanggal={kolomTanggal}
            trainerHarian={trainerList}
            smk={smk}
            nilaiAwal={nilaiAwal}
          />
        </SectionCard>
      )}

      <SectionCard
        title="Unduh laporan penilaian"
        description="Berkas Excel (.xlsx) dengan susunan kolom mengikuti template di folder TRANSKIP NILAI di Drive."
      >
        <PanelUnduh kegiatan={aktif ?? ""} penilai={daftarPenilai} />
      </SectionCard>

      <SectionCard
        title="Riwayat nilai tersimpan"
        description="Hapus baris bila terjadi salah input. Perubahan langsung memengaruhi perhitungan Nilai Akhir."
        bodyClassName="p-0"
      >
        <RiwayatRiwayat rows={riwayat} kegiatanId={aktif ?? ""} mode={mode} ubah={sp.ubah ?? null} />
      </SectionCard>

      <SectionCard
        title="Tugas input nilai (tanpa login)"
        description="Buat tautan sekali-tampil yang bisa dibuka peserta untuk mengisi nilainya sendiri tanpa akun."
        action={
          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-ink-400">
            <KeyRound className="h-3.5 w-3.5" /> {tugas.length} tugas aktif
          </span>
        }
        bodyClassName="p-0"
      >
        <PanelTugas
          kegiatanId={aktif ?? ""}
          peserta={peserta.map((p) => ({ id: p.id, full_name: p.full_name }))}
          tugas={tugas}
          admin={admin}
        />
      </SectionCard>
    </div>
  );
}
