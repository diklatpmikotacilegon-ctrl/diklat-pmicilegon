import "server-only";
import { createAdminClient } from "@/lib/supabase/server";

/**
 * Catat galat render ke `audit_logs` agar bisa ditelusuri tanpa membuka log
 * Vercel (yang hanya menyimpan beberapa jam untuk paket Hobby dan hanya bisa
 * dibaca pemilik akun).
 *
 * Sengaja memakai klien service-role dan tidak pernah melempar: pencatatan
 * galat tidak boleh menghasilkan galat baru. Karena berkas ini berada di luar
 * `"use server"`, fungsi tidak bisa dipanggil dari browser.
 */
export type GalatKomponen = {
  /** Kode `error.digest` yang tampil di layar, agar bisa dicocokkan. */
  digest: string | null;
  pesan: string;
  /** Path halaman yang gagal, mis. `/penilaian`. */
  halaman: string | null;
  jejak?: string | null;
  konteks?: Record<string, unknown>;
};

const MAKS_PESAN = 600;
const MAKS_JEJAK = 2000;

/** Buang karakter kontrol & batasi panjang supaya kolom audit tetap wajar. */
function bersihkan(v: string | null | undefined, maks: number) {
  if (!v) return null;
  const t = v.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, " ");
  return t.length > maks ? `${t.slice(0, maks)}…` : t;
}

export async function catatGalatHalaman(g: GalatKomponen): Promise<void> {
  try {
    if (!process.env.SUPABASE_SERVICE_ROLE_KEY) return;
    const db = await createAdminClient();

    // Galat yang sama bisa terpicu berkali-kali (mis. halaman dimuat ulang
    // terus-menerus oleh satu pengguna). Satu baris per 10 menit sudah cukup
    // untuk penelusuran, dan mencegah tabel audit membengkak.
    const sejak = new Date(Date.now() - 10 * 60 * 1000).toISOString();
    const { count } = await db
      .from("audit_logs")
      .select("id", { count: "exact", head: true })
      .eq("action", "error.render")
      .eq("entity", "app")
      .eq("entity_id", g.digest ?? "-")
      .gte("created_at", sejak);
    if (count) return;

    // `detail` bertipe Json; semua nilai dibatasi panjangnya supaya kolom
    // tidak membengkak oleh stack trace berlembar-lembar.
    const detail = {
      digest: g.digest,
      pesan: bersihkan(g.pesan, MAKS_PESAN),
      halaman: bersihkan(g.halaman, 200),
      jejak: bersihkan(g.jejak, MAKS_JEJAK),
      ...(g.konteks ?? {}),
    };

    await db.from("audit_logs").insert({
      actor: null,
      action: "error.render",
      entity: "app",
      entity_id: g.digest ?? "-",
      detail: detail as never,
    });
  } catch (e) {
    // Jangan pernah menggagalkan alur karena pencatatan gagal.
    console.error("[SIMDIKLAT] Gagal mencatat galat halaman:", e);
  }
}
