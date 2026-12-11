"use client";

/**
 * Cadangan terakhir bila layout akar sendiri gagal dirender. Berkas ini harus
 * memuat <html> dan <body> sendiri karena menggantikan layout root.
 */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="id">
      <body style={{ margin: 0, fontFamily: "system-ui, sans-serif", background: "#f8fafc" }}>
        <div style={{ display: "grid", placeItems: "center", minHeight: "100vh", padding: 24 }}>
          <div
            style={{
              maxWidth: 480,
              background: "#fff",
              border: "1px solid #e2e8f0",
              borderRadius: 12,
              padding: 28,
            }}
          >
            <h1 style={{ fontSize: 17, margin: 0, color: "#0f172a" }}>
              Aplikasi gagal dimuat
            </h1>
            <p style={{ fontSize: 14, color: "#475569", lineHeight: 1.6 }}>
              Terjadi kesalahan tak terduga. Muat ulang halaman; bila masalah berlanjut,
              hubungi administrator SIMDIKLAT.
            </p>
            {error.digest && (
              <p style={{ fontFamily: "monospace", fontSize: 11, color: "#94a3b8" }}>
                Kode galat: {error.digest}
              </p>
            )}
            <button
              onClick={reset}
              style={{
                marginTop: 16,
                background: "#b91c1c",
                color: "#fff",
                border: 0,
                borderRadius: 8,
                padding: "10px 16px",
                fontSize: 14,
                cursor: "pointer",
              }}
            >
              Muat ulang
            </button>
          </div>
        </div>
      </body>
    </html>
  );
}
