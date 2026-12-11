import { cn } from "@/lib/utils";

export function Logo({ className, size = 36 }: { className?: string; size?: number }) {
  return (
    <span
      className={cn(
        "inline-grid shrink-0 place-items-center rounded-lg bg-pmi-600 text-white shadow-sm",
        className
      )}
      style={{ width: size, height: size }}
      aria-hidden
    >
      <svg
        viewBox="0 0 24 24"
        width={size * 0.62}
        height={size * 0.62}
        fill="currentColor"
        aria-hidden
      >
        <path d="M9.5 2h5v7.5H22v5h-7.5V22h-5v-7.5H2v-5h7.5z" />
      </svg>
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
