import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Galat tipe dan pelanggaran ESLint harus menggagalkan build. Sebelumnya
  // `ignoreDuringBuilds: true` membuat seluruh aturan lint dilewati, sehingga
  // import mati dan variabel tak terpakai menumpuk tanpa terdeteksi.
  eslint: { ignoreDuringBuilds: false },
  typescript: { ignoreBuildErrors: false },

  experimental: {
    serverActions: {
      // Default Next.js hanya 1 MB. Semua unggahan lewat Server Action, jadi
      // berkas yang lebih besar dari 1 MB selalu gagal di lapisan framework
      // sebelum kode unggah sempat berjalan — inilah sebab "semua unggahan
      // gagal" walaupun bucket, policy, dan kode aplikasi sudah benar.
      // Samakan dengan batas bucket `dokumen-register` (20 MB) + ruang untuk
      // overhead multipart.
      bodySizeLimit: "21mb",
    },
  },
};

export default nextConfig;
