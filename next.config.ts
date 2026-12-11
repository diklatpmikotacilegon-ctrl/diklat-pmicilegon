import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Galat tipe dan pelanggaran ESLint harus menggagalkan build. Sebelumnya
  // `ignoreDuringBuilds: true` membuat seluruh aturan lint dilewati, sehingga
  // import mati dan variabel tak terpakai menumpuk tanpa terdeteksi.
  eslint: { ignoreDuringBuilds: false },
  typescript: { ignoreBuildErrors: false },
};

export default nextConfig;
