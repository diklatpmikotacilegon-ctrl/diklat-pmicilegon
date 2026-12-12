"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AlertTriangle, Copy, Home, RotateCcw } from "lucide-react";
import { laporGalat } from "@/app/actions/galat";

/**
 * Batas galat untuk seluruh halaman di dalam grup (app).
 *
 * Sebelumnya halaman hanya menampilkan "Terjadi gangguan …" beserta kode acak,
 * sehingga tidak ada cara mengetahui penyebabnya — bahkan untuk admin. Sekarang
 * pesan asli galat ikut ditampilkan (bisa disalin), dan jejaknya dicatat ke
 * `audit_logs` lewat server action agar bisa ditelusuri dari sisi server.
 *
 * Keputusan penting: pesan teknis DITAMPILKAN. Aplikasi ini dipakai panitia
 * internal, bukan publik, dan tanpa pesan aslinya setiap galat berubah menjadi
 * teka-teki. Bila kelak aplikasi dibuka untuk publik, sembunyikan bagian itu
 * dengan mengganti `tampilkanDetail` menjadi false.
 */
const tampilkanDetail = true;

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const pathname = usePathname();
  const [tersalin, setTersalin] = useState(false);

  useEffect(() => {
    console.error("[SIMDIKLAT] Galat halaman:", error);

    // Catat ke audit_logs (server) supaya admin bisa menelusuri tanpa
    // bergantung pada log Vercel yang cepat kedaluwarsa.
    void laporGalat({
      digest: error.digest ?? null,
      pesan: error.message,
      halaman: pathname,
      jejak: error.stack ?? null,
    }).catch(() => null);
  }, [error, pathname]);

  const rincian = [
    error.digest ? `Kode galat: ${error.digest}` : null,
    pathname ? `Halaman: ${pathname}` : null,
    `Pesan: ${error.message || "(tidak ada pesan)"}`,
  ]
    .filter(Boolean)
    .join("\n");

  async function salin() {
    try {
      await navigator.clipboard.writeText(rincian);
      setTersalin(true);
      setTimeout(() => setTersalin(false), 2000);
    } catch {
      // Clipboard bisa diblokir; pesan tetap terlihat di layar.
    }
  }

  return (
    <div className="flex min-h-[60vh] items-center justify-center p-6">
      <div className="w-full max-w-xl rounded-xl border border-ink-200 bg-white p-6 shadow-sm">
        <div className="flex items-start gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-red-50 text-red-600">
            <AlertTriangle className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <h1 className="text-base font-semibold text-ink-950">Terjadi gangguan saat memuat halaman</h1>
            <p className="mt-1 text-sm text-ink-500">
              Data belum dapat ditampilkan. Coba lagi terlebih dahulu — bila tetap gagal, kirimkan
              rincian di bawah kepada administrator.
            </p>
          </div>
        </div>

        {tampilkanDetail && (
          <div className="mt-4 rounded-lg border border-ink-150 bg-ink-50 p-3">
            <div className="flex items-start justify-between gap-2">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-500">
                Rincian teknis
              </p>
              <button
                type="button"
                onClick={salin}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-sky-700 hover:underline"
              >
                <Copy className="h-3 w-3" /> {tersalin ? "Tersalin" : "Salin"}
              </button>
            </div>
            <pre className="mt-1.5 overflow-x-auto whitespace-pre-wrap break-words font-mono text-[11px] leading-relaxed text-ink-700">
              {rincian}
            </pre>
            {(error.digest || pathname) && (
              <p className="mt-1.5 text-[10px] text-ink-400">
                Galat ini juga dicatat pada riwayat audit sistem agar dapat ditelusuri administrator.
              </p>
            )}
          </div>
        )}

        <div className="mt-5 flex flex-wrap gap-2">
          <button onClick={reset} className="btn-primary">
            <RotateCcw className="h-4 w-4" /> Coba lagi
          </button>
          <Link href="/dashboard" className="btn-secondary">
            <Home className="h-4 w-4" /> Kembali ke dasbor
          </Link>
        </div>
      </div>
    </div>
  );
}
