import Link from "next/link";
import { Award, CheckCircle2, Search, ShieldCheck, XCircle } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { formatDate, formatNumber } from "@/lib/utils";
import { Logo } from "@/components/brand/logo";

export const metadata = { title: "Verifikasi Sertifikat" };

type CertRow = {
  pin_number: string | null;
  cert_number: string | null;
  register_number: string | null;
  status: string;
  issued_date: string | null;
  signed_by: string | null;
  kegiatan: { name: string; batch: string | null } | null;
  registrations: { full_name: string; origin: string | null; reg_no: string | null } | null;
};

export default async function CekSertifikatPage({
  searchParams,
}: {
  searchParams: Promise<{ pin?: string }>;
}) {
  const { pin } = await searchParams;
  const supabase = await createClient();

  let cert: CertRow | null = null;
  if (pin) {
    const { data } = await supabase
      .from("certificates")
      .select(
        "pin_number, cert_number, register_number, status, issued_date, signed_by, kegiatan(name, batch), registrations(full_name, origin, reg_no)"
      )
      .eq("pin_number", pin.trim())
      .maybeSingle();
    cert = (data as unknown as CertRow) ?? null;
  }

  return (
    <div className="min-h-screen bg-ink-50">
      <header className="border-b border-ink-200 bg-white">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-5 py-4">
          <Link href="/login" className="flex items-center gap-2.5">
            <Logo size={32} />
            <div className="leading-tight">
              <p className="text-sm font-bold text-ink-950">SIMDIKLAT</p>
              <p className="text-[11px] text-ink-500">PMI Kota Cilegon</p>
            </div>
          </Link>
          <Link href="/login" className="text-sm font-medium text-pmi-600 hover:text-pmi-700">
            Masuk
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-5 py-10">
        <div className="text-center">
          <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-pmi-100 text-pmi-700">
            <ShieldCheck className="h-6 w-6" />
          </span>
          <h1 className="mt-4 text-2xl font-bold text-ink-950">Verifikasi Sertifikat Diklat</h1>
          <p className="mt-1 text-sm text-ink-500">
            Masukkan PIN sertifikat untuk memastikan keaslian dan status register PMI.
          </p>
        </div>

        <form className="mx-auto mt-8 flex max-w-md gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
            <input
              name="pin"
              defaultValue={pin}
              placeholder="PIN-KSR26-0001"
              className="input pl-9"
              required
            />
          </div>
          <button className="btn-primary">Periksa</button>
        </form>

        {pin && (
          <div className="mt-8">
            {cert ? (
              <div className="card overflow-hidden">
                <div
                  className={`flex items-center gap-3 px-6 py-4 ${
                    cert.status === "issued" ? "bg-emerald-600" : "bg-amber-500"
                  } text-white`}
                >
                  {cert.status === "issued" ? (
                    <CheckCircle2 className="h-6 w-6" />
                  ) : (
                    <Award className="h-6 w-6" />
                  )}
                  <div>
                    <p className="font-semibold">
                      {cert.status === "issued" ? "Sertifikat terverifikasi" : "Sertifikat dalam proses register"}
                    </p>
                    <p className="text-xs text-white/80">
                      Data ditemukan pada basis data SIMDIKLAT PMI Kota Cilegon
                    </p>
                  </div>
                </div>

                <dl className="divide-y divide-ink-100">
                  {[
                    ["Nama peserta", cert.registrations?.full_name],
                    ["Asal / unit", cert.registrations?.origin],
                    ["No. registrasi", cert.registrations?.reg_no],
                    ["Kegiatan", cert.kegiatan?.name],
                    ["Angkatan", cert.kegiatan?.batch],
                    ["PIN", cert.pin_number],
                    ["Nomor sertifikat", cert.cert_number ?? "belum diterbitkan"],
                    ["Tanggal terbit", formatDate(cert.issued_date)],
                    ["Ditandatangani", cert.signed_by],
                  ].map(([label, value]) => (
                    <div key={String(label)} className="grid grid-cols-[150px_1fr] gap-4 px-6 py-3 text-sm">
                      <dt className="text-ink-500">{label}</dt>
                      <dd className="font-medium text-ink-900">{value || "—"}</dd>
                    </div>
                  ))}
                </dl>

                <div className="border-t border-ink-100 bg-ink-50 px-6 py-3 text-[11px] text-ink-500">
                  Verifikasi berjenjang: PMI Kota Cilegon → PMI Provinsi Banten → Badiklat PMI Pusat.
                </div>
              </div>
            ) : (
              <div className="card flex flex-col items-center gap-2 px-6 py-10 text-center">
                <XCircle className="h-10 w-10 text-pmi-500" />
                <p className="font-semibold text-ink-900">PIN tidak ditemukan</p>
                <p className="max-w-sm text-sm text-ink-500">
                  Periksa kembali PIN pada sertifikat Anda atau hubungi Markas PMI Kota Cilegon untuk
                  konfirmasi.
                </p>
              </div>
            )}
          </div>
        )}

        <div className="mt-10 grid gap-3 sm:grid-cols-3">
          {[
            { t: "PIN unik", d: "Setiap peserta memiliki PIN yang tercatat pada register." },
            { t: "Register berjenjang", d: "Disetujui PMI Provinsi Banten dan Badiklat Pusat." },
            { t: "Arsip digital", d: "Tersimpan pada 24 dokumen kelengkapan Diklat." },
          ].map((f) => (
            <div key={f.t} className="rounded-lg border border-ink-200 bg-white p-3">
              <p className="text-xs font-semibold text-ink-800">{f.t}</p>
              <p className="mt-1 text-[11px] text-ink-500">{f.d}</p>
            </div>
          ))}
        </div>
      </main>

      <footer className="border-t border-ink-200 py-6 text-center text-[11px] text-ink-400">
        © {new Date().getFullYear()} Palang Merah Indonesia — Kota Cilegon
      </footer>
    </div>
  );
}
