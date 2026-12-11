-- 0008_restore_authenticator_role.sql
--
-- MEMULIHKAN KEANGGOTAAN ROLE YANG DIBUTUHKAN GOTRUE.
--
-- Gejala di lapangan:
--   Login selalu gagal dengan "Database error querying schema" (HTTP 500),
--   padahal kredensial benar dan baris auth.users sehat. Tidak satu pun sesi
--   atau refresh token pernah terbentuk (0 baris selamanya).
--
-- Akar masalah:
--   GoTrue membuka koneksi sebagai `authenticator`, lalu WAJIB berpindah
--   peran dengan `SET ROLE supabase_auth_admin` sebelum menyentuh skema
--   `auth`. Di proyek ini `authenticator` sama sekali tidak menjadi anggota
--   `supabase_auth_admin` (pg_auth_members kosong untuk pasangan itu) dan
--   bahkan tidak memiliki USAGE pada skema `auth`.
--
--   Akibatnya setiap query auth (SELECT auth.users, INSERT auth.sessions,
--   dst.) ditolak PostgreSQL. GoTrue membungkus kegagalan itu sebagai
--   "Database error querying schema" sehingga pesannya menyesatkan.
--
--   Ini satu keluarga dengan bug 0007: hak akses yang hilang pada keadaan
--   awal proyek. 0007 memulihkan skema `public`; migrasi ini memulihkan
--   rantai peran yang dipakai layanan Auth.
--
-- Idempoten: aman dijalankan berulang kali.

-- ---------- 1. Rantai peran untuk layanan Auth ----------
do $$
begin
  if not exists (
    select 1 from pg_auth_members m
    where m.roleid = 'supabase_auth_admin'::regrole
      and m.member = 'authenticator'::regrole
  ) then
    grant supabase_auth_admin to authenticator;
  end if;
end $$;

-- ---------- 2. USAGE skema yang disentuh GoTrue ----------
grant usage on schema auth to authenticator;
grant usage on schema public to authenticator;
grant usage on schema extensions to authenticator;

-- ---------- 3. Baca fungsi inti Supabase (auth.uid/auth.role/auth.jwt) ----------
-- Dipakai policy RLS di skema public. EXECUTE untuk authenticated/anon
-- sudah diberikan Supabase, tetapi pastikan tidak ikut tercabut.
grant execute on all functions in schema auth to authenticated, anon, service_role;
grant execute on all functions in schema public to authenticated, anon, service_role;

-- ---------- 4. Verifikasi ----------
do $$
begin
  if not exists (
    select 1 from pg_auth_members m
    where m.roleid = 'supabase_auth_admin'::regrole
      and m.member = 'authenticator'::regrole
  ) then
    raise exception 'authenticator masih bukan anggota supabase_auth_admin';
  end if;
  if not has_schema_privilege('authenticator', 'auth', 'usage') then
    raise exception 'authenticator masih tidak punya USAGE pada skema auth';
  end if;
end $$;
