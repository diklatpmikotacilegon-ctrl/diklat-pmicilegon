"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { AlertTriangle, RotateCcw, LogIn } from "lucide-react";
import { laporGalat } from "@/app/actions/galat";

/**
 * Batas galat tingkat akar.
 *
 * Sebelumnya hanya ada `app/(app)/error.tsx` dan `app/global-error.tsx`.
 * `global-error` HANYA dipakai bila layout akar gagal; sedangkan
 * `app/(app)/error.tsx` berada DI DALAM `app/(app)/layout.tsx`, sehingga
 * kegagalan layout tersebut (mis. query profil/unit/notifikasi melempar, atau
 * sesi kedaluwarsa di tengah render) tidak tertangkap boundary mana pun dan
 * langsung jatuh ke layar "Aplikasi gagal dimuat" yang nyaris tanpa petunjuk.
 *
 * Berkas ini berada di akar segmen sehingga membungkus `(app)/layout.tsx`,
 * `login`, `daftar`, dan `cek-sertifikat`. Karena root layout TIDAK gagal,
 * aplikasi tetap bisa menampilkan pesan Bahasa Indonesia yang kontekstual
 * beserta tombol pemulihan — persis yang dibutuhkan saat produksi bermasalah.
 *
 * Sengaja memakai gaya inline: bila error.tsx dirender, Tailwind/CSS bisa saja
 * belum termuat, dan pesan galat tetap harus terbaca.
 */
export default function RootError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const pathname = usePathname();

  // Rute publik memakai pesan yang sama untuk semua orang. Pesan mentah dari
  // Supabase bisa menyebut nama tabel/kolom, jadi hanya ditampilkan pada
  // halaman internal yang sudah di balik login.
  const RUTE_PUBLIK = ["/login", "/daftar", "/cek-sertifikat"];
  const publik = RUTE_PUBLIK.some((r) => pathname === r || pathname?.startsWith(`${r}/`));

  useEffect(() => {
    console.error("[SIMDIKLAT] Galat render akar:", error);
    // Sama seperti batas galat (app): rekam ke audit_logs supaya penyebabnya
    // masih bisa ditelusuri setelah log Vercel kedaluwarsa.
    void laporGalat({
      digest: error.digest ?? null,
      pesan: error.message,
      halaman: pathname,
      jejak: error.stack ?? null,
    }).catch(() => null);
  }, [error, pathname]);

  const card: React.CSSProperties = {
    width: "100%",
    maxWidth: 480,
    background: "#fff",
    border: "1px solid #e2e8f0",
    borderRadius: 12,
    padding: 28,
    boxShadow: "0 1px 3px rgba(15, 23, 42, .08)",
    fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif",
  };
  const button: React.CSSProperties = {
    display: "inline-flex",
    alignItems: "center",
    gap: 8,
    border: 0,
    borderRadius: 8,
    padding: "10px 16px",
    fontSize: 14,
    fontWeight: 600,
    cursor: "pointer",
    textDecoration: "none",
  };

  return (
    <div
      style={{
        display: "grid",
        placeItems: "center",
        minHeight: "100vh",
        padding: 24,
        background: "#f8fafc",
      }}
    >
      <div style={card}>
        <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
          <span
            style={{
              display: "grid",
              placeItems: "center",
              width: 40,
              height: 40,
              flex: "0 0 auto",
              borderRadius: "50%",
              background: "#fef2f2",
              color: "#dc2626",
            }}
          >
            <AlertTriangle style={{ width: 20, height: 20 }} />
          </span>
          <div style={{ minWidth: 0 }}>
            <h1 style={{ margin: 0, fontSize: 17, color: "#0f172a" }}>
              Aplikasi gagal memuat dasbor
            </h1>
            <p style={{ margin: "6px 0 0", fontSize: 14, lineHeight: 1.6, color: "#475569" }}>
              Sebagian data sesi Anda tidak dapat dibaca. Ini biasanya gangguan
              sementara pada koneksi basis data. Coba muat ulang; bila tetap
              gagal, keluar lalu masuk kembali.
            </p>
            {error.digest && (
              <p style={{ margin: "8px 0 0", fontFamily: "monospace", fontSize: 11, color: "#94a3b8" }}>
                Kode galat: {error.digest}
              </p>
            )}
            {!publik && (
            <p
              style={{
                margin: "10px 0 0",
                padding: "8px 10px",
                borderRadius: 8,
                background: "#f8fafc",
                border: "1px solid #e2e8f0",
                fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
                fontSize: 11,
                lineHeight: 1.6,
                color: "#334155",
                wordBreak: "break-word",
              }}
            >
              {error.message || "(tanpa pesan)"}
            </p>
            )}
          </div>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 20 }}>
          <button onClick={reset} style={{ ...button, background: "#c73030", color: "#fff" }}>
            <RotateCcw style={{ width: 16, height: 16 }} /> Coba lagi
          </button>
          <a
            href="/login"
            style={{ ...button, background: "#fff", color: "#334155", border: "1px solid #cbd5e1" }}
          >
            <LogIn style={{ width: 16, height: 16 }} /> Masuk ulang
          </a>
        </div>
      </div>
    </div>
  );
}
