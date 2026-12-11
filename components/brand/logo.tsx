import Image from "next/image";
import { cn } from "@/lib/utils";

/**
 * Logo resmi PMI Kota Cilegon.
 *
 * Berkas sumber: Google Drive id `1J5-rHardiXeC7n3Mt6u5VO9-B-9tRdHz`
 * (PMIlogo.png). Sudah dipangkas dari kanvas lebar menjadi persegi dan
 * disimpan di `public/brand/pmi-logo.png` agar tidak bergantung pada izin
 * Drive saat runtime.
 */
export function Logo({ className, size = 36 }: { className?: string; size?: number }) {
  return (
    <span
      className={cn("inline-grid shrink-0 place-items-center overflow-hidden rounded-lg bg-white shadow-sm ring-1 ring-ink-150", className)}
      style={{ width: size, height: size }}
    >
      <Image
        src="/brand/pmi-logo.png"
        alt="Logo PMI"
        width={size}
        height={size}
        // Berkas hanya 46 KB dan ditampilkan maksimal 56 px. Melewati
        // pengoptimal gambar membuat logo tetap tampil walau `sharp` tidak
        // tersedia di runtime (sebelumnya /_next/image menjawab 500).
        unoptimized
        className="h-full w-full object-contain p-[6%]"
        priority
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
