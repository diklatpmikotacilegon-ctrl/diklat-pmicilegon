import QRCode from "qrcode";

/**
 * Hasilkan QR code (data URL PNG) untuk verifikasi sertifikat.
 * Dipakai di halaman sertifikat peserta dan pratinjau cetak.
 */
export async function certificateQrDataUrl(pin: string, baseUrl?: string) {
  if (!pin) return null;

  const base = (baseUrl ?? process.env.NEXT_PUBLIC_APP_URL ?? "https://simdiklat-pmi-cilegon.vercel.app").replace(
    /\/$/,
    ""
  );
  const url = `${base}/cek-sertifikat?pin=${encodeURIComponent(pin)}`;

  try {
    return await QRCode.toDataURL(url, {
      errorCorrectionLevel: "M",
      margin: 1,
      width: 320,
      color: { dark: "#0f172a", light: "#ffffff" },
    });
  } catch {
    return null;
  }
}

export function certificateVerifyUrl(pin: string, baseUrl?: string) {
  const base = (baseUrl ?? process.env.NEXT_PUBLIC_APP_URL ?? "https://simdiklat-pmi-cilegon.vercel.app").replace(
    /\/$/,
    ""
  );
  return `${base}/cek-sertifikat?pin=${encodeURIComponent(pin)}`;
}
