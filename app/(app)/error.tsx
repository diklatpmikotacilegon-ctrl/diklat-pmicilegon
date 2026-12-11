"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, RotateCcw, Home } from "lucide-react";

/**
 * Batas galat untuk seluruh halaman di dalam grup (app).
 *
 * Sebelumnya aplikasi tidak punya `error.tsx` sama sekali, sehingga kegagalan
 * server (mis. RLS menolak query) berakhir sebagai layar putih Next.js tanpa
 * penjelasan. Sekarang pengguna melihat pesan bahasa Indonesia, bisa mencoba
 * ulang, dan detail teknisnya tetap dicatat di konsol untuk diagnosis.
 */
export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[SIMDIKLAT] Galat halaman:", error);
  }, [error]);

  return (
    <div className="flex min-h-[60vh] items-center justify-center p-6">
      <div className="w-full max-w-lg rounded-xl border border-ink-200 bg-white p-6 shadow-sm">
        <div className="flex items-start gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-red-50 text-red-600">
            <AlertTriangle className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <h1 className="text-base font-semibold text-ink-950">Terjadi gangguan saat memuat halaman</h1>
            <p className="mt-1 text-sm text-ink-500">
              Data belum dapat ditampilkan. Ini biasanya gangguan sementara pada koneksi
              basis data. Silakan coba lagi; bila tetap gagal, hubungi administrator.
            </p>
            {error.digest && (
              <p className="mt-2 font-mono text-[11px] text-ink-400">Kode galat: {error.digest}</p>
            )}
          </div>
        </div>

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
