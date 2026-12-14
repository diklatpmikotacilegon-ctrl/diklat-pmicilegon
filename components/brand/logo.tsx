import { cn } from "@/lib/utils";

/**
 * Logo resmi SIMDIKLAT — Badiklat PMI Kota Cilegon.
 *
 * Berkas sumber: lampiran pengguna `SIMDIKLAT LOGO.jpeg` (1500×1500, CMYK).
 * Telah dikonversi ke sRGB memakai profil ICC aslinya agar merah badge tidak
 * berubah saat dirender browser, lalu disimpan sebagai:
 *
 * - `public/brand/simdiklat-logo.png` (512 px, 114 KB) — dipakai UI harian,
 *   tampil maksimal 56 px, jadi ukuran ini sudah tajam bahkan di layar retina.
 * - `public/brand/simdiklat-logo-900.png` (900 px, 283 KB) — dipakai lembar
 *   sertifikat cetak agar tajam saat diekspor PDF.
 *
 * Logo memiliki latar putih penuh (bukan transparan), jadi pembungkusnya diberi
 * latar putih + sedikit padding agar cincin badge tidak menyentuh tepi kotak.
 *
 * Sengaja memakai `<img>` biasa, bukan `next/image`: pengoptimal gambar
 * (`/_next/image`) menjawab 500 di runtime produksi sehingga logo hilang.
 */
export function Logo({
  className,
  size = 36,
  variant = "compact",
}: {
  className?: string;
  size?: number;
  /** `compact` (512 px) untuk UI; `print` (900 px) untuk sertifikat. */
  variant?: "compact" | "print";
}) {
  const src =
    variant === "print" ? "/brand/simdiklat-logo-900.png" : "/brand/simdiklat-logo.png";

  return (
    <span
      className={cn(
        // Logo sudah membawa bidang putih sendiri, jadi tanpa bayangan/ring:
        // di atas kertas putih ia menyatu, di atas sidebar gelap ia menjadi
        // ubin putih yang bersih.
        "inline-grid shrink-0 place-items-center overflow-hidden rounded-lg bg-white",
        className
      )}
      style={{ width: size, height: size }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt="Logo Badiklat PMI Kota Cilegon"
        width={size}
        height={size}
        className="h-full w-full object-contain p-[3%]"
        loading="eager"
        decoding="async"
      />
    </span>
  );
}

export function BrandLockup({
  compact = false,
  className,
}: {
  compact?: boolean;
  className?: string;
}) {
  return (
    <div className={cn("flex items-center gap-3", className)}>
      <Logo size={compact ? 32 : 40} />
      <div className="leading-tight">
        <p className={cn("font-bold text-ink-950", compact ? "text-sm" : "text-base")}>
          SIMDIKLAT
        </p>
        <p className={cn("text-ink-500", compact ? "text-[11px]" : "text-xs")}>
          PMI Kota Cilegon
        </p>
      </div>
    </div>
  );
}
