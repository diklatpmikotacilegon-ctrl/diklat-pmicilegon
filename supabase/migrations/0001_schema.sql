-- =====================================================================
-- SIMDIKLAT PMI KOTA CILEGON — Skema Inti
-- Dirancang dari analisis dokumen Google Drive "PELATIHAN PMI CILEGON APP"
-- (Katalog Pelatihan, Kerangka Acuan, Jadwal Diklat, SMK, Tabulasi
--  Evaluasi Harian/Akhir, Rekap KAP, Transkrip Nilai, Checklist 24 Dokumen)
-- =====================================================================

create extension if not exists "pgcrypto";

-- ---------- Helper: updated_at ----------
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- ---------- Organisasi & Unit ----------
create table if not exists public.organizations (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  name text not null,
  type text not null check (type in ('pusat','provinsi','cabang','unit')),
  parent_id uuid references public.organizations(id) on delete set null,
  address text,
  phone text,
  email text,
  created_at timestamptz not null default now()
);

create table if not exists public.units (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid references public.organizations(id) on delete cascade,
  code text unique not null,
  name text not null,
  type text not null default 'universitas'
    check (type in ('universitas','sekolah','markas','lainnya')),
  address text,
  contact_person text,
  phone text,
  email text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- ---------- Profil pengguna (terhubung auth.users) ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text not null,
  phone text,
  role text not null default 'peserta'
    check (role in ('super_admin','admin','provinsi','pusat','pelatih','peserta')),
  organization_id uuid references public.organizations(id) on delete set null,
  unit_id uuid references public.units(id) on delete set null,
  avatar_url text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger trg_profiles_updated before update on public.profiles
  for each row execute function public.set_updated_at();

-- ---------- Master Pelatihan (Katalog Pelatihan) ----------
create table if not exists public.trainings (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  name text not null,
  category text not null default 'dasar'
    check (category in ('dasar','spesialisasi','pelatih','manajemen','lainnya')),
  description text,
  objective text,
  participant_criteria text,
  duration_jpl int not null default 70,
  duration_days int not null default 14,
  cost numeric(12,2) default 0,
  sk_percentage numeric(5,2) not null default 75,
  modules jsonb not null default '[]'::jsonb,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger trg_trainings_updated before update on public.trainings
  for each row execute function public.set_updated_at();

-- ---------- Kurikulum per pelatihan ----------
create table if not exists public.training_curriculum (
  id uuid primary key default gen_random_uuid(),
  training_id uuid not null references public.trainings(id) on delete cascade,
  code text not null,
  material_name text not null,
  unit_kompetensi text,
  jpl int not null default 2,
  sort_order int not null default 0,
  unique (training_id, code)
);

-- ---------- Pelatih / Fasilitator ----------
create table if not exists public.trainers (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid references public.profiles(id) on delete set null,
  full_name text not null,
  gender text check (gender in ('L','P')),
  phone text,
  email text,
  organization text,
  expertise text[] default '{}',
  certification text,
  bio text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- ---------- Kegiatan (batch pelaksanaan Diklat) ----------
create table if not exists public.kegiatan (
  id uuid primary key default gen_random_uuid(),
  training_id uuid not null references public.trainings(id) on delete restrict,
  organization_id uuid references public.organizations(id) on delete set null,
  unit_id uuid references public.units(id) on delete set null,
  code text unique not null,
  name text not null,
  batch text,
  start_date date,
  end_date date,
  location text,
  mode text not null default 'offline' check (mode in ('offline','online','hybrid')),
  status text not null default 'planning'
    check (status in ('planning','registration','selection','ongoing','grading','certifying','completed','cancelled')),
  target_participants int default 0,
  budget numeric(14,2) default 0,
  pic_name text,
  pic_phone text,
  notes text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger trg_kegiatan_updated before update on public.kegiatan
  for each row execute function public.set_updated_at();

create table if not exists public.kegiatan_trainers (
  id uuid primary key default gen_random_uuid(),
  kegiatan_id uuid not null references public.kegiatan(id) on delete cascade,
  trainer_id uuid not null references public.trainers(id) on delete cascade,
  role text not null default 'utama' check (role in ('utama','asisten','pendamping')),
  unique (kegiatan_id, trainer_id)
);

-- ---------- Sesi / Jadwal ----------
create table if not exists public.kegiatan_days (
  id uuid primary key default gen_random_uuid(),
  kegiatan_id uuid not null references public.kegiatan(id) on delete cascade,
  day_no int not null,
  date date,
  theme text,
  unique (kegiatan_id, day_no)
);

create table if not exists public.sessions (
  id uuid primary key default gen_random_uuid(),
  kegiatan_id uuid not null references public.kegiatan(id) on delete cascade,
  day_no int not null default 1,
  session_no int not null default 1,
  date date,
  start_time time,
  end_time time,
  material_code text,
  material_name text not null,
  jpl int not null default 2,
  trainer_id uuid references public.trainers(id) on delete set null,
  method text,
  notes text,
  created_at timestamptz not null default now()
);

-- ---------- Pendaftaran & Seleksi ----------
create table if not exists public.registrations (
  id uuid primary key default gen_random_uuid(),
  kegiatan_id uuid not null references public.kegiatan(id) on delete cascade,
  profile_id uuid references public.profiles(id) on delete set null,
  reg_no text,
  full_name text not null,
  nik text,
  gender text check (gender in ('L','P')),
  birth_place text,
  birth_date date,
  address text,
  phone text,
  email text,
  education text,
  institution text,
  origin text,
  motivation text,
  medical_history text,
  emergency_contact text,
  documents jsonb not null default '{}'::jsonb,
  status text not null default 'submitted'
    check (status in ('draft','submitted','verified','rejected','waitlist','accepted','cancelled')),
  verified_by uuid references public.profiles(id) on delete set null,
  verified_at timestamptz,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger trg_registrations_updated before update on public.registrations
  for each row execute function public.set_updated_at();
create index if not exists idx_registrations_kegiatan on public.registrations(kegiatan_id);

create table if not exists public.selection_assessments (
  id uuid primary key default gen_random_uuid(),
  registration_id uuid unique not null references public.registrations(id) on delete cascade,
  interview_score numeric(5,2),
  interview_notes text,
  health_status text check (health_status in ('sehat','catatan','tidak_layak')),
  physical_status text check (physical_status in ('lulus','tidak_lulus')),
  admin_status text check (admin_status in ('lengkap','kurang')),
  final_status text check (final_status in ('lulus','cadangan','tidak_lulus')),
  assessed_by uuid references public.profiles(id) on delete set null,
  assessed_at timestamptz default now()
);

create table if not exists public.interview_aspects (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  label text not null,
  sort_order int not null default 0
);

create table if not exists public.interview_scores (
  id uuid primary key default gen_random_uuid(),
  registration_id uuid not null references public.registrations(id) on delete cascade,
  aspect_code text not null,
  score int not null check (score between 1 and 5),
  notes text,
  unique (registration_id, aspect_code)
);

-- ---------- Kehadiran ----------
create table if not exists public.attendance (
  id uuid primary key default gen_random_uuid(),
  kegiatan_id uuid not null references public.kegiatan(id) on delete cascade,
  registration_id uuid not null references public.registrations(id) on delete cascade,
  date date not null,
  status text not null default 'hadir' check (status in ('hadir','izin','sakit','alpa')),
  notes text,
  unique (registration_id, date)
);

-- ---------- Bank Soal & Pre/Post Test ----------
create table if not exists public.questions (
  id uuid primary key default gen_random_uuid(),
  training_id uuid references public.trainings(id) on delete cascade,
  material_code text,
  question text not null,
  type text not null default 'benar_salah' check (type in ('benar_salah','pilihan_ganda','esai')),
  options jsonb,
  answer_key text,
  weight numeric(5,2) not null default 1,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.test_results (
  id uuid primary key default gen_random_uuid(),
  kegiatan_id uuid not null references public.kegiatan(id) on delete cascade,
  registration_id uuid not null references public.registrations(id) on delete cascade,
  kind text not null check (kind in ('pretest','posttest','daily')),
  material_code text,
  date date,
  correct int default 0,
  total_questions int default 0,
  score numeric(6,2) default 0,
  unique (registration_id, kind, material_code, date)
);

-- ---------- Penilaian: Pengetahuan, Sikap, Keterampilan (KAP) ----------
create table if not exists public.kap_records (
  id uuid primary key default gen_random_uuid(),
  kegiatan_id uuid not null references public.kegiatan(id) on delete cascade,
  registration_id uuid not null references public.registrations(id) on delete cascade,
  date date not null,
  aspect text not null check (aspect in ('pengetahuan','sikap','keterampilan')),
  score numeric(6,2) not null default 0,
  assessor_id uuid references public.profiles(id) on delete set null,
  notes text,
  unique (registration_id, date, aspect)
);

create table if not exists public.attitude_scores (
  id uuid primary key default gen_random_uuid(),
  kegiatan_id uuid not null references public.kegiatan(id) on delete cascade,
  registration_id uuid not null references public.registrations(id) on delete cascade,
  date date not null,
  disiplin numeric(6,2) not null default 0,
  kesopanan numeric(6,2) not null default 0,
  motivasi numeric(6,2) not null default 0,
  kerjasama numeric(6,2) not null default 0,
  kreativitas numeric(6,2) not null default 0,
  total numeric(8,2) generated always as (disiplin+kesopanan+motivasi+kerjasama+kreativitas) stored,
  assessor_id uuid references public.profiles(id) on delete set null,
  unique (registration_id, date)
);

create table if not exists public.simulation_scores (
  id uuid primary key default gen_random_uuid(),
  kegiatan_id uuid not null references public.kegiatan(id) on delete cascade,
  registration_id uuid not null references public.registrations(id) on delete cascade,
  sim_no int not null default 1,
  score numeric(6,2) not null default 0,
  assessor_id uuid references public.profiles(id) on delete set null,
  notes text,
  unique (registration_id, sim_no)
);

create table if not exists public.final_assessments (
  id uuid primary key default gen_random_uuid(),
  kegiatan_id uuid not null references public.kegiatan(id) on delete cascade,
  registration_id uuid unique not null references public.registrations(id) on delete cascade,
  knowledge_score numeric(6,2) default 0,
  attitude_score numeric(6,2) default 0,
  skill_score numeric(6,2) default 0,
  final_score numeric(6,2) default 0,
  threshold numeric(6,2) default 75,
  is_passed boolean default false,
  computed_by uuid references public.profiles(id) on delete set null,
  computed_at timestamptz default now(),
  notes text
);

-- ---------- Evaluasi (harian pelatih, akhir, perilaku) ----------
create table if not exists public.evaluation_questions (
  id uuid primary key default gen_random_uuid(),
  form_type text not null check (form_type in ('harian_umum','harian_pelatih','akhir','perilaku')),
  code text not null,
  label text not null,
  sort_order int not null default 0,
  unique (form_type, code)
);

create table if not exists public.evaluations (
  id uuid primary key default gen_random_uuid(),
  kegiatan_id uuid not null references public.kegiatan(id) on delete cascade,
  form_type text not null check (form_type in ('harian_umum','harian_pelatih','akhir','perilaku')),
  date date,
  subject_trainer_id uuid references public.trainers(id) on delete set null,
  evaluator_registration_id uuid references public.registrations(id) on delete set null,
  answers jsonb not null default '[]'::jsonb,
  avg_score numeric(5,2),
  baik_pct numeric(5,2),
  kurang_pct numeric(5,2),
  comment text,
  created_at timestamptz not null default now()
);
create index if not exists idx_evaluations_kegiatan on public.evaluations(kegiatan_id, form_type);

-- ---------- Sertifikat & Register ----------
create table if not exists public.certificates (
  id uuid primary key default gen_random_uuid(),
  kegiatan_id uuid not null references public.kegiatan(id) on delete cascade,
  registration_id uuid unique not null references public.registrations(id) on delete cascade,
  pin_number text,
  cert_number text,
  register_number text,
  issued_date date,
  signed_by text,
  status text not null default 'draft'
    check (status in ('draft','registered','approved','issued','revoked')),
  file_url text,
  notes text,
  created_at timestamptz not null default now()
);

create table if not exists public.checklist_items (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  name text not null,
  category text not null default 'adm'
    check (category in ('adm','laporan','nilai','sertifikasi')),
  is_required boolean not null default true,
  sort_order int not null default 0
);

create table if not exists public.compliance_documents (
  id uuid primary key default gen_random_uuid(),
  kegiatan_id uuid not null references public.kegiatan(id) on delete cascade,
  checklist_code text not null references public.checklist_items(code) on delete restrict,
  status text not null default 'missing'
    check (status in ('missing','uploaded','verified','rejected')),
  file_url text,
  file_name text,
  uploaded_by uuid references public.profiles(id) on delete set null,
  uploaded_at timestamptz,
  verified_by uuid references public.profiles(id) on delete set null,
  verified_at timestamptz,
  reviewer_stage text default 'kota' check (reviewer_stage in ('kota','provinsi','pusat')),
  notes text,
  unique (kegiatan_id, checklist_code)
);

create table if not exists public.register_submissions (
  id uuid primary key default gen_random_uuid(),
  kegiatan_id uuid not null references public.kegiatan(id) on delete cascade,
  submission_no text,
  submitted_to text not null default 'provinsi' check (submitted_to in ('provinsi','pusat')),
  status text not null default 'draft'
    check (status in ('draft','submitted','in_review','revision','approved','rejected')),
  checklist_snapshot jsonb,
  register_numbers jsonb,
  notes text,
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  review_notes text,
  created_at timestamptz not null default now()
);

-- ---------- Surat & Laporan ----------
create table if not exists public.letters (
  id uuid primary key default gen_random_uuid(),
  kegiatan_id uuid references public.kegiatan(id) on delete cascade,
  type text not null,
  letter_number text,
  title text not null,
  content jsonb not null default '{}'::jsonb,
  status text not null default 'draft' check (status in ('draft','final','sent')),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  kegiatan_id uuid not null references public.kegiatan(id) on delete cascade,
  type text not null default 'panitia' check (type in ('panitia','pelatih','notulen')),
  trainer_id uuid references public.trainers(id) on delete set null,
  title text,
  sections jsonb not null default '{}'::jsonb,
  status text not null default 'draft' check (status in ('draft','submitted','approved')),
  prepared_by uuid references public.profiles(id) on delete set null,
  approved_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger trg_reports_updated before update on public.reports
  for each row execute function public.set_updated_at();

-- ---------- Anggaran ----------
create table if not exists public.budget_items (
  id uuid primary key default gen_random_uuid(),
  kegiatan_id uuid not null references public.kegiatan(id) on delete cascade,
  category text not null,
  description text not null,
  unit text default 'kegiatan',
  qty numeric(10,2) default 1,
  unit_cost numeric(14,2) default 0,
  amount numeric(14,2) generated always as (qty*unit_cost) stored
);

-- ---------- Pengumuman & Audit ----------
create table if not exists public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text,
  audience text default 'semua' check (audience in ('semua','peserta','pelatih','admin')),
  kegiatan_id uuid references public.kegiatan(id) on delete cascade,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.audit_logs (
  id bigint generated always as identity primary key,
  actor uuid references public.profiles(id) on delete set null,
  action text not null,
  entity text,
  entity_id text,
  detail jsonb,
  created_at timestamptz not null default now()
);
