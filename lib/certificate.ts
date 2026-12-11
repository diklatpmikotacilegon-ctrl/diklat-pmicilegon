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

/** Panggil RPC verify_certificate (hanya menampilkan data aman untuk publik). */
export async function fetchCertificate(
  supabase: {
    rpc: (
      fn: "verify_certificate",
      args: { p_pin: string }
    ) => PromiseLike<{ data: Json | null; error: { message: string } | null }>;
  },
  pin: string
): Promise<PublicCertificate | null> {
  const { data, error } = await supabase.rpc("verify_certificate", { p_pin: pin.trim() });
  if (error || !data) return null;
  return data as unknown as PublicCertificate;
}
