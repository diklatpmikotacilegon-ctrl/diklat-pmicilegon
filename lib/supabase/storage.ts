import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { Database } from "./types";

/**
 * Client untuk jalur unggah/unduh berkas.
 *
 * Tetap memakai anon key + sesi pengguna (bukan service role) supaya policy
 * storage tetap ditegakkan. Dibuat terpisah dari `createClient()` karena
 * `storage.upload()` memerlukan body permintaan yang dikirim apa adanya;
 * cookie sesi harus dibaca ulang tepat sebelum unggahan berjalan.
 */
export async function createStorageClient() {
  const cookieStore = await cookies();

  return createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            );
          } catch {
            // Dipanggil dari konteks yang tidak boleh menulis cookie.
          }
        },
      },
    }
  );
}
