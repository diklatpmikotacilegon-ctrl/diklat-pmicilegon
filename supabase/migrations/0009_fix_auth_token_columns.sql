-- 0009_fix_auth_token_columns.sql
--
-- MEMPERBAIKI KOLOM TOKEN NULL PADA AKUN DI auth.users.
--
-- Gejala di lapangan:
--   Login SELALU gagal "Database error querying schema" (HTTP 500),
--   baik sandi benar maupun salah, padahal baris user sehat dan sandi cocok.
--
-- Akar masalah:
--   Struct User di GoTrue mendeklarasikan beberapa kolom sebagai `string`
--   biasa (bukan pointer / NullString):
--
--       ConfirmationToken        string  db:"confirmation_token"
--       RecoveryToken            string  db:"recovery_token"
--       EmailChangeTokenNew      string  db:"email_change_token_new"
--       EmailChange              string  db:"email_change"
--       PhoneChange              string  db:"phone_change"
--       PhoneChangeToken         string  db:"phone_change_token"
--       ReauthenticationToken    string  db:"reauthentication_token"
--       EmailChangeConfirmStatus int     db:"email_change_confirm_status"
--
--   Seed akun demo di migrasi menyisipkan kolom-kolom tersebut sebagai NULL.
--   Saat login, sqlx menjalankan SELECT yang berhasil, tetapi GAGAL memindai
--   NULL ke `string`. FindUserByEmailAndAudience mengembalikan galat itu, dan
--   GoTrue membungkusnya sebagai "Database error querying schema" — pesan yang
--   menyesatkan, karena skemanya sendiri baik-baik saja.
--
--   Inilah sebabnya galat muncul sebelum verifikasi sandi: sandi yang salah pun
--   menghasilkan 500 yang sama, bukan "Invalid login credentials".
--
-- Perbaikan: isi kolom-kolom itu dengan nilai kosong ('' untuk teks, 0 untuk
-- angka) — persis nilai yang ditulis GoTrue sendiri saat membuat user baru
-- lewat alur normal.
--
-- Idempoten: hanya menyentuh baris yang nilainya masih NULL.

update auth.users
set
  confirmation_token           = coalesce(confirmation_token, ''),
  recovery_token               = coalesce(recovery_token, ''),
  email_change_token_new       = coalesce(email_change_token_new, ''),
  email_change_token_current   = coalesce(email_change_token_current, ''),
  email_change                 = coalesce(email_change, ''),
  phone_change                 = coalesce(phone_change, ''),
  phone_change_token           = coalesce(phone_change_token, ''),
  reauthentication_token       = coalesce(reauthentication_token, ''),
  email_change_confirm_status  = coalesce(email_change_confirm_status, 0)
where
  confirmation_token is null
  or recovery_token is null
  or email_change_token_new is null
  or email_change_token_current is null
  or email_change is null
  or phone_change is null
  or phone_change_token is null
  or reauthentication_token is null
  or email_change_confirm_status is null;

-- Verifikasi: tidak boleh ada lagi NULL pada kolom-kolom tersebut.
do $$
declare
  sisa integer;
begin
  select count(*) into sisa
  from auth.users
  where confirmation_token is null
     or recovery_token is null
     or email_change_token_new is null
     or email_change_token_current is null
     or email_change is null
     or phone_change is null
     or phone_change_token is null
     or reauthentication_token is null
     or email_change_confirm_status is null;

  if sisa > 0 then
    raise exception 'Masih ada % baris auth.users dengan kolom token NULL', sisa;
  end if;
end $$;
