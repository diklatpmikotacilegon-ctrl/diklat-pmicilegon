-- Setiap kegiatan punya satu folder Drive baku berisi dokumen yang dibutuhkan
-- (ADM / TRANSKIP NILAI / LAPORAN). Kolom di bawah menyimpan identitas folder
-- tersebut di sistem supaya:
--   * sistem bisa menuliskan salinan nilai terbaru ke Drive;
--   * admin bisa membagikan tautan folder ke penginput tanpa akun.
--
-- `drive_folder_manual` menandai folder yang dibuat panitia sendiri (bukan
-- otomatis), sehingga sistem tidak mencoba membuatnya ulang/duplikat.
alter table public.kegiatan
  add column if not exists drive_folder_id text,
  add column if not exists drive_folder_url text,
  add column if not exists drive_folder_manual boolean not null default false;

comment on column public.kegiatan.drive_folder_id is
  'Id folder Google Drive kegiatan (subfolder ADM/TRANSKIP NILAI/LAPORAN ada di dalamnya).';
comment on column public.kegiatan.drive_folder_url is
  'Tautan yang dibagikan ke panitia/penginput.';
comment on column public.kegiatan.drive_folder_manual is
  'true bila folder dibuat manual oleh panitia, bukan oleh sistem.';

-- Satu baris per dokumen baku yang disalin ke folder kegiatan. Disimpan agar
-- sistem tahu id file mana yang harus diperbarui (mis. cermin nilai).
create table if not exists public.kegiatan_drive_files (
  id uuid primary key default gen_random_uuid(),
  kegiatan_id uuid not null references public.kegiatan(id) on delete cascade,
  kunci text not null,
  nama text not null,
  subfolder text not null,
  file_id text not null,
  web_view_link text,
  created_at timestamptz not null default now(),
  unique (kegiatan_id, kunci)
);

create index if not exists kegiatan_drive_files_kegiatan_idx
  on public.kegiatan_drive_files (kegiatan_id);

alter table public.kegiatan_drive_files enable row level security;

-- Staf boleh membaca; penulisan hanya lewat Server Action (service role)
-- karena salin/ubah folder butuh kredensial Google yang tidak boleh ke browser.
drop policy if exists kegiatan_drive_files_staff_read on public.kegiatan_drive_files;
create policy kegiatan_drive_files_staff_read on public.kegiatan_drive_files
  for select using (public.is_staff());

drop policy if exists kegiatan_drive_files_admin_write on public.kegiatan_drive_files;
create policy kegiatan_drive_files_admin_write on public.kegiatan_drive_files
  for all using (public.is_admin()) with check (public.is_admin());
