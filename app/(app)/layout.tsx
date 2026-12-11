import { getSession } from "@/lib/auth";
import { Sidebar } from "@/components/layout/sidebar";
import { Topbar } from "@/components/layout/topbar";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { profile, user, supabase } = await getSession();

  const { data: unit } = profile.unit_id
    ? await supabase.from("units").select("name").eq("id", profile.unit_id).maybeSingle()
    : { data: null };

  const { data: notifData } = await supabase
    .from("notifications")
    .select("id, kind, title, body, href, read_at, created_at")
    .or(`recipient_id.eq.${user.id},role_audience.eq.${profile.role}`)
    .order("created_at", { ascending: false })
    .limit(8);

  const notifications = notifData ?? [];
  const unreadCount = notifications.filter((n) => !n.read_at).length;

  return (
    <div className="min-h-screen bg-ink-50">
      <Sidebar
        role={profile.role}
        fullName={profile.full_name}
        unitName={unit?.name ?? null}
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
