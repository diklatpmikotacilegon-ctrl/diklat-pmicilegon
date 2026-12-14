export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type UserRole =
  | "super_admin"
  | "admin"
  | "provinsi"
  | "pusat"
  | "pelatih"
  /** Operator unit penyelenggara: hanya mengelola kegiatan yang ia buat. */
  | "operator"
  | "peserta";

export interface Organization {
  id: string;
  code: string;
  name: string;
  type: "pusat" | "provinsi" | "cabang" | "unit";
  parent_id: string | null;
  address: string | null;
  phone: string | null;
  email: string | null;
  created_at: string;
}

export interface Unit {
  id: string;
  organization_id: string | null;
  code: string;
  name: string;
  type: "universitas" | "sekolah" | "markas" | "lainnya";
  short_name: string | null;
  address: string | null;
  contact_person: string | null;
  phone: string | null;
  email: string | null;
  is_active: boolean;
  created_by: string | null;
  created_at: string;
}

export interface Profile {
  id: string;
  email: string | null;
  full_name: string;
  phone: string | null;
  role: UserRole;
  organization_id: string | null;
  unit_id: string | null;
  avatar_url: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Training {
  id: string;
  code: string;
  name: string;
  category: "dasar" | "spesialisasi" | "pelatih" | "manajemen" | "lainnya";
  description: string | null;
  objective: string | null;
  participant_criteria: string | null;
  duration_jpl: number;
  duration_days: number;
  cost: number | null;
  sk_percentage: number;
  modules: Json;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface CurriculumItem {
  id: string;
  training_id: string;
  code: string;
  material_name: string;
  unit_kompetensi: string | null;
  jpl: number;
  sort_order: number;
}

export interface Trainer {
  id: string;
  profile_id: string | null;
  full_name: string;
  gender: "L" | "P" | null;
  phone: string | null;
  email: string | null;
  organization: string | null;
  expertise: string[] | null;
  certification: string | null;
  bio: string | null;
  is_active: boolean;
  created_at: string;
}

export type KegiatanStatus =
  | "planning"
  | "registration"
  | "selection"
  | "ongoing"
  | "grading"
  | "certifying"
  | "completed"
  /** Gagal di tengah pelaksanaan, berbeda dari "dibatalkan" sejak awal. */
  | "failed"
  | "cancelled";

/** Satu dokumen baku yang disalin ke folder Drive kegiatan. */
export interface KegiatanDriveFile {
  id: string;
  kegiatan_id: string;
  kunci: string;
  nama: string;
  subfolder: string;
  file_id: string;
  web_view_link: string | null;
  created_at: string;
}

export interface Kegiatan {
  id: string;
  training_id: string;
  organization_id: string | null;
  unit_id: string | null;
  code: string;
  name: string;
  batch: string | null;
  start_date: string | null;
  end_date: string | null;
  location: string | null;
  mode: "offline" | "online" | "hybrid";
  status: KegiatanStatus;
  target_participants: number | null;
  /** Alasan kegiatan gagal (status `failed`). */
  failure_reason: string | null;
  failed_at: string | null;
  pic_name: string | null;
  pic_phone: string | null;
  notes: string | null;
  created_by: string | null;
  /** Folder Drive kegiatan (ADM / TRANSKIP NILAI / LAPORAN ada di dalamnya). */
  drive_folder_id: string | null;
  drive_folder_url: string | null;
  drive_folder_manual: boolean;
  created_at: string;
  updated_at: string;
}

export interface Session {
  id: string;
  kegiatan_id: string;
  day_no: number;
  session_no: number;
  date: string | null;
  start_time: string | null;
  end_time: string | null;
  material_code: string | null;
  material_name: string;
  jpl: number;
  trainer_id: string | null;
  method: string | null;
  notes: string | null;
  created_at: string;
}

export type RegistrationStatus =
  | "draft"
  | "submitted"
  | "verified"
  | "rejected"
  | "waitlist"
  | "accepted"
  | "cancelled";

export interface Registration {
  id: string;
  kegiatan_id: string;
  profile_id: string | null;
  reg_no: string | null;
  full_name: string;
  nik: string | null;
  gender: "L" | "P" | null;
  birth_place: string | null;
  birth_date: string | null;
  address: string | null;
  phone: string | null;
  email: string | null;
  education: string | null;
  institution: string | null;
  origin: string | null;
  motivation: string | null;
  medical_history: string | null;
  emergency_contact: string | null;
  documents: Json;
  status: RegistrationStatus;
  verified_by: string | null;
  verified_at: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface Attendance {
  id: string;
  kegiatan_id: string;
  registration_id: string;
  date: string;
  status: "hadir" | "izin" | "sakit" | "alpa";
  notes: string | null;
}

export interface TestResult {
  id: string;
  kegiatan_id: string;
  registration_id: string;
  kind: "pretest" | "posttest" | "daily";
  material_code: string | null;
  date: string | null;
  correct: number | null;
  total_questions: number | null;
  score: number | null;
}

export interface KapRecord {
  id: string;
  kegiatan_id: string;
  registration_id: string;
  date: string;
  aspect: "pengetahuan" | "sikap" | "keterampilan";
  score: number;
  assessor_id: string | null;
  notes: string | null;
}

export interface AttitudeScore {
  id: string;
  kegiatan_id: string;
  registration_id: string;
  date: string;
  disiplin: number;
  kesopanan: number;
  motivasi: number;
  kerjasama: number;
  kreativitas: number;
  total: number | null;
  assessor_id: string | null;
}

export interface SimulationScore {
  id: string;
  kegiatan_id: string;
  registration_id: string;
  sim_no: number;
  score: number;
  assessor_id: string | null;
  notes: string | null;
}

export interface FinalAssessment {
  id: string;
  kegiatan_id: string;
  registration_id: string;
  knowledge_score: number | null;
  attitude_score: number | null;
  skill_score: number | null;
  final_score: number | null;
  threshold: number | null;
  is_passed: boolean | null;
  computed_by: string | null;
  computed_at: string | null;
  notes: string | null;
}

export interface EvaluationQuestion {
  id: string;
  form_type: "harian_umum" | "harian_pelatih" | "akhir" | "perilaku";
  code: string;
  label: string;
  sort_order: number;
}

export interface Evaluation {
  id: string;
  kegiatan_id: string;
  form_type: "harian_umum" | "harian_pelatih" | "akhir" | "perilaku";
  date: string | null;
  day_no: number | null;
  subject_trainer_id: string | null;
  evaluator_registration_id: string | null;
  answers: Json;
  avg_score: number | null;
  baik_pct: number | null;
  kurang_pct: number | null;
  comment: string | null;
  created_at: string;
}

export interface Certificate {
  id: string;
  kegiatan_id: string;
  registration_id: string;
  pin_number: string | null;
  cert_number: string | null;
  register_number: string | null;
  issued_date: string | null;
  signed_by: string | null;
  status: "draft" | "registered" | "approved" | "issued" | "revoked";
  file_url: string | null;
  notes: string | null;
  created_at: string;
}

export interface ChecklistItem {
  id: string;
  code: string;
  name: string;
  category: "adm" | "laporan" | "nilai" | "sertifikasi";
  is_required: boolean;
  sort_order: number;
}

export interface ComplianceDocument {
  id: string;
  kegiatan_id: string;
  checklist_code: string;
  status: "missing" | "uploaded" | "verified" | "rejected";
  file_url: string | null;
  file_name: string | null;
  file_mime: string | null;
  file_size: number | null;
  uploaded_by: string | null;
  uploaded_at: string | null;
  verified_by: string | null;
  verified_at: string | null;
  reviewer_stage: "kota" | "provinsi" | "pusat" | null;
  notes: string | null;
}

export interface RegisterSubmission {
  id: string;
  kegiatan_id: string;
  submission_no: string | null;
  submitted_to: "provinsi" | "pusat";
  status: "draft" | "submitted" | "in_review" | "revision" | "approved" | "rejected";
  checklist_snapshot: Json | null;
  register_numbers: Json | null;
  notes: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  review_notes: string | null;
  created_at: string;
}

export interface Report {
  id: string;
  kegiatan_id: string;
  type: "panitia" | "pelatih" | "notulen";
  trainer_id: string | null;
  title: string | null;
  sections: Json;
  status: "draft" | "submitted" | "approved";
  prepared_by: string | null;
  approved_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface Announcement {
  id: string;
  title: string;
  body: string | null;
  audience: "semua" | "peserta" | "pelatih" | "admin";
  kegiatan_id: string | null;
  created_by: string | null;
  created_at: string;
}

export interface SelectionAssessment {
  id: string;
  registration_id: string;
  interview_score: number | null;
  interview_notes: string | null;
  health_status: "sehat" | "catatan" | "tidak_layak" | null;
  physical_status: "lulus" | "tidak_lulus" | null;
  admin_status: "lengkap" | "kurang" | null;
  final_status: "lulus" | "cadangan" | "tidak_lulus" | null;
  assessed_by: string | null;
  assessed_at: string | null;
}

type RowOf<T> = { [K in keyof T]: T[K] };

type TableDef<T> = {
  Row: RowOf<T>;
  Insert: Partial<RowOf<T>>;
  Update: Partial<RowOf<T>>;
  Relationships: [];
};

type ViewDef<T> = {
  Row: RowOf<T>;
  Relationships: [];
};


export interface KegiatanTrainer {
  kegiatan_id: string;
  trainer_id: string;
  role: "utama" | "asisten" | "pendamping";
}

export interface KegiatanDay {
  id: string;
  kegiatan_id: string;
  day_no: number;
  date: string | null;
  theme: string | null;
}

export interface InterviewScore {
  id: string;
  registration_id: string;
  aspect_code: string;
  score: number;
  notes: string | null;
}

export interface Letter {
  id: string;
  kegiatan_id: string | null;
  type: string;
  letter_number: string | null;
  title: string;
  content: Json;
  status: "draft" | "final" | "sent";
  created_by: string | null;
  created_at: string;
}

export interface BudgetItem {
  id: string;
  kegiatan_id: string;
  category: string;
  description: string;
  unit: string | null;
  qty: number | null;
  unit_cost: number | null;
  amount: number | null;
}

export interface AuditLog {
  id: number;
  actor: string | null;
  action: string;
  entity: string | null;
  entity_id: string | null;
  detail: Json | null;
  created_at: string;
}

export interface Notification {
  id: string;
  recipient_id: string | null;
  role_audience: UserRole | null;
  kind: "info" | "success" | "warning" | "danger";
  title: string;
  body: string | null;
  href: string | null;
  entity: string | null;
  entity_id: string | null;
  read_at: string | null;
  created_at: string;
}

export interface AssessmentTask {
  id: string;
  kegiatan_id: string;
  registration_id: string | null;
  assignee_name: string;
  assignee_phone: string | null;
  scope: string;
  token_hash: string;
  starts_at: string | null;
  expires_at: string | null;
  revoked_at: string | null;
  created_by: string | null;
  created_at: string;
  last_used_at: string | null;
  notes: string | null;
}

export interface Database {
  public: {
    Tables: {
      kegiatan_drive_files: TableDef<KegiatanDriveFile>;
      organizations: TableDef<Organization>;
      units: TableDef<Unit>;
      profiles: TableDef<Profile>;
      trainings: TableDef<Training>;
      training_curriculum: TableDef<CurriculumItem>;
      trainers: TableDef<Trainer>;
      kegiatan: TableDef<Kegiatan>;
      sessions: TableDef<Session>;
      registrations: TableDef<Registration>;
      attendance: TableDef<Attendance>;
      test_results: TableDef<TestResult>;
      kap_records: TableDef<KapRecord>;
      attitude_scores: TableDef<AttitudeScore>;
      simulation_scores: TableDef<SimulationScore>;
      final_assessments: TableDef<FinalAssessment>;
      evaluation_questions: TableDef<EvaluationQuestion>;
      evaluations: TableDef<Evaluation>;
      certificates: TableDef<Certificate>;
      checklist_items: TableDef<ChecklistItem>;
      compliance_documents: TableDef<ComplianceDocument>;
      register_submissions: TableDef<RegisterSubmission>;
      reports: TableDef<Report>;
      announcements: TableDef<Announcement>;
      selection_assessments: TableDef<SelectionAssessment>;
      kegiatan_trainers: TableDef<KegiatanTrainer>;
      kegiatan_days: TableDef<KegiatanDay>;
      interview_scores: TableDef<InterviewScore>;
      letters: TableDef<Letter>;
      budget_items: TableDef<BudgetItem>;
      audit_logs: TableDef<AuditLog>;
      notifications: TableDef<Notification>;
      assessment_tasks: TableDef<AssessmentTask>;
    };
    Views: {
      v_final_scores: ViewDef<{
        id: string;
        kegiatan_id: string;
        kegiatan_name: string;
        registration_id: string;
        full_name: string;
        origin: string | null;
        knowledge_score: number | null;
        attitude_score: number | null;
        skill_score: number | null;
        final_score: number | null;
        threshold: number | null;
        is_passed: boolean | null;
        grade: string;
        computed_at: string | null;
      }>;
      v_profiles: ViewDef<Profile & { organization_name: string | null; unit_name: string | null }>;
      /** Operator unit beserta jumlah kegiatan yang ia buat (migrasi 0016). */
      v_operator_unit: ViewDef<{
        id: string;
        full_name: string;
        email: string | null;
        phone: string | null;
        unit_id: string | null;
        is_active: boolean;
        unit_name: string | null;
        jumlah_kegiatan: number | null;
      }>;
    };
    Functions: {
      dashboard_stats: { Args: { p_kegiatan_id?: string | null }; Returns: Json };
      compute_final_scores: { Args: { p_kegiatan_id: string }; Returns: number };
      verify_certificate: { Args: { p_pin: string }; Returns: Json };
      assessment_task_by_token: { Args: { p_token: string }; Returns: Json };
      assessment_task_context: { Args: { p_token: string }; Returns: Json };
      finalize_registration_score: { Args: { p_registration_id: string }; Returns: undefined };
      task_write_scores: {
        Args: { p_token: string; p_registration_id: string; p_kind: string; p_payload: Json };
        Returns: Json;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}

export type Tables = {
  organizations: Organization;
  units: Unit;
  profiles: Profile;
  trainings: Training;
  training_curriculum: CurriculumItem;
  trainers: Trainer;
  kegiatan: Kegiatan;
  sessions: Session;
  registrations: Registration;
  attendance: Attendance;
  test_results: TestResult;
  kap_records: KapRecord;
  attitude_scores: AttitudeScore;
  simulation_scores: SimulationScore;
  final_assessments: FinalAssessment;
  evaluation_questions: EvaluationQuestion;
  evaluations: Evaluation;
  certificates: Certificate;
  checklist_items: ChecklistItem;
  compliance_documents: ComplianceDocument;
  register_submissions: RegisterSubmission;
  reports: Report;
  announcements: Announcement;
  selection_assessments: SelectionAssessment;
  kegiatan_trainers: KegiatanTrainer;
  kegiatan_days: KegiatanDay;
  interview_scores: InterviewScore;
  letters: Letter;
  budget_items: BudgetItem;
  audit_logs: AuditLog;
  notifications: Notification;
  assessment_tasks: AssessmentTask;
};
