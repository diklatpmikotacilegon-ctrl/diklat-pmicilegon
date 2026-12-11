-- 0006_storage_notifications.sql
-- v1.1: unggah berkas 24 dokumen register ke Supabase Storage + pusat notifikasi in-app.
-- Aman dijalankan berulang (idempotent).

-- ============================================================
-- 1. BUCKET DOKUMEN REGISTER
-- ============================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'dokumen-register',
  'dokumen-register',
  false,
  20971520, -- 20 MB per berkas
  array[
    'application/pdf',
    'image/jpeg',
    'image/png',
    'image/webp',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  ]
)
on conflict (id) do update
  set file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Jalur berkas: {kegiatan_id}/{checklist_code}/{timestamp}-{slug}.{ext}
-- Staf boleh unggah/ubah/hapus; hanya admin yang boleh hapus permanen lewat UI.
drop policy if exists "dokumen_insert_staff" on storage.objects;
create policy "dokumen_insert_staff" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'dokumen-register' and public.is_staff());

drop policy if exists "dokumen_update_staff" on storage.objects;
create policy "dokumen_update_staff" on storage.objects
  for update to authenticated
  using (bucket_id = 'dokumen-register' and public.is_staff())
  with check (bucket_id = 'dokumen-register' and public.is_staff());

drop policy if exists "dokumen_delete_admin" on storage.objects;
create policy "dokumen_delete_admin" on storage.objects
  for delete to authenticated
  using (bucket_id = 'dokumen-register' and public.is_admin());

-- Bucket privat: unduhan memakai signed URL (dibuat server-side, 15 menit).
drop policy if exists "dokumen_read_staff" on storage.objects;
create policy "dokumen_read_staff" on storage.objects
  for select to authenticated
  using (bucket_id = 'dokumen-register' and public.is_staff());

-- ============================================================
-- 2. NOTIFIKASI IN-APP
-- ============================================================
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid references public.profiles(id) on delete cascade,
  role_audience text check (role_audience in ('super_admin', 'admin', 'provinsi', 'pusat', 'pelatih', 'peserta')),
  kind text not null default 'info'
    check (kind in ('info', 'success', 'warning', 'danger')),
  title text not null,
  body text,
  href text,
  entity text,
  entity_id uuid,
  read_at timestamptz,
  created_at timestamptz not null default now(),
  -- minimal salah satu penerima terisi
  constraint notifications_target check (recipient_id is not null or role_audience is not null)
);

create index if not exists idx_notifications_recipient
  on public.notifications (recipient_id, read_at, created_at desc);
create index if not exists idx_notifications_role
  on public.notifications (role_audience, read_at, created_at desc);

alter table public.notifications enable row level security;

drop policy if exists notif_read_own on public.notifications;
create policy notif_read_own on public.notifications
  for select using (
    recipient_id = auth.uid()
    or role_audience = (select p.role::text from public.profiles p where p.id = auth.uid())
    or public.is_admin()
  );

drop policy if exists notif_update_own on public.notifications;
create policy notif_update_own on public.notifications
  for update using (
    recipient_id = auth.uid()
    or role_audience = (select p.role::text from public.profiles p where p.id = auth.uid())
    or public.is_admin()
  )
  with check (true);

drop policy if exists notif_insert_staff on public.notifications;
create policy notif_insert_staff on public.notifications
  for insert with check (public.is_staff());

-- Catatan: notifikasi sistem (mis. sertifikat terbit) dibuat dari server action
-- dengan sesi staf yang sedang bertindak, sehingga policy insert di atas cukup.

-- ============================================================
-- 3. KOLOM TAMBAHAN UNTUK TRACKING UNGGAHAN
-- ============================================================
alter table public.compliance_documents
  add column if not exists file_mime text,
  add column if not exists file_size bigint;

-- ============================================================
-- 4. FUNGSI BANTU: BUAT NOTIFIKASI UNTUK PENERIMA TERTENTU
-- ============================================================
create or replace function public.notify_user(
  p_recipient uuid,
  p_title text,
  p_body text default null,
  p_kind text default 'info',
  p_href text default null,
  p_entity text default null,
  p_entity_id uuid default null
) returns uuid
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_id uuid;
begin
  if p_recipient is null then
    return null;
  end if;

  insert into public.notifications (recipient_id, kind, title, body, href, entity, entity_id)
  values (p_recipient, p_kind, p_title, p_body, p_href, p_entity, p_entity_id)
  returning id into v_id;

  return v_id;
end
$fn$;

revoke all on function public.notify_user(uuid, text, text, text, text, text, uuid) from public;
grant execute on function public.notify_user(uuid, text, text, text, text, text, uuid) to authenticated;
