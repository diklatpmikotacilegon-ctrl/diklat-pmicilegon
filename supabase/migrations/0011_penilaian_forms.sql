-- 0011_penilaian_forms.sql
-- Form CRUD penilaian sesuai template Drive + akses input tanpa login.
--
-- Konteks: panitia/admin perlu menugaskan penginput nilai (mis. pelatih atau
-- relawan lain) yang TIDAK punya akun. Daripada memberi akun penuh, tugas
-- diwakili token acak yang hanya bisa menulis baris penilaian untuk kegiatan
-- dan peserta yang ditugaskan.
--
-- Keamanan:
--   * Tabel tugas TIDAK bisa dibaca publik. Hanya fungsi SECURITY DEFINER yang
--     boleh melihat baris berdasarkan token, sehingga token tidak pernah bocor
--     lewat PostgREST (select * bisa membocorkan token orang lain).
--   * Token disimpan sebagai hash SHA-256; bila database bocor, token mentah
--     tidak bisa dipulihkan.
--   * Tabel stub memberi anon hak tulis lewat policy yang mensyaratkan token
--     DAN batas kepemilikan (kegiatan/peserta) ditentukan di aplikasi lewat
--     fungsi pengecek; tidak ada hak baca.

create extension if not exists pgcrypto;

-- ============================================================
-- 1. Tabel tugas input nilai (token-based, tanpa akun)
-- ============================================================
create table if not exists public.assessment_tasks (
  id            uuid primary key default gen_random_uuid(),
  kegiatan_id   uuid not null references public.kegiatan(id) on delete cascade,
  -- null = boleh menilai semua peserta kegiatan ini
  registration_id uuid references public.registrations(id) on delete cascade,
  assignee_name text not null,
  assignee_phone text,
  scope         text not null default 'kap'
                check (scope in ('kap','pretest','posttest','harian','simulasi','sikap','akhir','semua')),
  token_hash    text not null unique,
  expires_at    timestamptz,
  revoked_at    timestamptz,
  created_by    uuid references public.profiles(id) on delete set null,
  created_at    timestamptz not null default now(),
  last_used_at  timestamptz,
  notes         text
);

create index if not exists assessment_tasks_kegiatan_idx on public.assessment_tasks(kegiatan_id);
create index if not exists assessment_tasks_hash_idx on public.assessment_tasks(token_hash);

-- PENTING: jangan beri anon SELECT. Migrasi 0007 memberi anon `select on all
-- tables`, sehingga tabel baru otomatis terbaca publik. `revoke all` di sini
-- menutup kebocoran token: satu-satunya akses publik adalah lewat fungsi
-- SECURITY DEFINER di bawah, yang hanya mengembalikan konteks tugas.
revoke all on public.assessment_tasks from anon;
grant select, insert, update, delete on public.assessment_tasks to authenticated;

alter table public.assessment_tasks enable row level security;

-- Staf boleh melihat & mengelola tugas (tanpa pernah menampilkan token:
-- token hanya dikembalikan sekali saat dibuat).
drop policy if exists assessment_tasks_staff on public.assessment_tasks;
create policy assessment_tasks_staff on public.assessment_tasks
  for all to authenticated
  using (public.is_staff())
  with check (public.is_staff());

-- ============================================================
-- 2. Resolusi token -> konteks tugas (satu-satunya pintu publik)
-- ============================================================
create or replace function public.assessment_task_by_token(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare t public.assessment_tasks;
begin
  if p_token is null or length(p_token) < 20 then
    return null;
  end if;

  select * into t
    from public.assessment_tasks
   where token_hash = encode(digest(p_token, 'sha256'), 'hex')
     and revoked_at is null
     and (expires_at is null or expires_at > now());

  if not found then
    return null;
  end if;

  update public.assessment_tasks set last_used_at = now() where id = t.id;

  return jsonb_build_object(
    'id', t.id,
    'kegiatan_id', t.kegiatan_id,
    'registration_id', t.registration_id,
    'scope', t.scope,
    'assignee_name', t.assignee_name
  );
end $$;

grant execute on function public.assessment_task_by_token(text) to anon, authenticated;

-- ============================================================
-- 3. Tulis nilai dari tugas token (validasi kepemilikan di sini)
-- ============================================================
-- Mengembalikan jumlah baris yang tersimpan. Menolak bila token tidak valid,
-- atau bila peserta di luar tugas yang ditetapkan.
create or replace function public.task_write_scores(
  p_token text,
  p_registration_id uuid,
  p_kind text,             -- 'kap' | 'pretest' | 'posttest' | 'harian' | 'simulasi' | 'sikap'
  p_payload jsonb          -- bentuk menyesuaikan p_kind
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  t public.assessment_tasks;
  v_kegiatan uuid;
  v_rows int := 0;
begin
  if p_token is null then
    return jsonb_build_object('ok', false, 'message', 'Token tidak valid.');
  end if;

  select * into t
    from public.assessment_tasks
   where token_hash = encode(digest(p_token, 'sha256'), 'hex')
     and revoked_at is null
     and (expires_at is null or expires_at > now());

  if not found then
    return jsonb_build_object('ok', false, 'message', 'Tugas tidak ditemukan atau sudah kedaluwarsa.');
  end if;

  if t.scope not in (p_kind, 'semua') then
    return jsonb_build_object('ok', false, 'message', 'Tugas ini tidak mencakup jenis penilaian tersebut.');
  end if;

  select kegiatan_id into v_kegiatan from public.registrations where id = p_registration_id;
  if v_kegiatan is null or v_kegiatan <> t.kegiatan_id then
    return jsonb_build_object('ok', false, 'message', 'Peserta bukan bagian dari kegiatan tugas ini.');
  end if;

  if t.registration_id is not null and t.registration_id <> p_registration_id then
    return jsonb_build_object('ok', false, 'message', 'Anda hanya ditugaskan untuk peserta tertentu.');
  end if;

  if p_kind = 'kap' then
    insert into public.kap_records (kegiatan_id, registration_id, date, aspect, score, notes)
    select t.kegiatan_id, p_registration_id,
           coalesce((p_payload->>'date')::date, current_date),
           x.aspect,
           x.score,
           p_payload->>'notes'
      from jsonb_to_recordset(coalesce(p_payload->'items', '[]'::jsonb))
           as x(aspect text, score numeric)
     where x.aspect in ('pengetahuan','sikap','keterampilan') and x.score is not null
    on conflict (registration_id, date, aspect)
      do update set score = excluded.score, notes = excluded.notes;
    get diagnostics v_rows = row_count;

  elsif p_kind in ('pretest','posttest','harian') then
    insert into public.test_results (kegiatan_id, registration_id, kind, material_code, date, correct, total_questions, score)
    values (t.kegiatan_id, p_registration_id,
            case when p_kind = 'harian' then 'daily' else p_kind end,
            coalesce(p_payload->>'material_code', ''),
            coalesce((p_payload->>'date')::date, current_date),
            coalesce((p_payload->>'correct')::int, 0),
            coalesce((p_payload->>'total_questions')::int, 0),
            coalesce((p_payload->>'score')::numeric, 0))
    on conflict (registration_id, kind, material_code, date)
      do update set correct = excluded.correct,
                    total_questions = excluded.total_questions,
                    score = excluded.score;
    get diagnostics v_rows = row_count;

  elsif p_kind = 'simulasi' then
    insert into public.simulation_scores (kegiatan_id, registration_id, sim_no, score, notes)
    values (t.kegiatan_id, p_registration_id,
            coalesce((p_payload->>'sim_no')::int, 1),
            coalesce((p_payload->>'score')::numeric, 0),
            p_payload->>'notes')
    on conflict (registration_id, sim_no)
      do update set score = excluded.score, notes = excluded.notes;
    get diagnostics v_rows = row_count;

  elsif p_kind = 'sikap' then
    insert into public.attitude_scores
      (kegiatan_id, registration_id, date, disiplin, kesopanan, motivasi, kerjasama, kreativitas, total)
    values (t.kegiatan_id, p_registration_id,
            coalesce((p_payload->>'date')::date, current_date),
            coalesce((p_payload->>'disiplin')::numeric, 0),
            coalesce((p_payload->>'kesopanan')::numeric, 0),
            coalesce((p_payload->>'motivasi')::numeric, 0),
            coalesce((p_payload->>'kerjasama')::numeric, 0),
            coalesce((p_payload->>'kreativitas')::numeric, 0),
            round((coalesce((p_payload->>'disiplin')::numeric,0)
                 + coalesce((p_payload->>'kesopanan')::numeric,0)
                 + coalesce((p_payload->>'motivasi')::numeric,0)
                 + coalesce((p_payload->>'kerjasama')::numeric,0)
                 + coalesce((p_payload->>'kreativitas')::numeric,0)) / 5, 2))
    on conflict (registration_id, date)
      do update set disiplin = excluded.disiplin, kesopanan = excluded.kesopanan,
                    motivasi = excluded.motivasi, kerjasama = excluded.kerjasama,
                    kreativitas = excluded.kreativitas, total = excluded.total;
    get diagnostics v_rows = row_count;

  else
    return jsonb_build_object('ok', false, 'message', 'Jenis penilaian tidak dikenal.');
  end if;

  update public.assessment_tasks set last_used_at = now() where id = t.id;

  return jsonb_build_object('ok', true, 'rows', v_rows);
end $$;

grant execute on function public.task_write_scores(text, uuid, text, jsonb) to anon, authenticated;

-- ============================================================
-- 4. Perbaiki celah RLS: peserta bisa memindahkan kepemilikan baris
-- ============================================================
-- reg_update sebelumnya `with check (true)`, sehingga baris yang sudah lolos
-- `using` (milik sendiri) dapat diubah profile_id-nya menjadi milik orang lain.
drop policy if exists reg_update on public.registrations;
create policy reg_update on public.registrations
  for update to public
  using (
    public.is_staff()
    or profile_id = auth.uid()
    or lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  )
  with check (
    public.is_staff()
    or profile_id = auth.uid()
    or lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );

-- Hapus peserta: hanya admin (super_admin/admin), bukan seluruh staf.
drop policy if exists reg_admin_delete on public.registrations;
create policy reg_admin_delete on public.registrations
  for delete to authenticated
  using (public.is_admin());

-- reg_insert (with_check = true) mengizinkan SIAPA PUN menyisipkan baris
-- registrasi untuk kegiatan mana pun. Pendaftaran publik hanya boleh membuat
-- baris yang terikat ke akunnya sendiri (profile_id = auth.uid()), dan hanya
-- untuk kegiatan yang masih membuka pendaftaran.
drop policy if exists reg_insert on public.registrations;
create policy reg_insert on public.registrations
  for insert to public
  with check (
    public.is_admin()
    or (
      profile_id = auth.uid()
      and exists (
        select 1 from public.kegiatan k
         where k.id = registrations.kegiatan_id
           and k.status = 'registration'
      )
    )
  );

-- ============================================================
-- 0011b — Format baku Drive + masa berlaku ber-jam
-- (diterapkan di produksi sebagai migrasi
--  "form_baku_day_no_and_task_window" & "task_by_token_respect_starts_at")
-- ============================================================

-- Evaluasi harian ditabulasi per hari (sheet "Hari pertama", "Hari kedua", …).
alter table public.evaluations add column if not exists day_no integer;

-- Tugas input nilai punya jendela waktu penuh, bukan hanya tanggal.
-- Sebelumnya expires_at diisi 00:00 sehingga tugas kedaluwarsa di awal hari.
alter table public.assessment_tasks add column if not exists starts_at timestamptz;

-- RPC assessment_task_context / assessment_task_by_token / task_write_scores
-- WAJIB memeriksa:
--   revoked_at is null
--   and (expires_at is null or expires_at > now())
--   and (starts_at is null or starts_at <= now())
-- tanpa starts_at, tugas "terjadwal" bisa dipakai lebih awal.
