import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { RegisterForm } from "./register-form";

export const metadata = { title: "Daftar Akun" };

export default function DaftarPage() {
  return (
    <div className="mx-auto flex min-h-screen max-w-lg flex-col justify-center px-5 py-10">
      <Link
        href="/login"
        className="mb-6 inline-flex items-center gap-1.5 text-sm font-medium text-ink-500 hover:text-ink-800"
      >
        <ArrowLeft className="h-4 w-4" /> Kembali ke halaman masuk
      </Link>

      <div className="flex items-center gap-3">
        <Logo size={40} />
        <div className="leading-tight">
          <p className="font-bold text-ink-950">SIMDIKLAT</p>
          <p className="text-xs text-ink-500">PMI Kota Cilegon</p>
        </div>
      </div>

      <h1 className="mt-6 text-2xl font-bold text-ink-950">Daftar akun relawan</h1>
      <p className="mt-1 text-sm text-ink-500">
        Buat akun untuk mengikuti Diklat, memantau nilai, dan mengunduh sertifikat Anda.
      </p>

      <RegisterForm />
    </div>
  );
}
