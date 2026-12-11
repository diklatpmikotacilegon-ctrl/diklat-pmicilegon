import Link from "next/link";
import { Compass, Home, SearchX } from "lucide-react";

export const metadata = { title: "Halaman tidak ditemukan" };

/**
 * Halaman 404 tingkat akar. Tanpa berkas ini, `notFound()` (mis. saat membuka
 * sertifikat yang bukan milik pengguna) menampilkan layar bawaan Next.js.
 */
export default function NotFound() {
  return (
    <main className="grid min-h-screen place-items-center bg-ink-50 p-6">
      <div className="w-full max-w-lg rounded-xl border border-ink-200 bg-white p-8 text-center shadow-sm">
        <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-pmi-50 text-pmi-600">
          <SearchX className="h-6 w-6" />
        </span>
        <p className="mt-4 font-mono text-xs tracking-widest text-ink-400">GALAT 404</p>
        <h1 className="mt-1 text-lg font-semibold text-ink-950">Halaman tidak ditemukan</h1>
        <p className="mt-2 text-sm text-ink-500">
          Tautan yang Anda buka mungkin sudah dipindahkan, atau Anda tidak memiliki akses
          ke halaman tersebut. Periksa kembali alamatnya.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Link href="/dashboard" className="btn-primary">
            <Home className="h-4 w-4" /> Ke dasbor
          </Link>
          <Link href="/kegiatan" className="btn-secondary">
            <Compass className="h-4 w-4" /> Lihat kegiatan
          </Link>
        </div>
      </div>
    </main>
  );
}
