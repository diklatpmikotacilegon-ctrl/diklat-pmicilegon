import Link from "next/link";
import { Compass, Home, LogIn, SearchX } from "lucide-react";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Halaman tidak ditemukan" };
export const dynamic = "force-dynamic";

/**
 * Halaman 404 tingkat akar.
 *
 * Sebelumnya teksnya menyiratkan "Anda tidak punya akses", padahal 404 paling
 * sering hanya berarti alamatnya salah ketik atau sudah dipindahkan. Karena
 * aplikasi ini butuh sesi, halaman ini memeriksa sesi lebih dulu: pengguna
 * yang sudah masuk diarahkan ke dasbor, yang belum masuk diarahkan ke login
 * dengan `next` terisi agar tidak kehilangan konteks.
 */
export default async function NotFound() {
  let sudahMasuk = false;
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    sudahMasuk = Boolean(user);
  } catch {
    // Halaman 404 tidak boleh ikut gagal; anggap saja belum masuk.
    sudahMasuk = false;
  }

  return (
    <main className="grid min-h-screen place-items-center bg-ink-50 p-6">
      <div className="w-full max-w-lg rounded-xl border border-ink-200 bg-white p-8 text-center shadow-sm">
        <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-pmi-50 text-pmi-600">
          <SearchX className="h-6 w-6" />
        </span>
        <p className="mt-4 font-mono text-xs tracking-widest text-ink-400">GALAT 404</p>
        <h1 className="mt-1 text-lg font-semibold text-ink-950">Halaman tidak ditemukan</h1>
        <p className="mt-2 text-sm text-ink-500">
          Alamat yang Anda buka tidak ada atau sudah dipindahkan. Periksa kembali
          alamatnya, atau gunakan salah satu tautan di bawah ini.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          {sudahMasuk ? (
            <>
              <Link href="/dashboard" className="btn-primary">
                <Home className="h-4 w-4" /> Ke dasbor
              </Link>
              <Link href="/kegiatan" className="btn-secondary">
                <Compass className="h-4 w-4" /> Lihat kegiatan
              </Link>
            </>
          ) : (
            <>
              <Link href="/login?next=/dashboard" className="btn-primary">
                <LogIn className="h-4 w-4" /> Masuk
              </Link>
              <Link href="/cek-sertifikat" className="btn-secondary">
                <SearchX className="h-4 w-4" /> Cek sertifikat
              </Link>
            </>
          )}
        </div>
      </div>
    </main>
  );
}
