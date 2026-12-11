import { getSession } from "@/lib/auth";
import { Sidebar } from "@/components/layout/sidebar";
import { Topbar } from "@/components/layout/topbar";

/**
 * Layout cangkang aplikasi.
 *
 * PENTING: layout ini TIDAK dilindungi `app/(app)/error.tsx`, karena boundary
 * tersebut berada di dalam layout yang sama. Bila satu query di sini melempar,
 * MESIN render Next menyerahkan segalanya ke `global-error` dan pengguna hanya
 * melihat "Aplikasi gagal dimuat" tanpa jalan keluar. Karena itu setiap data
 * pelengkap (nama unit, notifikasi) dibaca secara defensif: kegagalannya hanya
 * menghilangkan detail, bukan menggagalkan seluruh dasbor.
 */
export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { profile, user, supabase } = await getSession();

  // Nama unit bersifat kosmetik — kegagalan query tidak boleh mematikan shell.
  let unitName: string | null = null;
  if (profile.unit_id) {
    try {
      const { data: unit } = await supabase
        .from("units")
        .select("name")
        .eq("id", profile.unit_id)
        .maybeSingle();
      unitName = unit?.name ?? null;
    } catch (e) {
      console.error("[SIMDIKLAT] Gagal membaca unit:", e);
    }
  }

  // Notifikasi juga pelengkap; batasi bentuk query agar tidak bergantung pada
  // operator `.or()` yang sensitif terhadap tipe `role_audience`.
  let notifications: Awaited<ReturnType<typeof bacaNotifikasi>> = [];
  try {
    notifications = await bacaNotifikasi();
  } catch (e) {
    console.error("[SIMDIKLAT] Gagal membaca notifikasi:", e);
  }

  async function bacaNotifikasi() {
    const { data, error } = await supabase
      .from("notifications")
      .select("id, kind, title, body, href, read_at, created_at")
      .or(`recipient_id.eq.${user.id},role_audience.eq.${profile.role}`)
      .order("created_at", { ascending: false })
      .limit(8);

    if (error) {
      console.error("[SIMDIKLAT] Notifikasi error:", error.message);
      return [];
    }
    return data ?? [];
  }

  const unreadCount = notifications.filter((n) => !n.read_at).length;

  return (
    <div className="min-h-screen bg-ink-50">
      <Sidebar
        role={profile.role}
        fullName={profile.full_name}
        unitName={unitName}
        unreadCount={unreadCount}
      />
      <div className="lg:pl-64">
        <Topbar
          fullName={profile.full_name}
          email={user.email}
          role={profile.role}
          notifications={notifications}
          unreadCount={unreadCount}
        />
        <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:py-8">{children}</main>
      </div>
    </div>
  );
}
