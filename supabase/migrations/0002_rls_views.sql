-- =====================================================================
-- SIMDIKLAT — Helper, RLS, Views & RPC
-- =====================================================================

-- ---------- Helper role ----------
create or replace function public.current_role()
returns text language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid()
$$;

create or replace function public.is_staff()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(
    (select role in ('super_admin','admin','provinsi','pusat','pelatih')
     from public.profiles where id = auth.uid()),
    false)
$$;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(
    (select role in ('super_admin','admin') from public.profiles where id = auth.uid()),
    false)
$$;

-- ---------- RLS ----------
alter table public.organizations enable row level security;
alter table public.units enable row level security;
alter table public.profiles enable row level security;
alter table public.trainings enable row level security;
alter table public.training_curriculum enable row level security;
alter table public.trainers enable row level security;
alter table public.kegiatan enable row level security;
alter table public.kegiatan_trainers enable row level security;
alter table public.kegiatan_days enable row level security;
alter table public.sessions enable row level security;
alter table public.registrations enable row level security;
alter table public.selection_assessments enable row level security;
alter table public.interview_aspects enable row level security;
alter table public.interview_scores enable row level security;
alter table public.attendance enable row level security;
alter table public.questions enable row level security;
alter table public.test_results enable row level security;
alter table public.kap_records enable row level security;
alter table public.attitude_scores enable row level security;
alter table public.simulation_scores enable row level security;
alter table public.final_assessments enable row level security;
alter table public.evaluation_questions enable row level security;
alter table public.evaluations enable row level security;
alter table public.certificates enable row level security;
alter table public.checklist_items enable row level security;
alter table public.compliance_documents enable row level security;
alter table public.register_submissions enable row level security;
alter table public.letters enable row level security;
alter table public.reports enable row level security;
alter table public.budget_items enable row level security;
alter table public.announcements enable row level security;
alter table public.audit_logs enable row level security;

-- Master/reference: semua user login boleh baca
do $$
declare t text;
begin
  foreach t in array array[
    'organizations','units','trainings','training_curriculum','trainers',
    'kegiatan','kegiatan_trainers','kegiatan_days','sessions',
    'interview_aspects','questions','evaluation_questions','checklist_items',
    'announcements','budget_items'
  ] loop
    execute format('drop policy if exists "read_all" on public.%I', t);
    execute format('create policy "read_all" on public.%I for select using (auth.role() = ''authenticated'')', t);
  end loop;
end $$;

-- Master data hanya admin yang boleh tulis (kecuali table yang butuh staff)
do $$
declare t text;
begin
  foreach t in array array[
    'organizations','units','trainings','training_curriculum','trainers',
    'interview_aspects','questions','evaluation_questions','checklist_items'
  ] loop
    execute format('drop policy if exists "write_admin" on public.%I', t);
    execute format('create policy "write_admin" on public.%I for all using (public.is_admin()) with check (public.is_admin())', t);
  end loop;
end $$;

-- Profil
drop policy if exists "profiles_self_read" on public.profiles;
create policy "profiles_self_read" on public.profiles
  for select using (id = auth.uid() or public.is_staff());
drop policy if exists "profiles_self_update" on public.profiles;
create policy "profiles_self_update" on public.profiles
  for update using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());
drop policy if exists "profiles_admin_insert" on public.profiles;
create policy "profiles_admin_insert" on public.profiles
  for insert with check (id = auth.uid() or public.is_admin());

-- Data operasional: staff CRUD, peserta baca miliknya sendiri
do $$
declare t text;
begin
  foreach t in array array[
    'kegiatan','kegiatan_trainers','kegiatan_days','sessions',
    'attendance','test_results','kap_records','attitude_scores',
    'simulation_scores','final_assessments','certificates',
    'compliance_documents','register_submissions','letters','reports',
    'announcements','budget_items'
  ] loop
    execute format('drop policy if exists "staff_all" on public.%I', t);
    execute format('create policy "staff_all" on public.%I for all using (public.is_staff()) with check (public.is_staff())', t);
  end loop;
end $$;

-- Registrations
drop policy if exists reg_read on public.registrations;
create policy reg_read on public.registrations
  for select using (
    public.is_staff()
    or profile_id = auth.uid()
    or lower(email) = lower(coalesce(auth.jwt() ->> 'email',''))
  );
drop policy if exists reg_insert on public.registrations;
create policy reg_insert on public.registrations
  for insert with check (true);
drop policy if exists reg_update on public.registrations;
create policy reg_update on public.registrations
  for update using (
    public.is_staff()
    or profile_id = auth.uid()
    or lower(email) = lower(coalesce(auth.jwt() ->> 'email',''))
  ) with check (true);

-- Hasil milik peserta sendiri (read)
do $$
declare t text;
begin
  foreach t in array array['attendance','test_results','kap_records','attitude_scores','simulation_scores','final_assessments','certificates'] loop
    execute format('drop policy if exists "own_read" on public.%I', t);
    execute format('create policy "own_read" on public.%I for select using (
      exists (select 1 from public.registrations r
              where r.id = registration_id
                and (r.profile_id = auth.uid()
                     or lower(r.email) = lower(coalesce(auth.jwt() ->> ''email'',''))))
    )', t);
  end loop;
end $$;

-- Seleksi
drop policy if exists sel_read on public.selection_assessments;
create policy sel_read on public.selection_assessments for select using (public.is_staff());
drop policy if exists sel_write on public.selection_assessments;
create policy sel_write on public.selection_assessments for all using (public.is_staff()) with check (public.is_staff());
drop policy if exists isc_read on public.interview_scores;
create policy isc_read on public.interview_scores for all using (public.is_staff()) with check (public.is_staff());

-- Evaluasi: peserta boleh insert (submit form), staff baca semua
drop policy if exists eval_insert on public.evaluations;
create policy eval_insert on public.evaluations for insert with check (true);
drop policy if exists eval_read on public.evaluations;
create policy eval_read on public.evaluations for select using (public.is_staff());

drop policy if exists audit_admin on public.audit_logs;
create policy audit_admin on public.audit_logs for all using (public.is_admin()) with check (public.is_admin());

-- ---------- View: rekap nilai akhir ----------
create or replace view public.v_final_scores as
select
  fa.id,
  fa.kegiatan_id,
  k.name as kegiatan_name,
  r.id as registration_id,
  r.full_name,
  r.origin,
  fa.knowledge_score,
  fa.attitude_score,
  fa.skill_score,
  fa.final_score,
  fa.threshold,
  fa.is_passed,
  case when fa.final_score >= 85 then 'A'
       when fa.final_score >= 75 then 'B'
       when fa.final_score >= 65 then 'C'
       when fa.final_score >= 55 then 'D'
       else 'E' end as grade,
  fa.computed_at
from public.final_assessments fa
join public.registrations r on r.id = fa.registration_id
join public.kegiatan k on k.id = fa.kegiatan_id;

-- ---------- View: profil + role label ----------
create or replace view public.v_profiles as
select p.*, o.name as organization_name, u.name as unit_name
from public.profiles p
left join public.organizations o on o.id = p.organization_id
left join public.units u on u.id = p.unit_id;

-- ---------- RPC: hitung nilai akhir dengan bobot resmi PMI ----------
-- Nilai Akhir = 40% Pengetahuan + 20% Sikap + 40% Keterampilan
create or replace function public.compute_final_scores(p_kegiatan_id uuid)
returns int language plpgsql security definer set search_path = public as $$
declare
  v_threshold numeric := 75;
  v_count int := 0;
  rec record;
begin
  if not public.is_staff() then
    raise exception 'Hanya staf yang boleh menghitung nilai';
  end if;

  select sk_percentage into v_threshold
  from public.trainings t
  join public.kegiatan k on k.training_id = t.id
  where k.id = p_kegiatan_id;

  v_threshold := coalesce(v_threshold, 75);

  for rec in
    select r.id,
      coalesce(round(avg(case when kp.aspect='pengetahuan' then kp.score end),2),0) as penget,
      coalesce(round(avg(case when kp.aspect='sikap' then kp.score end),2),0) as sikap,
      coalesce(round(avg(case when kp.aspect='keterampilan' then kp.score end),2),0) as ketram
    from public.registrations r
    left join public.kap_records kp on kp.registration_id = r.id
    where r.kegiatan_id = p_kegiatan_id and r.status = 'accepted'
    group by r.id
  loop
    insert into public.final_assessments
      (kegiatan_id, registration_id, knowledge_score, attitude_score, skill_score,
       final_score, threshold, is_passed, computed_by, computed_at)
    values
      (p_kegiatan_id, rec.id, rec.penget, rec.sikap, rec.ketram,
       round(rec.penget*0.4 + rec.sikap*0.2 + rec.ketram*0.4, 2),
       v_threshold,
       round(rec.penget*0.4 + rec.sikap*0.2 + rec.ketram*0.4, 2) >= v_threshold,
       auth.uid(), now())
    on conflict (registration_id) do update set
      knowledge_score = excluded.knowledge_score,
      attitude_score = excluded.attitude_score,
      skill_score = excluded.skill_score,
      final_score = excluded.final_score,
      threshold = excluded.threshold,
      is_passed = excluded.is_passed,
      computed_by = excluded.computed_by,
      computed_at = now();
    v_count := v_count + 1;
  end loop;

  return v_count;
end $$;

-- ---------- RPC: statistik dashboard ----------
create or replace function public.dashboard_stats(p_kegiatan_id uuid default null)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare res jsonb;
begin
  select jsonb_build_object(
    'total_kegiatan', (select count(*) from public.kegiatan where p_kegiatan_id is null or id = p_kegiatan_id),
    'kegiatan_aktif', (select count(*) from public.kegiatan where status in ('registration','selection','ongoing','grading','certifying') and (p_kegiatan_id is null or id = p_kegiatan_id)),
    'total_peserta', (select count(*) from public.registrations r where r.status in ('accepted','verified','submitted') and (p_kegiatan_id is null or r.kegiatan_id = p_kegiatan_id)),
    'total_pelatih', (select count(*) from public.trainers where is_active),
    'lulus', (select count(*) from public.final_assessments fa where fa.is_passed and (p_kegiatan_id is null or fa.kegiatan_id = p_kegiatan_id)),
    'tidak_lulus', (select count(*) from public.final_assessments fa where not fa.is_passed and (p_kegiatan_id is null or fa.kegiatan_id = p_kegiatan_id)),
    'sertifikat_draft', (select count(*) from public.certificates c where c.status = 'draft' and (p_kegiatan_id is null or c.kegiatan_id = p_kegiatan_id)),
    'dokumen_missing', (select count(*) from public.compliance_documents d where d.status = 'missing' and (p_kegiatan_id is null or d.kegiatan_id = p_kegiatan_id)),
    'dokumen_verified', (select count(*) from public.compliance_documents d where d.status = 'verified' and (p_kegiatan_id is null or d.kegiatan_id = p_kegiatan_id))
  ) into res;
  return res;
end $$;

-- ---------- Trigger: buat profil otomatis untuk user baru ----------
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name, role)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email,'@',1)),
    coalesce(new.raw_user_meta_data ->> 'role', 'peserta')
  )
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
