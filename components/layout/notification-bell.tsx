"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Bell, Check, Inbox } from "lucide-react";
import { markAllNotificationsRead, markNotificationRead } from "@/app/actions/notifications";
import { KIND_STYLE, type NotificationKind } from "@/lib/notifications";
import { cn } from "@/lib/utils";

export type NotifItem = {
  id: string;
  kind: string;
  title: string;
  body: string | null;
  href: string | null;
  read_at: string | null;
  created_at: string;
};

function timeAgo(iso: string) {
  const t = new Date(iso).getTime();
  // Tanggal tidak valid (null/"" dari DB) sebelumnya menghasilkan "Invalid Date"
  // yang tercetak apa adanya ke pengguna.
  if (Number.isNaN(t)) return "—";
  const diff = Date.now() - t;
  const m = Math.floor(diff / 60000);
  if (m < 1) return "baru saja";
  if (m < 60) return `${m} menit lalu`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} jam lalu`;
  const d = Math.floor(h / 24);
  if (d < 30) return `${d} hari lalu`;
  return new Date(iso).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
}

export function NotificationBell({ items }: { items: NotifItem[] }) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const router = useRouter();
  const unread = items.filter((i) => !i.read_at).length;

  return (
    <div className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        className="relative grid h-9 w-9 place-items-center rounded-full text-ink-500 transition hover:bg-ink-100 hover:text-ink-800"
        aria-label={`Notifikasi${unread ? `, ${unread} belum dibaca` : ""}`}
        aria-expanded={open}
      >
        <Bell className="h-[18px] w-[18px]" />
        {unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-pmi-600 px-1 text-[10px] font-bold text-white">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-20" onClick={() => setOpen(false)} aria-hidden />
          <div className="absolute right-0 z-30 mt-2 w-[min(92vw,22rem)] overflow-hidden rounded-xl border border-ink-200 bg-white shadow-lg">
            <div className="flex items-center justify-between gap-2 border-b border-ink-100 px-4 py-2.5">
              <p className="text-sm font-semibold text-ink-900">Notifikasi</p>
              {unread > 0 && (
                <button
                  disabled={pending}
                  onClick={() =>
                    start(async () => {
                      await markAllNotificationsRead();
                      router.refresh();
                    })
                  }
                  className="text-[11px] font-medium text-pmi-600 hover:underline disabled:opacity-50"
                >
                  Tandai semua dibaca
                </button>
              )}
            </div>

            <div className="max-h-[22rem] overflow-y-auto">
              {items.length === 0 ? (
                <div className="flex flex-col items-center gap-2 px-4 py-10 text-center">
                  <Inbox className="h-6 w-6 text-ink-300" />
                  <p className="text-xs text-ink-500">Belum ada notifikasi.</p>
                </div>
              ) : (
                <ul className="divide-y divide-ink-100">
                  {items.map((n) => {
                    const style = KIND_STYLE[(n.kind as NotificationKind) ?? "info"] ?? KIND_STYLE.info;
                    const body = (
                      <div className="flex gap-2.5">
                        <span className={cn("mt-1.5 h-2 w-2 shrink-0 rounded-full", style.dot)} />
                        <div className="min-w-0">
                          <p className={cn("text-xs leading-snug", n.read_at ? "text-ink-600" : "font-semibold text-ink-900")}>
                            {n.title}
                          </p>
                          {n.body && <p className="mt-0.5 line-clamp-2 text-[11px] text-ink-500">{n.body}</p>}
                          <p className="mt-1 text-[10px] text-ink-400">{timeAgo(n.created_at)}</p>
                        </div>
                        {!n.read_at && <span className="ml-auto mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-pmi-600" />}
                      </div>
                    );

                    return (
                      <li key={n.id} className={cn("px-4 py-2.5 transition hover:bg-ink-50", !n.read_at && "bg-pmi-50/40")}>
                        <div
                          onClick={() =>
                            start(async () => {
                              if (!n.read_at) await markNotificationRead(n.id);
                              setOpen(false);
                              if (n.href) router.push(n.href);
                              else router.refresh();
                            })
                          }
                          role={n.href ? "link" : undefined}
                          className="cursor-pointer"
                        >
                          {body}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            <Link
              href="/notifikasi"
              onClick={() => setOpen(false)}
              className="flex items-center justify-center gap-1.5 border-t border-ink-100 px-4 py-2.5 text-xs font-medium text-pmi-600 hover:bg-pmi-50"
            >
              <Check className="h-3.5 w-3.5" /> Lihat semua notifikasi
            </Link>
          </div>
        </>
      )}
    </div>
  );
}
