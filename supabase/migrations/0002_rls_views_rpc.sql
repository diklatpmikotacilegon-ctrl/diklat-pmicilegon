-- =====================================================================
-- SIMDIKLAT — RLS, Views & RPC (v3, kompak & idempoten)
-- Catatan: dieksekusi dengan dollar-quoting agar bebas konflik kutip.
-- =====================================================================

create or replace function public.current_role()
returns text language sql stable security definer set search_path = public as $fn$
  select role from public.profiles where id = auth.uid()
$fn$;

create or replace function public.is_staff()
returns boolean language sql stable security definer set search_path = public as $fn$
  select coalesce((select role in ('super_admin','admin','provinsi','pusat','pelatih')
                   from public.profiles where id = auth.uid()), false)
$fn$;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $fn$
  select coalesce((select role in ('super_admin','admin')
                   from public.profiles where id = auth.uid()), false)
$fn$;

do $do$
declare t text;
begin
  foreach t in array array[
    'organizations','units','profiles','trainings','training_curriculum','trainers',
    'kegiatan','kegiatan_trainers','kegiatan_days','sessions','registrations',
    'selection_assessments','interview_aspects','interview_scores','attendance',
    'questions','test_results','kap_records','attitude_scores','simulation_scores',
    'final_assessments','evaluation_questions','evaluations','certificates',
    'checklist_items','compliance_documents','register_submissions','letters',
    'reports','budget_items','announcements','audit_logs'
  ] loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $do$;

-- Master data: baca untuk semua user login
do $do$
declare t text;
begin
  foreach t in array array[
    'organizations','units','trainings','training_curriculum','trainers','kegiatan',
    'kegiatan_trainers','kegiatan_days','sessions','interview_aspects','questions',
    'evaluation_questions','checklist_items','announcements','budget_items'
  ] loop
    execute format('create policy read_all on public.%I for select using (auth.role() = $q$authenticated$q$)', t);
  end loop;
end $do$;

-- Master data: tulis hanya admin
do $do$
declare t text;
begin
  foreach t in array array[
    'organizations','units','trainings','training_curriculum','trainers',
    'interview_aspects','questions','evaluation_questions','checklist_items'
  ] loop
    execute format('create policy write_admin on public.%I for all using (public.is_admin()) with check (public.is_admin())', t);
  end loop;
end $do$;

-- Profil
create policy profiles_self_read on public.profiles
  for select using (id = auth.uid() or public.is_staff());
create policy profiles_self_update on public.profiles
  for update using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());
create policy profiles_admin_insert on public.profiles
  for insert with check (id = auth.uid() or public.is_admin());

-- Data operasional: staff penuh
do $do$
declare t text;
begin
  foreach t in array array[
    'kegiatan','kegiatan_trainers','kegiatan_days','sessions','attendance',
    'test_results','kap_records','attitude_scores','simulation_scores',
    'final_assessments','certificates','compliance_documents','register_submissions',
    'letters','reports','announcements','budget_items'
  ] loop
    execute format('create policy staff_all on public.%I for all using (public.is_staff()) with check (public.is_staff())', t);
  end loop;
end $do$;

-- Registrasi
create policy reg_read on public.registrations for select using (
  public.is_staff() or profile_id = auth.uid()
  or lower(email) = lower(coalesce(auth.jwt() ->> $q$email$q$, $q$$q$))
);
create policy reg_insert on public.registrations for insert with check (true);
create policy reg_update on public.registrations for update using (
  public.is_staff() or profile_id = auth.uid()
  or lower(email) = lower(coalesce(auth.jwt() ->> $q$email$q$, $q$$q$))
) with check (true);

-- Peserta: baca hasil miliknya sendiri
do $do$
declare t text;
begin
  foreach t in array array[
    'attendance','test_results','kap_records','attitude_scores',
    'simulation_scores','final_assessments','certificates'
  ] loop
    execute format($f$create policy own_read on public.%I for select using (
      exists (select 1 from public.registrations r
              where r.id = %I.registration_id
                and (r.profile_id = auth.uid()
                     or lower(r.email) = lower(coalesce(auth.jwt() ->> $q$email$q$, $q$$q$)))))
    $f$, t, t);
  end loop;
end $do$;

-- Seleksi, evaluasi, audit
create policy sel_all on public.selection_assessments for all using (public.is_staff()) with check (public.is_staff());
create policy isc_all on public.interview_scores for all using (public.is_staff()) with check (public.is_staff());
create policy eval_insert on public.evaluations for insert with check (true);
create policy eval_read on public.evaluations for select using (public.is_staff());
create policy audit_admin on public.audit_logs for all using (public.is_admin()) with check (public.is_admin());

-- Views
create or replace view public.v_final_scores as
select fa.id, fa.kegiatan_id, k.name as kegiatan_name, r.id as registration_id,
  r.full_name, r.origin, fa.knowledge_score, fa.attitude_score, fa.skill_score,
  fa.final_score, fa.threshold, fa.is_passed,
  case when fa.final_score >= 85 then 'A' when fa.final_score >= 75 then 'B'
       when fa.final_score >= 65 then 'C' when fa.final_score >= 55 then 'D'
       else 'E' end as grade,
  fa.computed_at
from public.final_assessments fa
join public.registrations r on r.id = fa.registration_id
join public.kegiatan k on k.id = fa.kegiatan_id;

create or replace view public.v_profiles as
select p.*, o.name as organization_name, u.name as unit_name
from public.profiles p
left join public.organizations o on o.id = p.organization_id
left join public.units u on u.id = p.unit_id;

-- RPC hitung nilai akhir: 40% Pengetahuan + 20% Sikap + 40% Keterampilan
create or replace function public.compute_final_scores(p_kegiatan_id uuid)
returns int language plpgsql security definer set search_path = public as $fn$
declare v_threshold numeric := 75; v_count int := 0; rec record;
begin
  if not public.is_staff() then
    raise exception $m$Hanya staf yang boleh menghitung nilai$m$;
  end if;
  select t.sk_percentage into v_threshold
    from public.trainings t join public.kegiatan k on k.training_id = t.id
   where k.id = p_kegiatan_id;
  v_threshold := coalesce(v_threshold, 75);
  for rec in
    select r.id,
      coalesce(round(avg(kp.score) filter (where kp.aspect = $a$pengetahuan$a$), 2), 0) as penget,
      coalesce(round(avg(kp.score) filter (where kp.aspect = $a$sikap$a$), 2), 0) as sikap,
      coalesce(round(avg(kp.score) filter (where kp.aspect = $a$keterampilan$a$), 2), 0) as ketram
    from public.registrations r
    left join public.kap_records kp on kp.registration_id = r.id
    where r.kegiatan_id = p_kegiatan_id and r.status = $s$accepted$s$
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
end $fn$;

-- RPC statistik dashboard
create or replace function public.dashboard_stats(p_kegiatan_id uuid default null)
returns jsonb language plpgsql stable security definer set search_path = public as $fn$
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
end $fn$;

-- Trigger profil otomatis untuk user baru
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $fn$
begin
  insert into public.profiles (id, email, full_name, role)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> $k$full_name$k$, split_part(new.email, $k$@$k$, 1)),
    coalesce(new.raw_user_meta_data ->> $k$role$k$, $k$peserta$k$)
  )
  on conflict (id) do nothing;
  return new;
end $fn$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
