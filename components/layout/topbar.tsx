import { LogOut } from "lucide-react";
import { logout } from "@/app/actions/auth";
import { NotificationBell, type NotifItem } from "@/components/layout/notification-bell";
import { ROLE_BADGE, ROLE_LABEL } from "@/lib/constants";
import type { UserRole } from "@/lib/supabase/types";
import { initials } from "@/lib/utils";

export function Topbar({
  fullName,
  email,
  role,
  notifications = [],
  unreadCount = 0,
}: {
  fullName: string;
  email?: string;
  role: UserRole;
  notifications?: NotifItem[];
  unreadCount?: number;
}) {
  return (
    <header className="sticky top-0 z-10 hidden h-16 items-center justify-between border-b border-ink-200 bg-white/90 px-6 backdrop-blur lg:flex">
      <div>
        <p className="text-sm font-medium text-ink-500">
          Sistem Manajemen Pendidikan dan Latihan
        </p>
        <p className="text-xs text-ink-400">Palang Merah Indonesia — Kota Cilegon</p>
      </div>

      <div className="flex items-center gap-3">
        <span className={`badge ${ROLE_BADGE[role] ?? "bg-ink-100 text-ink-700"}`}>
          {ROLE_LABEL[role] ?? role ?? "Tanpa peran"}
        </span>
        <NotificationBell items={notifications} />
        {unreadCount > 0 && (
          <span className="sr-only">{unreadCount} notifikasi belum dibaca</span>
        )}
        <div className="flex items-center gap-2.5 border-l border-ink-200 pl-3">
          <div className="grid h-9 w-9 place-items-center rounded-full bg-pmi-100 text-sm font-semibold text-pmi-700">
            {initials(fullName)}
          </div>
          <div className="leading-tight">
            <p className="max-w-[180px] truncate text-sm font-medium text-ink-900">{fullName}</p>
            <p className="max-w-[180px] truncate text-xs text-ink-400">{email}</p>
          </div>
          <form action={logout}>
            <button
              type="submit"
              className="ml-1 rounded-lg p-2 text-ink-400 hover:bg-ink-100 hover:text-pmi-600"
              title="Keluar"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </form>
        </div>
      </div>
    </header>
  );
}
