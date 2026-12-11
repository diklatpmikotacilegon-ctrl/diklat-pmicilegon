import Link from "next/link";
import { cn } from "@/lib/utils";

export function Tabs({
  items,
  current,
  basePath,
  param = "tab",
}: {
  items: { value: string; label: string; count?: number }[];
  current: string;
  basePath: string;
  param?: string;
}) {
  return (
    <div className="-mx-1 flex gap-1 overflow-x-auto pb-1">
      {items.map((item) => {
        const active = current === item.value;
        return (
          <Link
            key={item.value}
            href={`${basePath}?${param}=${item.value}`}
            className={cn(
              "flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm transition",
              active
                ? "bg-ink-950 font-medium text-white"
                : "text-ink-600 hover:bg-ink-100"
            )}
          >
            {item.label}
            {item.count !== undefined && (
              <span
                className={cn(
                  "rounded-full px-1.5 py-0.5 text-[10px] font-semibold",
                  active ? "bg-white/20 text-white" : "bg-ink-100 text-ink-500"
                )}
              >
                {item.count}
              </span>
            )}
          </Link>
        );
      })}
    </div>
  );
}
