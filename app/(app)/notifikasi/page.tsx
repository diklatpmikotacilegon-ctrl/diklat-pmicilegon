import Link from "next/link";
import { BellRing, Inbox } from "lucide-react";
import { getSession } from "@/lib/auth";
import { KIND_STYLE, type NotificationKind } from "@/lib/notifications";
import { EmptyState, PageHeader, SectionCard } from "@/components/ui/page";
import { MarkAllReadButton } from "./mark-all-read";

export const metadata = { title: "Notifikasi" };

function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default async function NotifikasiPage() {
  const { supabase, user, profile } = await getSession();

  const { data } = await supabase
    .from("notifications")
    .select("*")
    .or(`recipient_id.eq.${user.id},role_audience.eq.${profile.role}`)
    .order("created_at", { ascending: false })
    .limit(100);

  const items = data ?? [];
  const unread = items.filter((n) => !n.read_at).length;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Pemberitahuan"
        title="Notifikasi"
        description="Pemberitahuan otomatis untuk status seleksi, kelulusan, sertifikat, verifikasi dokumen, dan pengajuan register."
      >
        {unread > 0 && <MarkAllReadButton />}
      </PageHeader>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="card card-pad">
          <p className="label">Total</p>
          <p className="text-2xl font-bold text-ink-950">{items.length}</p>
        </div>
        <div className="card card-pad">
          <p className="label">Belum dibaca</p>
          <p className="text-2xl font-bold text-pmi-600">{unread}</p>
        </div>
        <div className="card card-pad">
          <p className="label">Sudah dibaca</p>
          <p className="text-2xl font-bold text-emerald-600">{items.length - unread}</p>
        </div>
      </div>

      <SectionCard title="Riwayat notifikasi" description="Terbaru di atas" bodyClassName="p-0">
        {items.length === 0 ? (
          <EmptyState
            icon={Inbox}
            title="Belum ada notifikasi"
            description="Notifikasi akan muncul saat status pendaftaran, nilai, sertifikat, atau verifikasi dokumen berubah."
          />
        ) : (
          <ul className="divide-y divide-ink-100">
            {items.map((n) => {
              const style = KIND_STYLE[(n.kind as NotificationKind) ?? "info"] ?? KIND_STYLE.info;
              return (
                <li key={n.id} className={n.read_at ? "px-5 py-4" : "bg-pmi-50/40 px-5 py-4"}>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex min-w-0 gap-3">
                      <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${style.dot}`} />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-ink-900">{n.title}</p>
                        {n.body && <p className="mt-0.5 text-xs text-ink-600">{n.body}</p>}
                        <p className="mt-1.5 text-[11px] text-ink-400">
                          {formatDateTime(n.created_at)}
                          {n.entity ? ` · ${n.entity}` : ""}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`badge ${style.badge}`}>{style.label}</span>
                      {n.href && (
                        <Link href={n.href} className="btn-ghost !px-2 !py-1 text-xs">
                          Buka
                        </Link>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </SectionCard>

      <p className="flex items-center gap-1.5 text-[11px] text-ink-400">
        <BellRing className="h-3.5 w-3.5" />
        Notifikasi disimpan di database dan hanya terlihat oleh penerima atau perannya.
      </p>
    </div>
  );
}
