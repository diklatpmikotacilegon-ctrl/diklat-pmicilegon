"use server";

import { catatGalatHalaman } from "@/lib/galat";

/**
 * Server action pelaporan galat render.
 *
 * Dipanggil oleh `error.tsx` ketika sebuah halaman gagal dirender. Menerima
 * rincian apa adanya dari klien — nilainya hanya ditulis ke tabel audit dengan
 * panjang dibatasi, dan tidak pernah dipakai untuk mengubah data lain. Tidak
 * memeriksa peran: galat bisa terjadi pada pengguna mana pun, termasuk saat
 * sesi sedang rusak (justru kasus yang paling perlu tercatat).
 */
export async function laporGalat(detail: {
  digest?: string | null;
  pesan?: string | null;
  halaman?: string | null;
  jejak?: string | null;
}) {
  await catatGalatHalaman({
    digest: detail.digest ?? null,
    pesan: detail.pesan ?? "(tanpa pesan)",
    halaman: detail.halaman ?? null,
    jejak: detail.jejak ?? null,
  });
  return { ok: true as const };
}
