import { cn } from "@/lib/utils";

/** Grafik batang sederhana berbasis CSS — tanpa dependency chart. */
export function BarChart({
  data,
  max,
  height = 160,
  format = (v: number) => String(v),
}: {
  data: { label: string; value: number; tone?: string }[];
  max?: number;
  height?: number;
  format?: (v: number) => string;
}) {
  const peak = max ?? Math.max(...data.map((d) => d.value), 1);
  return (
    <div className="flex items-end gap-2" style={{ height }}>
      {data.map((d) => (
        <div key={d.label} className="group flex min-w-0 flex-1 flex-col items-center gap-1.5">
          <span className="text-[10px] font-medium text-ink-500 opacity-0 transition group-hover:opacity-100">
            {format(d.value)}
          </span>
          <div className="flex w-full flex-1 items-end">
            <div
              className={cn("w-full rounded-t-md bg-pmi-500 transition-all", d.tone)}
              style={{ height: `${Math.max(2, (d.value / peak) * 100)}%` }}
              title={`${d.label}: ${format(d.value)}`}
            />
          </div>
          <span className="w-full truncate text-center text-[10px] text-ink-400">{d.label}</span>
        </div>
      ))}
    </div>
  );
}

export function Donut({
  segments,
  size = 132,
  thickness = 14,
  centerLabel,
  centerValue,
}: {
  segments: { label: string; value: number; color: string }[];
  size?: number;
  thickness?: number;
  centerLabel?: string;
  centerValue?: string;
}) {
  const total = segments.reduce((a, s) => a + s.value, 0) || 1;
  const r = (size - thickness) / 2;
  const c = 2 * Math.PI * r;
  let offset = 0;

  return (
    <div className="flex items-center gap-5">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="shrink-0">
        <g transform={`rotate(-90 ${size / 2} ${size / 2})`}>
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke="#eceef2"
            strokeWidth={thickness}
          />
          {segments.map((s) => {
            const len = (s.value / total) * c;
            const el = (
              <circle
                key={s.label}
                cx={size / 2}
                cy={size / 2}
                r={r}
                fill="none"
                stroke={s.color}
                strokeWidth={thickness}
                strokeDasharray={`${len} ${c - len}`}
                strokeDashoffset={-offset}
                strokeLinecap="butt"
              />
            );
            offset += len;
            return el;
          })}
        </g>
        <text
          x="50%"
          y="47%"
          textAnchor="middle"
          className="fill-ink-950 text-lg font-bold"
          style={{ fontSize: 20 }}
        >
          {centerValue}
        </text>
        <text
          x="50%"
          y="60%"
          textAnchor="middle"
          className="fill-ink-400"
          style={{ fontSize: 10 }}
        >
          {centerLabel}
        </text>
      </svg>
      <ul className="space-y-2">
        {segments.map((s) => (
          <li key={s.label} className="flex items-center gap-2 text-xs">
            <span className="h-2.5 w-2.5 rounded-sm" style={{ background: s.color }} />
            <span className="text-ink-600">{s.label}</span>
            <span className="font-semibold text-ink-900">{s.value}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function ScoreScale({ value, max = 100 }: { value: number; max?: number }) {
  const pct = (value / max) * 100;
  const tone =
    pct >= 85 ? "bg-emerald-500" : pct >= 75 ? "bg-sky-500" : pct >= 65 ? "bg-amber-500" : "bg-pmi-500";
  return (
    <div className="flex items-center gap-2">
      <div className="h-1.5 w-16 overflow-hidden rounded-full bg-ink-100">
        <div className={cn("h-full rounded-full", tone)} style={{ width: `${pct}%` }} />
      </div>
      <span className="text-xs font-medium tabular-nums text-ink-700">{value.toFixed(2)}</span>
    </div>
  );
}
