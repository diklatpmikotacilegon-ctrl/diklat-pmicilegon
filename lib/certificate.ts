import type { Json } from "@/lib/supabase/types";

export type PublicCertificate = {
  pin_number: string | null;
  cert_number: string | null;
  register_number: string | null;
  status: string;
  issued_date: string | null;
  signed_by: string | null;
  participant_name: string | null;
  participant_origin: string | null;
  reg_no: string | null;
  kegiatan_name: string | null;
  kegiatan_batch: string | null;
  training_name: string | null;
};

export type CertificateLookup =
  | { status: "found"; certificate: PublicCertificate }
  | { status: "not_found" }
  | { status: "error"; message: string };

/**
 * Panggil RPC verify_certificate (hanya menampilkan data aman untuk publik).
 *
 * Kegagalan basis data dibedakan dari PIN yang memang tidak terdaftar. Dulu
 * keduanya dianggap null, sehingga gangguan koneksi dilaporkan sebagai
 * "sertifikat tidak ditemukan" — menyesatkan petugas yang sedang melayani
 * verifikasi di lapangan.
 */
export async function fetchCertificate(
  supabase: {
    rpc: (
      fn: "verify_certificate",
      args: { p_pin: string }
    ) => PromiseLike<{ data: Json | null; error: { message: string } | null }>;
  },
  pin: string
): Promise<CertificateLookup> {
  const { data, error } = await supabase.rpc("verify_certificate", { p_pin: pin.trim() });
  if (error) return { status: "error", message: error.message };
  if (!data) return { status: "not_found" };
  return { status: "found", certificate: data as unknown as PublicCertificate };
}
