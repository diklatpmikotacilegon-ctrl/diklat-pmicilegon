-- Worksheet input nilai (mengikuti template Drive) perlu menampilkan nilai yang
-- sudah tersimpan supaya penginput bisa melengkapi/mengoreksi sel, bukan
-- mengetik ulang. Anon tidak boleh membaca tabel nilai langsung (RLS), jadi
-- disediakan RPC yang lebih dulu memvalidasi token tugas.
create or replace function public.task_read_scores(p_token text, p_kind text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  t public.assessment_tasks;
  v_data jsonb := '[]'::jsonb;
begin
  if p_token is null or length(p_token) < 20 then
    return null;
  end if;

  select * into t
    from public.assessment_tasks
   where token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex')
     and revoked_at is null
     and (expires_at is null or expires_at > now())
     and (starts_at is null or starts_at <= now());

  if not found then
    return null;
  end if;

  if t.scope not in (p_kind, 'semua') then
    return jsonb_build_object('ok', true, 'rows', '[]'::jsonb);
  end if;

  if p_kind = 'kap' then
    select coalesce(jsonb_agg(jsonb_build_object(
             'registration_id', k.registration_id,
             'date', k.date, 'aspect', k.aspect, 'score', k.score) order by k.date), '[]'::jsonb)
      into v_data
      from public.kap_records k
     where k.kegiatan_id = t.kegiatan_id
       and (t.registration_id is null or k.registration_id = t.registration_id);

  elsif p_kind = 'sikap' then
    select coalesce(jsonb_agg(jsonb_build_object(
             'registration_id', a.registration_id, 'date', a.date,
             'disiplin', a.disiplin, 'kesopanan', a.kesopanan, 'motivasi', a.motivasi,
             'kerjasama', a.kerjasama, 'kreativitas', a.kreativitas) order by a.date), '[]'::jsonb)
      into v_data
      from public.attitude_scores a
     where a.kegiatan_id = t.kegiatan_id
       and (t.registration_id is null or a.registration_id = t.registration_id);

  elsif p_kind in ('pretest', 'posttest') then
    select coalesce(jsonb_agg(jsonb_build_object(
             'registration_id', r.registration_id, 'date', r.date, 'score', r.score)
             order by r.date), '[]'::jsonb)
      into v_data
      from public.test_results r
     where r.kegiatan_id = t.kegiatan_id
       and r.kind = p_kind
       and (t.registration_id is null or r.registration_id = t.registration_id);

  elsif p_kind = 'harian' then
    select coalesce(jsonb_agg(jsonb_build_object(
             'registration_id', r.registration_id, 'date', r.date,
             'material_code', r.material_code, 'score', r.score,
             'correct', r.correct, 'total_questions', r.total_questions)
             order by r.date), '[]'::jsonb)
      into v_data
      from public.test_results r
     where r.kegiatan_id = t.kegiatan_id
       and r.kind = 'daily'
       and (t.registration_id is null or r.registration_id = t.registration_id);

  elsif p_kind = 'simulasi' then
    select coalesce(jsonb_agg(jsonb_build_object(
             'registration_id', s.registration_id, 'sim_no', s.sim_no, 'score', s.score)
             order by s.sim_no), '[]'::jsonb)
      into v_data
      from public.simulation_scores s
     where s.kegiatan_id = t.kegiatan_id
       and (t.registration_id is null or s.registration_id = t.registration_id);

  elsif p_kind = 'akhir' then
    select coalesce(jsonb_agg(jsonb_build_object(
             'id', e.id, 'form_type', e.form_type, 'date', e.date,
             'day_no', e.day_no, 'answers', e.answers, 'comment', e.comment)
             order by e.date desc), '[]'::jsonb)
      into v_data
      from public.evaluations e
     where e.kegiatan_id = t.kegiatan_id;
  else
    return jsonb_build_object('ok', false, 'message', 'Jenis penilaian tidak dikenal.');
  end if;

  update public.assessment_tasks set last_used_at = now() where id = t.id;
  return jsonb_build_object('ok', true, 'rows', v_data);
end $$;

grant execute on function public.task_read_scores(text, text) to anon, authenticated;
