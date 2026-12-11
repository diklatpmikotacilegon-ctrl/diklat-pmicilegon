import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getSession, isStaffRole } from "@/lib/auth";
import { certificateQrDataUrl, certificateVerifyUrl } from "@/lib/qr";
import { formatDate, formatNumber } from "@/lib/utils";
import { PrintButton } from "./print-button";

export const metadata = { title: "Cetak Sertifikat" };

export default async function CetakSertifikatPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, profile } = await getSession();

  const { data: cert, error: galatSertifikat } = await supabase
    .from("certificates")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  // Sama seperti halaman detail kegiatan: galat kueri bukan berarti datanya
  // tidak ada. Bedakan supaya pengguna tidak disesatkan oleh 404.
  if (galatSertifikat) {
    console.error("[SIMDIKLAT] Gagal memuat sertifikat:", galatSertifikat.message);
    throw new Error(`Gagal memuat sertifikat: ${galatSertifikat.message}`);
  }
  if (!cert) notFound();

  const { data: reg } = await supabase
    .from("registrations")
    .select("id, reg_no, full_name, origin, profile_id, kegiatan(name, batch, start_date, end_date, location, training(name))")
    .eq("id", cert.registration_id)
    .maybeSingle();

  // Peserta hanya boleh mencetak sertifikat miliknya sendiri.
  const staf = isStaffRole(profile.role);
  const owns = reg?.profile_id === profile.id;
  if (!staf && !owns) notFound();

  // Tombol kembali harus menuju halaman yang memang boleh dibuka peran ini.
  // Peserta tidak punya akses ke /sertifikat (menu staf), jadi mengarahkan
  // mereka ke sana hanya membuang mereka kembali ke dasbor.
  const kembaliKe = staf ? "/sertifikat" : "/sertifikat-saya";

  const { data: score } = await supabase
    .from("v_final_scores")
    .select("final_score, grade")
    .eq("registration_id", cert.registration_id)
    .maybeSingle();

  const kegiatan = reg?.kegiatan as unknown as {
    name: string;
    batch: string | null;
    start_date: string | null;
    end_date: string | null;
    location: string | null;
    training: { name: string } | null;
  } | null;

  const qr = cert.pin_number ? await certificateQrDataUrl(cert.pin_number) : null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link href={kembaliKe} className="btn-ghost text-sm">
          <ArrowLeft className="h-4 w-4" /> Kembali
        </Link>
        <PrintButton />
      </div>

      {/* Lembar sertifikat — A4 landscape saat dicetak */}
      <div className="mx-auto w-full max-w-5xl overflow-hidden rounded-xl border-[6px] border-pmi-700 bg-white p-1 shadow-sm print:rounded-none print:border-4 print:shadow-none">
        <div className="rounded-lg border-2 border-pmi-700/40 bg-[radial-gradient(circle_at_top,rgba(199,48,48,0.06),transparent_60%)] px-10 py-9 print:px-8 print:py-6">
          <div className="flex items-start justify-between gap-6">
            <div className="flex items-center gap-3">
              <div className="grid h-14 w-14 place-items-center rounded-full bg-pmi-700 text-white">
                <span className="text-lg font-black">PMI</span>
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-pmi-700">
                  Palang Merah Indonesia
                </p>
                <p className="text-sm font-bold text-ink-950">Kota Cilegon — Banten</p>
                <p className="text-[11px] text-ink-500">Badan Pendidikan dan Pelatihan</p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-[10px] uppercase tracking-widest text-ink-400">Nomor sertifikat</p>
              <p className="font-mono text-xs text-ink-800">{cert.cert_number ?? "belum diterbitkan"}</p>
              <p className="mt-1 text-[10px] uppercase tracking-widest text-ink-400">Nomor register</p>
              <p className="font-mono text-xs text-ink-800">{cert.register_number ?? "—"}</p>
            </div>
          </div>

          <div className="mt-8 text-center">
            <p className="text-[11px] font-semibold uppercase tracking-[0.35em] text-ink-500">
              Sertifikat Kompetensi
            </p>
            <h1 className="mt-2 text-2xl font-black leading-tight text-ink-950 sm:text-3xl">
              {kegiatan?.training?.name ?? "Pendidikan dan Pelatihan Dasar KSR"}
            </h1>
            <p className="mt-1 text-sm text-ink-600">{kegiatan?.name}</p>
          </div>

          <div className="mt-8">
            <p className="text-center text-xs text-ink-500">Diberikan kepada</p>
            <p className="mt-2 text-center text-3xl font-bold tracking-wide text-pmi-700 sm:text-4xl">
              {reg?.full_name ?? "—"}
            </p>
            <p className="mt-1 text-center text-sm text-ink-600">{reg?.origin ?? "Kota Cilegon"}</p>
            <p className="mx-auto mt-4 max-w-2xl text-center text-[13px] leading-relaxed text-ink-700">
              telah menyelesaikan seluruh rangkaian Pendidikan dan Latihan Dasar KSR PMI dengan total 70 JPL, dan
              dinyatakan <strong>LULUS</strong> berdasarkan penilaian Pengetahuan, Sikap, dan Keterampilan.
            </p>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-4 rounded-lg border border-ink-200 bg-white/70 p-4 sm:grid-cols-4">
            <div>
              <p className="text-[10px] uppercase tracking-wider text-ink-400">Periode</p>
              <p className="text-xs font-medium text-ink-800">
                {formatDate(kegiatan?.start_date)} – {formatDate(kegiatan?.end_date)}
              </p>
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-wider text-ink-400">Nilai akhir</p>
              <p className="text-xs font-medium text-ink-800">
                {formatNumber(score?.final_score ?? null, 2)} <span className="text-ink-500">({score?.grade ?? "—"})</span>
              </p>
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-wider text-ink-400">PIN verifikasi</p>
              <p className="font-mono text-xs font-medium text-ink-800">{cert.pin_number ?? "—"}</p>
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-wider text-ink-400">Lokasi</p>
              <p className="text-xs font-medium text-ink-800">{kegiatan?.location ?? "Cilegon"}</p>
            </div>
          </div>

          <div className="mt-7 flex items-end justify-between gap-6">
            <div className="w-40">
              {qr ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={qr}
                  alt="QR verifikasi sertifikat"
                  width={140}
                  height={140}
                  className="h-28 w-28 rounded"
                />
              ) : (
                <div className="h-28 w-28 rounded border border-dashed border-ink-300" />
              )}
              <p className="mt-1 break-all text-[8px] leading-tight text-ink-400">
                Pindai untuk verifikasi: {cert.pin_number ? certificateVerifyUrl(cert.pin_number) : "—"}
              </p>
            </div>

            <div className="text-center">
              <p className="text-xs text-ink-500">Cilegon, {formatDate(cert.issued_date)}</p>
              <p className="mt-1 text-xs text-ink-500">{cert.signed_by ?? "Ketua PMI Kota Cilegon"}</p>
              <div className="mt-12 w-48 border-t border-ink-400 pt-1">
                <p className="text-[11px] font-semibold text-ink-800">Ketua PMI Kota Cilegon</p>
              </div>
            </div>
          </div>

          <p className="mt-6 border-t border-dashed border-ink-200 pt-2 text-center text-[9px] text-ink-400">
            Sertifikat ini sah tanpa tanda tangan basah. Verifikasi keaslian di halaman publik SIMDIKLAT atau pindai QR.
            Register: PMI Kota Cilegon → PMI Provinsi Banten → Badiklat PMI Pusat.
          </p>
        </div>
      </div>

      <style>{`@media print {
        @page { size: A4 landscape; margin: 8mm; }
        body { background: #fff !important; }
        main { padding: 0 !important; max-width: none !important; }
        aside, header { display: none !important; }
        .lg\\:pl-64 { padding-left: 0 !important; }
      }`}</style>
    </div>
  );
}
