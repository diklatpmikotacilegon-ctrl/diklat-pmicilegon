import type { UserRole } from "@/lib/supabase/types";

export type NotificationKind = "info" | "success" | "warning" | "danger";

export type NotificationInput = {
  recipientId?: string | null;
  roleAudience?: UserRole | null;
  kind?: NotificationKind;
  title: string;
  body?: string | null;
  href?: string | null;
  entity?: string | null;
  entityId?: string | null;
};

type InsertResult = { error: { message: string } | null };

type NotifClient = {
  from: (table: "notifications") => {
    insert: (rows: Record<string, unknown> | Record<string, unknown>[]) => PromiseLike<InsertResult>;
  };
};

/**
 * Kirim notifikasi in-app. Tidak pernah melempar error ke pemanggil:
 * kegagalan notifikasi tidak boleh membatalkan aksi bisnis utama.
 */
export async function notify(supabase: NotifClient, input: NotificationInput) {
  const row = {
    recipient_id: input.recipientId ?? null,
    role_audience: input.roleAudience ?? null,
    kind: input.kind ?? "info",
    title: input.title,
    body: input.body ?? null,
    href: input.href ?? null,
    entity: input.entity ?? null,
    entity_id: input.entityId ?? null,
  };

  // minimal satu target harus terisi (constraint DB)
  if (!row.recipient_id && !row.role_audience) return { ok: false };

  try {
    const { error } = await supabase.from("notifications").insert(row);
    return { ok: !error, error: error?.message };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

export const KIND_STYLE: Record<NotificationKind, { dot: string; badge: string; label: string }> = {
  info: { dot: "bg-sky-500", badge: "bg-sky-100 text-sky-700", label: "Info" },
  success: { dot: "bg-emerald-500", badge: "bg-emerald-100 text-emerald-700", label: "Selesai" },
  warning: { dot: "bg-amber-500", badge: "bg-amber-100 text-amber-700", label: "Perhatian" },
  danger: { dot: "bg-red-500", badge: "bg-red-100 text-red-700", label: "Penting" },
};
