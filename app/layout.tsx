import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "SIMDIKLAT — PMI Kota Cilegon",
    template: "%s · SIMDIKLAT PMI Cilegon",
  },
  description:
    "Sistem Manajemen Pendidikan dan Pelatihan (Diklat) Palang Merah Indonesia Kota Cilegon. Kelola pendaftaran, seleksi, penilaian KAP, sertifikasi, dan pelaporan dalam satu platform.",
  icons: {
    icon: [{ url: "/brand/simdiklat-logo.png", type: "image/png" }],
    apple: [{ url: "/brand/simdiklat-logo.png" }],
  },
  openGraph: {
    title: "SIMDIKLAT — PMI Kota Cilegon",
    description:
      "Sistem Manajemen Pendidikan dan Pelatihan Palang Merah Indonesia Kota Cilegon.",
    images: ["/brand/simdiklat-logo.png"],
  },
};

export const viewport: Viewport = {
  themeColor: "#c73030",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <body className="min-h-screen bg-ink-50 font-sans text-ink-900 antialiased">
        {children}
      </body>
    </html>
  );
}
