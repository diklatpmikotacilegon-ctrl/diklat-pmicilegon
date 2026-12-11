-- =====================================================================
-- SIMDIKLAT — RPC verifikasi sertifikat publik
-- Mengembalikan HANYA data yang aman ditampilkan ke publik (tanpa email,
-- telepon, atau nilai). Dipakai halaman /cek-sertifikat dan API publik
-- sehingga aplikasi tidak perlu mengekspos service-role key.
-- =====================================================================

create or replace function public.verify_certificate(p_pin text)
returns jsonb
language sql
stable
security definer
set search_path = public
as $fn$
  select jsonb_build_object(
    'pin_number', c.pin_number,
    'cert_number', c.cert_number,
    'register_number', c.register_number,
    'status', c.status,
    'issued_date', c.issued_date,
    'signed_by', c.signed_by,
    'participant_name', r.full_name,
    'participant_origin', r.origin,
    'reg_no', r.reg_no,
    'kegiatan_name', k.name,
    'kegiatan_batch', k.batch,
    'training_name', t.name
  )
  from public.certificates c
  join public.registrations r on r.id = c.registration_id
  join public.kegiatan k on k.id = c.kegiatan_id
  left join public.trainings t on t.id = k.training_id
  where upper(trim(c.pin_number)) = upper(trim(p_pin))
  limit 1
$fn$;

revoke all on function public.verify_certificate(text) from public;
grant execute on function public.verify_certificate(text) to anon, authenticated;
