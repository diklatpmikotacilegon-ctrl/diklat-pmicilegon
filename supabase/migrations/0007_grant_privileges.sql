-- 0007_grant_privileges.sql
--
-- MEMULIHKAN HAK AKSES TABEL YANG HILANG.
--
-- Gejala di lapangan:
--   • Login gagal dengan pesan "Database error querying schema".
--   • Semua halaman yang membaca data ikut gagal setelah berhasil masuk.
--
-- Akar masalah:
--   Seluruh tabel di skema `public` hanya memiliki ACL `Dxtm` untuk peran
--   `anon`, `authenticated`, dan `service_role`. Artinya hanya REFERENCES (x),
--   TRIGGER (t), dan TRUNCATE (m) yang diberikan — SELECT/INSERT/UPDATE/DELETE
--   tidak ada sama sekali. RLS pun tidak pernah tercapai karena Postgres
--   menolak lebih dulu di tahap pemeriksaan hak tabel. GoTrue kemudian
--   melaporkannya sebagai "Database error querying schema".
--
--   Penyebabnya bukan `revoke` di migrasi aplikasi (tidak ada satu pun grant/
--   revoke pada tabel di migrasi sebelumnya), melainkan keadaan awal proyek
--   yang membuat tabel tanpa hak akses standar Supabase.
--
-- Migrasi ini idempoten: aman dijalankan berulang kali.

-- ---------- 1. Skema ----------
grant usage on schema public to anon, authenticated, service_role;

-- ---------- 2. Tabel & view ----------
-- RLS (dipasang di 0002/0006) tetap menjadi penentu baris mana yang boleh
-- dibaca. GRANT di bawah hanya membuka pintu tingkat tabel; tanpa policy yang
-- sesuai, tetap tidak ada data yang lolos.
grant select, insert, update, delete on all tables in schema public
  to authenticated, service_role;

-- `anon` hanya butuh SELECT untuk katalog publik dan verifikasi sertifikat.
grant select on all tables in schema public to anon;

-- ---------- 3. Sequence (kolom identity/serial) ----------
grant usage, select on all sequences in schema public
  to authenticated, anon, service_role;

-- ---------- 4. Fungsi ----------
-- Fungsi RPC (verify_certificate, compute_final_scores, dst.) perlu EXECUTE.
-- Pemeriksaan peran di dalam fungsi tetap berlaku.
grant execute on all functions in schema public
  to authenticated, anon, service_role;

-- ---------- 5. Default privilege untuk objek baru ----------
-- Tanpa ini, tabel yang dibuat kemudian (mis. lewat dashboard) akan kembali
-- tanpa hak akses dan memunculkan bug yang sama.
alter default privileges in schema public
  grant select, insert, update, delete on tables to authenticated, service_role;
alter default privileges in schema public
  grant select on tables to anon;
alter default privileges in schema public
  grant usage, select on sequences to authenticated, anon, service_role;
alter default privileges in schema public
  grant execute on functions to authenticated, anon, service_role;

-- ---------- 6. Verifikasi ----------
do $$
begin
  if not has_table_privilege('authenticated', 'public.profiles', 'select') then
    raise exception 'Hak SELECT untuk authenticated pada public.profiles masih hilang';
  end if;
  if not has_table_privilege('authenticated', 'public.registrations', 'select') then
    raise exception 'Hak SELECT untuk authenticated pada public.registrations masih hilang';
  end if;
  if not has_schema_privilege('anon', 'public', 'usage') then
    raise exception 'Hak USAGE skema public untuk anon masih hilang';
  end if;
end $$;
