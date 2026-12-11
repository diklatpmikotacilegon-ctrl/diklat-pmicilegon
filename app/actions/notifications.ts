"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

/** Tandai satu notifikasi sudah dibaca. */
export async function markNotificationRead(id: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, message: "Sesi Anda sudah berakhir. Masuk ulang." };

  const { error } = await supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("id", id);

  revalidatePath("/notifikasi");
  return { ok: !error, message: error?.message };
}

/** Tandai semua notifikasi yang terlihat pengguna sebagai sudah dibaca. */
export async function markAllNotificationsRead() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, message: "Sesi Anda sudah berakhir. Masuk ulang." };

  const { data: prof } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();

  const { error } = await supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .is("read_at", null)
    .or(`recipient_id.eq.${user.id}${prof?.role ? `,role_audience.eq.${prof.role}` : ""}`);

  revalidatePath("/notifikasi");
  return { ok: !error, message: error?.message };
}
