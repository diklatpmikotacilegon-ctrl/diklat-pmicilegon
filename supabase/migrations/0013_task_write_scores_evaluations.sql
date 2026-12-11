-- Cakupan tugas "akhir" pada template Drive mencakup evaluasi harian
-- (5 butir umum + 13 indikator fasilitator) DAN evaluasi akhir. Sebelumnya
-- RPC hanya menerima p_kind = 'akhir' sehingga lembar harian ditolak dengan
-- "Jenis penilaian tidak dikenal".
create or replace function public.task_write_scores(
  p_token text,
  p_registration_id uuid,
  p_kind text,
  p_payload jsonb
)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  t public.assessment_tasks;
  v_kegiatan uuid;
  v_rows int := 0;
  v_answers jsonb;
  v_n int := 0;
  v_avg numeric := 0;
  v_baik int := 0;
  v_kurang int := 0;
  v_form text;
  v_hari int;
begin
  if p_token is null then
    return jsonb_build_object('ok', false, 'message', 'Token tidak valid.');
  end if;

  select * into t
    from public.assessment_tasks
   where token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex')
     and revoked_at is null
     and (expires_at is null or expires_at > now())
     and (starts_at is null or starts_at <= now());

  if not found then
    return jsonb_build_object('ok', false, 'message', 'Tugas tidak ditemukan, belum berlaku, atau sudah kedaluwarsa.');
  end if;

  -- 'akhir' mencakup tiga lembar evaluasi (umum, fasilitator, akhir).
  if t.scope not in (p_kind, 'semua', 'akhir') then
    return jsonb_build_object('ok', false, 'message', 'Tugas ini tidak mencakup jenis penilaian tersebut.');
  end if;

  if p_kind not in ('kap', 'pretest', 'posttest', 'harian', 'simulasi', 'sikap', 'harian_umum', 'harian_pelatih', 'akhir') then
    return jsonb_build_object('ok', false, 'message', 'Jenis penilaian tidak dikenal.');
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
           x.aspect, x.score, p_payload->>'notes'
      from jsonb_to_recordset(coalesce(p_payload->'items', '[]'::jsonb)) as x(aspect text, score numeric)
     where x.aspect in ('pengetahuan', 'sikap', 'keterampilan') and x.score is not null
    on conflict (registration_id, date, aspect)
      do update set score = excluded.score, notes = excluded.notes;
    get diagnostics v_rows = row_count;

  elsif p_kind in ('pretest', 'posttest', 'harian') then
    insert into public.test_results (kegiatan_id, registration_id, kind, material_code, date, correct, total_questions, score)
    values (t.kegiatan_id, p_registration_id,
            case when p_kind = 'harian' then 'daily' else p_kind end,
            coalesce(p_payload->>'material_code', ''),
            coalesce((p_payload->>'date')::date, current_date),
            coalesce((p_payload->>'correct')::int, 0),
            coalesce((p_payload->>'total_questions')::int, 0),
            coalesce((p_payload->>'score')::numeric, 0))
    on conflict (registration_id, kind, material_code, date)
      do update set correct = excluded.correct, total_questions = excluded.total_questions, score = excluded.score;
    get diagnostics v_rows = row_count;

  elsif p_kind in ('harian_umum', 'harian_pelatih', 'akhir') then
    v_answers := coalesce(p_payload->'answers', '[]'::jsonb);
    select count(*), coalesce(avg((x->>'score')::numeric), 0),
           count(*) filter (where (x->>'score')::numeric >= 3),
           count(*) filter (where (x->>'score')::numeric <= 1)
      into v_n, v_avg, v_baik, v_kurang
      from jsonb_array_elements(v_answers) as x;

    if v_n = 0 then
      return jsonb_build_object('ok', false, 'message', 'Belum ada jawaban yang diisi.');
    end if;

    v_form := p_kind;
    v_hari := nullif(p_payload->>'day_no', '')::int;

    insert into public.evaluations
      (kegiatan_id, form_type, date, day_no, evaluator_registration_id, answers, avg_score, baik_pct, kurang_pct, comment)
    values (t.kegiatan_id, v_form,
            coalesce((p_payload->>'date')::date, current_date),
            v_hari,
            p_registration_id, v_answers,
            round(v_avg, 2), round(v_baik::numeric / v_n * 100, 2), round(v_kurang::numeric / v_n * 100, 2),
            p_payload->>'comment');
    get diagnostics v_rows = row_count;

  else
    return jsonb_build_object('ok', false, 'message', 'Jenis penilaian tidak dikenal.');
  end if;

  perform public.finalize_registration_score(p_registration_id);

  update public.assessment_tasks set last_used_at = now() where id = t.id;
  return jsonb_build_object('ok', true, 'rows', v_rows);
end $function$;
