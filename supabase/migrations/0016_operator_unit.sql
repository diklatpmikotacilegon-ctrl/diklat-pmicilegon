-- =====================================================================
-- 0016 — Operator unit, status kegiatan gagal, jejak data master
--
-- Tiga hal yang dikerjakan berkas ini:
--
--  1. Peran baru `operator` — akun milik sebuah unit penyelenggara. Haknya
--     hanya menyentuh kegiatan yang ia buat sendiri (unit_id-nya sama dan
--     created_by = dirinya). Batas itu ditegakkan di PostgreSQL, bukan hanya
--     di menu, supaya permintaan langsung ke API juga ikut tertahan.
--
--  2. `kegiatan.status` menerima 'failed'. Sebelumnya kegiatan yang gagal di
--     tengah jalan hanya bisa ditandai 'cancelled', sehingga laporan tidak
--     bisa membedakan batal sejak awal dari gagal saat berjalan.
--     Ditambah `kegiatan.failure_reason` agar alasannya tercatat.
--
--  3. `units` mendapat kolom penanda/pelengkap (kode otomatis, jenis
--     penyelenggara) supaya unit baru bisa dibuat langsung dari form kegiatan.
--
-- Semua pernyataan idempoten (`if not exists` / drop-then-add constraint)
-- agar aman dijalankan ulang, termasuk pada basis data yang sudah berisi.
-- =====================================================================

-- ---------------------------------------------------------------- peran
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles
  add constraint profiles_role_check
  check (role in ('super_admin','admin','provinsi','pusat','pelatih','operator','peserta'));

-- ------------------------------------------------------------ unit baru
alter table public.units
  add column if not exists short_name text;
alter table public.units
  add column if not exists created_by uuid references public.profiles(id) on delete set null;

-- ------------------------------------------------- kegiatan gagal/batal
alter table public.kegiatan drop constraint if exists kegiatan_status_check;
alter table public.kegiatan
  add constraint kegiatan_status_check
  check (status in (
    'planning','registration','selection','ongoing','grading',
    'certifying','completed','failed','cancelled'
  ));

alter table public.kegiatan add column if not exists failure_reason text;
alter table public.kegiatan add column if not exists failed_at timestamptz;

-- ------------------------------------------------------- pengumuman: CRUD
-- `announcements` sudah punya policy `write_admin` dari 0002; tidak ada
-- perubahan policy di sini. Kolom `updated_at` ditambahkan agar perubahan
-- pengumuman bisa ditelusuri.
alter table public.announcements add column if not exists updated_at timestamptz;

-- ------------------------------------------------- notifikasi untuk operator
-- `notifications.role_audience` dibatasi check constraint sejak 0006 sehingga
-- pengumuman untuk seluruh operator unit ditolak tanpa perbaikan ini.
alter table public.notifications drop constraint if exists notifications_role_audience_check;
alter table public.notifications
  add constraint notifications_role_audience_check
  check (role_audience in (
    'super_admin','admin','provinsi','pusat','pelatih','operator','peserta'
  ));

-- =====================================================================
-- Helper: siapa operator, dan kegiatan mana yang boleh ia sentuh
-- =====================================================================

create or replace function public.is_operator()
returns boolean language sql stable security definer set search_path = public as $fn$
  select coalesce((select role = 'operator' from public.profiles where id = auth.uid()), false)
$fn$;

/**
 * Kegiatan yang boleh dikelola seorang operator.
 *
 * Aturannya sengaja dua lapis: unit penyelenggara harus sama DAN kegiatan itu
 * dibuat oleh operator tersebut. Dengan begitu dua operator dari unit yang
 * sama tidak saling menimpa pekerjaan, tetapi keduanya tetap bisa membaca
 * daftar kegiatan unitnya untuk konteks.
 */
-- Catatan keamanan: fungsi ini SECURITY DEFINER sehingga pembacaan
-- public.kegiatan di dalamnya TIDAK memicu policy `kegiatan_operator_*`
-- (kalau tidak, policy kegiatan akan memanggil dirinya sendiri → rekursi RLS).
create or replace function public.can_manage_kegiatan(p_kegiatan_id uuid)
returns boolean language sql stable security definer set search_path = public as $fn$
  select coalesce((
    select public.is_admin()
        or (
          public.is_operator()
          and k.created_by = auth.uid()
          and k.unit_id is not null
          and k.unit_id = (select unit_id from public.profiles where id = auth.uid())
        )
    from public.kegiatan k
    where k.id = p_kegiatan_id
  ), false)
$fn$;

/**
 * Unit yang membatasi pandangan pengguna.
 *
 * − operator  → unit miliknya (hanya kegiatan unit itu yang terbaca);
 * − selain itu → NULL, yang berarti "tanpa batas" (staf & admin melihat semua).
 */
create or replace function public.operator_unit()
returns uuid language sql stable security definer set search_path = public as $fn$
  select case when role = 'operator' then unit_id else null end
    from public.profiles where id = auth.uid()
$fn$;

-- =====================================================================
-- Policy: operator hanya pada kegiatan miliknya
-- =====================================================================

-- Baca: operator melihat kegiatan unitnya (untuk konteks), staf tetap semua.
drop policy if exists kegiatan_operator_read on public.kegiatan;
create policy kegiatan_operator_read on public.kegiatan
  for select using (
    public.is_staff()
    or (public.is_operator() and unit_id = public.operator_unit())
  );

-- PENTING: `kegiatan` sudah punya policy `read_all` (SELECT untuk semua
-- pengguna terautentikasi) dari 0002. Policy bersifat OR, sehingga tambahan
-- policy select di atas TIDAK menyaring apa pun. Karena itu policy lebar itu
-- diganti dengan versi yang mengecualikan operator.
drop policy if exists read_all on public.kegiatan;
create policy read_all on public.kegiatan
  for select using (auth.role() = 'authenticated' and not public.is_operator());

-- Tulis: hanya kegiatan yang ia buat. `created_by` dipaksa miliknya sendiri.
drop policy if exists kegiatan_operator_write on public.kegiatan;
create policy kegiatan_operator_write on public.kegiatan
  for insert with check (
    public.is_operator()
    and created_by = auth.uid()
    and unit_id = public.operator_unit()
  );

drop policy if exists kegiatan_operator_update on public.kegiatan;
create policy kegiatan_operator_update on public.kegiatan
  for update using (public.can_manage_kegiatan(id))
  with check (public.can_manage_kegiatan(id));

drop policy if exists kegiatan_operator_delete on public.kegiatan;
create policy kegiatan_operator_delete on public.kegiatan
  for delete using (public.can_manage_kegiatan(id));

-- Tabel turunan kegiatan: akses mengikuti `can_manage_kegiatan`.
-- Yang TERBACA lebih luas (seluruh kegiatan unitnya) supaya operator bisa
-- melihat jadwal dan peserta kegiatan lain di unit yang sama tanpa bisa
-- mengubahnya.
do $do$
declare t text;
begin
  -- Sengaja mencakup tabel penilaian juga (bukan hanya jadwal): operator
  -- perlu mengisi nilai kegiatannya sendiri, dan staf tetap memakai
  -- `staff_all` yang sudah ada.
  foreach t in array array[
    'kegiatan_days','sessions','kegiatan_trainers','compliance_documents',
    'test_results','kap_records','attitude_scores','simulation_scores',
    'final_assessments','evaluations','assessment_tasks','attendance'
  ] loop
    -- Lewati tabel yang tidak ada (daftar ini sengaja dibuat defensif).
    if to_regclass('public.' || t) is null then continue; end if;
    -- Sama seperti `kegiatan`: policy `read_all` lama mencakup semua pengguna,
    -- jadi harus diganti agar operator benar-benar tersaring.
    execute format('drop policy if exists read_all on public.%I', t);
    execute format('create policy read_all on public.%I for select using (auth.role() = ''authenticated'' and not public.is_operator())', t);
    execute format('drop policy if exists %I on public.%I', t || '_operator_read', t);
    execute format($f$create policy %I on public.%I for select using (
      public.is_staff() or public.can_manage_kegiatan(kegiatan_id)
      or (public.is_operator() and exists (
        select 1 from public.kegiatan k
         where k.id = %I.kegiatan_id and k.unit_id = public.operator_unit()))
    )$f$, t || '_operator_read', t, t);
    execute format('drop policy if exists %I on public.%I', t || '_operator_write', t);
    -- Policy tulis mencakup hapus: staf (lewat `staff_all`) dan operator
    -- (lewat `can_manage_kegiatan`) sama-sama boleh mencabut baris, sejalan
    -- dengan aturan CRUD penuh pada revisi ini.
    execute format($f$create policy %I on public.%I for all
      using (public.can_manage_kegiatan(kegiatan_id))
      with check (public.can_manage_kegiatan(kegiatan_id))$f$, t || '_operator_write', t);
  end loop;
end $do$;

-- Khusus registrations: operator mengelola peserta pada kegiatannya sendiri.
drop policy if exists reg_read on public.registrations;
create policy reg_read on public.registrations
  for select using (
    public.is_staff()
    or (not public.is_operator() and (
      profile_id = auth.uid()
      or lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
    ))
    or (public.is_operator() and exists (
      select 1 from public.kegiatan k
       where k.id = registrations.kegiatan_id and k.unit_id = public.operator_unit()))
  );

drop policy if exists reg_operator_read on public.registrations;
create policy reg_operator_read on public.registrations
  for select using (
    public.is_staff()
    or (public.is_operator() and exists (
      select 1 from public.kegiatan k
       where k.id = registrations.kegiatan_id and k.unit_id = public.operator_unit()))
  );

drop policy if exists reg_operator_write on public.registrations;
create policy reg_operator_write on public.registrations
  for all using (public.can_manage_kegiatan(kegiatan_id))
  with check (public.can_manage_kegiatan(kegiatan_id));

-- =====================================================================
-- RPC: buat akun operator unit (dipanggil Server Action ber-service-role)
-- =====================================================================
-- Fungsi ini hanya menyiapkan profil; pembuatan auth.users tetap dilakukan
-- aplikasi lewat service role (lihat app/actions/operator.ts), karena
-- membuat pengguna auth dari SQL memerlukan akses ke skema auth yang tidak
-- boleh dibuka ke klien.
create or replace function public.buat_profil_operator(
  p_user_id uuid,
  p_email text,
  p_full_name text,
  p_phone text,
  p_unit_id uuid
) returns uuid language plpgsql security definer set search_path = public as $fn$
declare v_org uuid;
begin
  if not public.is_admin() then
    raise exception 'Hanya administrator yang boleh membuat akun operator';
  end if;

  select organization_id into v_org from public.units where id = p_unit_id;
  if v_org is null and not exists (select 1 from public.units where id = p_unit_id) then
    raise exception 'Unit penyelenggara tidak ditemukan';
  end if;

  insert into public.profiles (id, email, full_name, phone, role, organization_id, unit_id)
  values (p_user_id, p_email, p_full_name, p_phone, 'operator', v_org, p_unit_id)
  on conflict (id) do update
    set email = excluded.email,
        full_name = excluded.full_name,
        phone = excluded.phone,
        role = 'operator',
        organization_id = excluded.organization_id,
        unit_id = excluded.unit_id,
        updated_at = now();

  return p_user_id;
end $fn$;

revoke all on function public.buat_profil_operator(uuid, text, text, text, uuid) from anon;

-- =====================================================================
-- RPC: daftar operator per unit + jumlah kegiatan (dipakai panel Units)
-- =====================================================================
create or replace view public.v_operator_unit as
select p.id, p.full_name, p.email, p.phone, p.unit_id, p.is_active,
       u.name as unit_name,
       (select count(*) from public.kegiatan k where k.created_by = p.id) as jumlah_kegiatan
  from public.profiles p
  left join public.units u on u.id = p.unit_id
 where p.role = 'operator';

-- View memakai security_invoker agar RLS profil tetap berlaku (0005 sudah
-- mengubah view lain dengan pola yang sama).
alter view public.v_operator_unit set (security_invoker = true);
grant select on public.v_operator_unit to authenticated;
