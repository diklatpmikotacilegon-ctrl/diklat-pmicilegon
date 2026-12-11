import Link from "next/link";
import { Suspense } from "react";
import { Logo } from "@/components/brand/logo";
import { LoginForm } from "./login-form";

export const metadata = { title: "Masuk" };

const FEATURES = [
  {
    title: "Pendaftaran & Seleksi",
    body: "Formulir peserta, verifikasi berkas, dan seleksi wawancara–kesehatan–fisik dalam satu alur.",
  },
  {
    title: "Penilaian KAP",
    body: "Nilai pengetahuan, sikap, dan keterampilan dihitung otomatis dengan bobot 40/20/40 dan SMK.",
  },
  {
    title: "Sertifikasi Terintegrasi",
    body: "Pengajuan register ke PMI Provinsi Banten dan Badiklat PMI Pusat lengkap dengan 24 dokumen wajib.",
  },
];

export default function LoginPage() {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1fr_1.1fr]">
      {/* Panel kiri: branding */}
      <div className="relative hidden flex-col justify-between overflow-hidden bg-pmi-700 p-10 text-white lg:flex">
        <div
          className="pointer-events-none absolute inset-0 opacity-25"
          style={{
            backgroundImage:
              "radial-gradient(circle at 20% 20%, #f2a8a8 0, transparent 45%), radial-gradient(circle at 80% 70%, #8b2222 0, transparent 50%)",
          }}
        />
        <div className="relative flex items-center gap-3">
          <Logo size={44} className="bg-white text-pmi-600" />
          <div className="leading-tight">
            <p className="text-lg font-bold">SIMDIKLAT</p>
            <p className="text-sm text-pmi-100">PMI Kota Cilegon</p>
          </div>
        </div>

        <div className="relative max-w-md">
          <p className="mb-3 inline-flex rounded-full bg-white/10 px-3 py-1 text-xs font-medium tracking-wide text-pmi-100">
            Satu platform untuk seluruh siklus Diklat
          </p>
          <h1 className="text-3xl font-bold leading-tight text-white">
            Kelola Pendidikan dan Pelatihan Relawan PMI secara terukur.
          </h1>
          <p className="mt-3 text-pmi-100">
            Dari pengumuman hingga sertifikat, setiap tahapan Diklat tercatat rapi dan
            siap diaudit oleh PMI Provinsi maupun Badiklat Pusat.
          </p>

          <ul className="mt-8 space-y-4">
            {FEATURES.map((f) => (
              <li key={f.title} className="flex gap-3">
                <span className="mt-1 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-white/15 text-xs font-semibold">
                  ✓
                </span>
                <div>
                  <p className="font-semibold text-white">{f.title}</p>
                  <p className="text-sm text-pmi-100">{f.body}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-xs text-pmi-200">
          Palang Merah Indonesia — Kota Cilegon · Banten
        </p>
      </div>

      {/* Panel kanan: form */}
      <div className="flex items-center justify-center px-5 py-10 sm:px-10">
        <div className="w-full max-w-md">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <Logo size={40} />
            <div className="leading-tight">
              <p className="font-bold text-ink-950">SIMDIKLAT</p>
              <p className="text-xs text-ink-500">PMI Kota Cilegon</p>
            </div>
          </div>

          <h2 className="text-2xl font-bold text-ink-950">Selamat datang kembali</h2>
          <p className="mt-1 text-sm text-ink-500">
            Masuk untuk mengelola kegiatan Diklat atau memantau progres Anda.
          </p>

          <Suspense fallback={null}>
            <LoginForm />
          </Suspense>

          <p className="mt-6 text-center text-sm text-ink-500">
            Belum punya akun?{" "}
            <Link href="/daftar" className="font-semibold text-pmi-600 hover:text-pmi-700">
              Daftar sebagai relawan
            </Link>
          </p>

          <div className="mt-8 rounded-lg border border-ink-200 bg-ink-50 p-3 text-xs text-ink-500">
            <p className="font-semibold text-ink-700">Akun demo untuk review:</p>
            <p className="mt-1">
              Admin: <code className="font-mono">admin@diklatpmi.test</code> · Peserta:{" "}
              <code className="font-mono">relawan@diklatpmi.test</code>
            </p>
            <p>
              Kata sandi: <code className="font-mono">Simdiklat2026!</code>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
