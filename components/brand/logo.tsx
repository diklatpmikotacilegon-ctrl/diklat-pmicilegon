import { cn } from "@/lib/utils";

/**
 * Logo resmi PMI Kota Cilegon.
 *
 * Berkas sumber: Google Drive id `1J5-rHardiXeC7n3Mt6u5VO9-B-9tRdHz`
 * (PMIlogo.png). Sudah dipangkas dari kanvas lebar menjadi persegi dan
 * disimpan di `public/brand/pmi-logo.png` (46 KB) agar tidak bergantung
 * pada izin Drive saat runtime.
 *
 * Sengaja memakai `<img>` biasa, bukan `next/image`: pengoptimal gambar
 * (`/_next/image`) menjawab 500 di runtime produksi sehingga logo hilang.
 * Untuk berkas 46 KB yang tampil maksimal 56 px, optimasi tidak diperlukan.
 */
export function Logo({ className, size = 36 }: { className?: string; size?: number }) {
  return (
    <span
      className={cn(
        "inline-grid shrink-0 place-items-center overflow-hidden rounded-lg bg-white shadow-sm ring-1 ring-ink-150",
        className
      )}
      style={{ width: size, height: size }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/brand/pmi-logo.png"
        alt="Logo PMI"
        width={size}
        height={size}
        className="h-full w-full object-contain p-[6%]"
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
