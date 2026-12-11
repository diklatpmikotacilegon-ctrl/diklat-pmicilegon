import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Report } from "@/lib/supabase/types";

/**
 * Pengambilan data laporan untuk satu kegiatan.
 *
 * Semua bahan yang dibutuhkan untuk menyusun laporan resmi dikumpulkan di satu
 * tempat, lalu dipakai bersama oleh perakit Word (dan nanti PDF). Dengan begitu
 * perubahan skema cukup diperbaiki di sini.
 */

export type ReportType = "panitia" | "pelatih" | "notulen";

export const REPORT_TYPE_LABEL: Record<ReportType, string> = {
  panitia: "Laporan Panitia",
  pelatih: "Laporan Pelatih",
  notulen: "Notulensi",
};

export const SECTION_LABEL: Record<string, string> = {
  latar_belakang: "Latar Belakang",
  dasar_pelaksanaan: "Dasar Pelaksanaan",
  waktu_tempat: "Waktu dan Tempat",
  proses: "Proses Pelaksanaan",
  evaluasi: "Evaluasi Pembelajaran",
  perbaikan: "Perbaikan",
  pengembangan: "Pengembangan",
  rekomendasi: "Rekomendasi",
  penutup: "Penutup",
};

export type ParticipantRow = {
  reg_no: string;
  full_name: string;
  origin: string;
  gender: string;
  attended: number;
  permitted: number;
  sick: number;
  absent: number;
  attendance_pct: number | null;
  knowledge_score: number | null;
  attitude_score: number | null;
  skill_score: number | null;
  final_score: number | null;
  grade: string | null;
  is_passed: boolean | null;
  cert_number: string | null;
  pin_number: string | null;
  cert_status:
    "draft" | "registered" | "approved" | "issued" | "revoked" | null;
};

export type SessionRow = {
  day_no: number;
  date: string | null;
  session_no: number;
  start_time: string | null;
  end_time: string | null;
  material_code: string | null;
  material_name: string;
  jpl: number;
  trainer_name: string | null;
  method: string | null;
};

export type TrainerRow = {
  full_name: string;
  role: "utama" | "asisten" | "pendamping";
  organization: string | null;
  expertise: string[] | null;
  certification: string | null;
};

export type ChecklistRow = {
  code: string;
  name: string;
  category: string;
  status: "missing" | "uploaded" | "verified" | "rejected";
};

export type ReportBundle = {
  report: Pick<
    Report,
    | "id"
    | "type"
    | "title"
    | "sections"
    | "status"
    | "created_at"
    | "updated_at"
  > & { prepared_by: string | null; approved_by: string | null };
  kegiatan: {
    id: string;
    code: string;
    name: string;
    batch: string | null;
    start_date: string | null;
    end_date: string | null;
    location: string | null;
    mode: string;
    status: string;
    target_participants: number | null;
    pic_name: string | null;
    pic_phone: string | null;
    training_name: string | null;
    training_jpl: number | null;
    organization_name: string | null;
  };
  sections: Record<string, string>;
  participants: ParticipantRow[];
  sessions: SessionRow[];
  trainers: TrainerRow[];
  checklist: ChecklistRow[];
  summary: {
    registered: number;
    accepted: number;
    passed: number;
    average_final: number | null;
    total_jpl: number;
    session_count: number;
    day_count: number;
    certificates_issued: number;
    attendance_rate: number | null;
  };
  prepared_by: string | null;
  approved_by: string | null;
  generated_at: Date;
};

type DB = SupabaseClient<Database>;

const num = (v: unknown): number | null => {
  if (v === null || v === undefined) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

/** Ambil satu laporan beserta seluruh data pendukung kegiatan. */
export async function loadReportBundle(
  supabase: DB,
  reportId: string,
): Promise<ReportBundle | null> {
  const { data: report } = await supabase
    .from("reports")
    .select(
      "id, kegiatan_id, type, title, sections, status, created_at, updated_at, prepared_by, approved_by",
    )
    .eq("id", reportId)
    .maybeSingle();

  if (!report) return null;

  const kegiatanId = report.kegiatan_id as string;

  const [
    { data: kegiatan },
    { data: regs },
    { data: scores },
    { data: attendance },
    { data: sessions },
    { data: kegiatanTrainers },
    { data: checklistItems },
    { data: compliance },
    { data: certificates },
  ] = await Promise.all([
    supabase
      .from("kegiatan")
      .select(
        "id, code, name, batch, start_date, end_date, location, mode, status, target_participants, pic_name, pic_phone, training(name, duration_jpl), organizations(name)",
      )
      .eq("id", kegiatanId)
      .maybeSingle(),
    supabase
      .from("registrations")
      .select("id, reg_no, full_name, origin, gender, status")
      .eq("kegiatan_id", kegiatanId)
      .order("full_name"),
    supabase
      .from("v_final_scores")
      .select(
        "registration_id, knowledge_score, attitude_score, skill_score, final_score, grade, is_passed",
      )
      .eq("kegiatan_id", kegiatanId),
    supabase
      .from("attendance")
      .select("registration_id, status")
      .eq("kegiatan_id", kegiatanId),
    supabase
      .from("sessions")
      .select(
        "day_no, session_no, date, start_time, end_time, material_code, material_name, jpl, trainer_id, method",
      )
      .eq("kegiatan_id", kegiatanId)
      .order("day_no")
      .order("session_no"),
    supabase
      .from("kegiatan_trainers")
      .select("trainer_id, role")
      .eq("kegiatan_id", kegiatanId),
    supabase
      .from("checklist_items")
      .select("code, name, category, sort_order")
      .order("sort_order"),
    supabase
      .from("compliance_documents")
      .select("checklist_code, status")
      .eq("kegiatan_id", kegiatanId),
    supabase
      .from("certificates")
      .select("registration_id, cert_number, pin_number, status")
      .eq("kegiatan_id", kegiatanId),
  ]);

  if (!kegiatan) return null;

  // Nama pelatih diambil terpisah agar bisa dipetakan ke sesi.
  const trainerIds = Array.from(
    new Set([
      ...(kegiatanTrainers ?? []).map((t) => t.trainer_id as string),
      ...((sessions ?? [])
        .map((s) => s.trainer_id as string | null)
        .filter(Boolean) as string[]),
    ]),
  );

  const { data: trainerRows } = trainerIds.length
    ? await supabase
        .from("trainers")
        .select("id, full_name, organization, expertise, certification")
        .in("id", trainerIds)
    : { data: [] as never[] };

  const trainerById = new Map(
    (trainerRows ?? []).map((t) => [t.id as string, t]),
  );

  // ---------- rakit baris peserta ----------
  const scoreByReg = new Map(
    (scores ?? []).map((s) => [s.registration_id as string, s]),
  );
  const certByReg = new Map(
    (certificates ?? []).map((c) => [c.registration_id as string, c]),
  );

  const attMap = new Map<
    string,
    { hadir: number; izin: number; sakit: number; alpa: number }
  >();
  for (const a of attendance ?? []) {
    const key = a.registration_id as string;
    const cur = attMap.get(key) ?? { hadir: 0, izin: 0, sakit: 0, alpa: 0 };
    if (a.status === "hadir") cur.hadir += 1;
    else if (a.status === "izin") cur.izin += 1;
    else if (a.status === "sakit") cur.sakit += 1;
    else if (a.status === "alpa") cur.alpa += 1;
    attMap.set(key, cur);
  }

  const participants: ParticipantRow[] = (regs ?? []).map((r) => {
    const s = scoreByReg.get(r.id as string);
    const c = certByReg.get(r.id as string);
    const a = attMap.get(r.id as string);
    const totalDays = a ? a.hadir + a.izin + a.sakit + a.alpa : 0;
    return {
      reg_no: (r.reg_no as string) ?? "—",
      full_name: r.full_name as string,
      origin: (r.origin as string) ?? "—",
      gender: (r.gender as string) ?? "—",
      attended: a?.hadir ?? 0,
      permitted: a?.izin ?? 0,
      sick: a?.sakit ?? 0,
      absent: a?.alpa ?? 0,
      attendance_pct: totalDays
        ? Math.round(((a?.hadir ?? 0) / totalDays) * 100)
        : null,
      knowledge_score: num(s?.knowledge_score),
      attitude_score: num(s?.attitude_score),
      skill_score: num(s?.skill_score),
      final_score: num(s?.final_score),
      grade: (s?.grade as string) ?? null,
      is_passed: (s?.is_passed as boolean) ?? null,
      cert_number: (c?.cert_number as string) ?? null,
      pin_number: (c?.pin_number as string) ?? null,
      cert_status: (c?.status as ParticipantRow["cert_status"]) ?? null,
    };
  });

  const sessionRows: SessionRow[] = (sessions ?? []).map((s) => ({
    day_no: s.day_no as number,
    date: (s.date as string) ?? null,
    session_no: s.session_no as number,
    start_time: (s.start_time as string) ?? null,
    end_time: (s.end_time as string) ?? null,
    material_code: (s.material_code as string) ?? null,
    material_name: s.material_name as string,
    jpl: s.jpl as number,
    trainer_name: s.trainer_id
      ? ((trainerById.get(s.trainer_id as string)?.full_name as string) ?? null)
      : null,
    method: (s.method as string) ?? null,
  }));

  const trainerList: TrainerRow[] = (kegiatanTrainers ?? []).map((t) => {
    const tr = trainerById.get(t.trainer_id as string);
    return {
      full_name: (tr?.full_name as string) ?? "—",
      role: t.role as TrainerRow["role"],
      organization: (tr?.organization as string) ?? null,
      expertise: (tr?.expertise as string[] | null) ?? null,
      certification: (tr?.certification as string) ?? null,
    };
  });

  const complianceByCode = new Map(
    (compliance ?? []).map((c) => [c.checklist_code as string, c.status]),
  );
  const checklist: ChecklistRow[] = (checklistItems ?? []).map((c) => ({
    code: c.code as string,
    name: c.name as string,
    category: c.category as string,
    status:
      (complianceByCode.get(c.code as string) as ChecklistRow["status"]) ??
      "missing",
  }));

  // ---------- ringkasan ----------
  const accepted = (regs ?? []).filter((r) => r.status === "accepted").length;
  const scored = participants.filter((p) => p.final_score !== null);
  const passed = participants.filter((p) => p.is_passed === true).length;
  const averageFinal = scored.length
    ? Math.round(
        (scored.reduce((a, p) => a + (p.final_score ?? 0), 0) / scored.length) *
          100,
      ) / 100
    : null;
  const totalJpl = sessionRows.reduce((a, s) => a + (s.jpl ?? 0), 0);
  const dayCount = new Set(sessionRows.map((s) => s.day_no)).size;
  const attRows = participants.filter((p) => p.attendance_pct !== null);
  const attendanceRate = attRows.length
    ? Math.round(
        attRows.reduce((a, p) => a + (p.attendance_pct ?? 0), 0) /
          attRows.length,
      )
    : null;

  const rawSections = (report.sections ?? {}) as Record<string, unknown>;
  const sections: Record<string, string> = {};
  for (const [k, v] of Object.entries(rawSections)) {
    if (typeof v === "string" && v.trim()) sections[k] = v.trim();
  }
  // Urutkan sesuai kerangka baku, bukan urutan objek JSON.
  const orderedSections: Record<string, string> = {};
  for (const key of Object.keys(SECTION_LABEL)) {
    if (sections[key]) orderedSections[key] = sections[key];
  }
  for (const [k, v] of Object.entries(sections)) {
    if (!(k in orderedSections)) orderedSections[k] = v;
  }

  // Nama penyusun & pengesah (opsional, dipakai di halaman judul dan tanda tangan)
  const peopleIds = [report.prepared_by, report.approved_by].filter(
    Boolean,
  ) as string[];
  const { data: people } = peopleIds.length
    ? await supabase
        .from("profiles")
        .select("id, full_name")
        .in("id", peopleIds)
    : { data: [] as { id: string; full_name: string }[] };
  const nameById = new Map(
    (people ?? []).map((x) => [x.id as string, x.full_name as string]),
  );
  const preparedName = report.prepared_by
    ? (nameById.get(report.prepared_by as string) ?? null)
    : null;
  const approvedName = report.approved_by
    ? (nameById.get(report.approved_by as string) ?? null)
    : null;

  const kegiatanRow = kegiatan as unknown as {
    id: string;
    code: string;
    name: string;
    batch: string | null;
    start_date: string | null;
    end_date: string | null;
    location: string | null;
    mode: string;
    status: string;
    target_participants: number | null;
    pic_name: string | null;
    pic_phone: string | null;
    training: { name: string; duration_jpl: number } | null;
    organizations: { name: string } | null;
  };

  return {
    report: {
      id: report.id as string,
      type: report.type as ReportType,
      title: (report.title as string) ?? null,
      sections: report.sections,
      status: report.status as Report["status"],
      created_at: report.created_at as string,
      updated_at: report.updated_at as string,
      prepared_by: preparedName,
      approved_by: approvedName,
    },
    kegiatan: {
      id: kegiatanRow.id,
      code: kegiatanRow.code,
      name: kegiatanRow.name,
      batch: kegiatanRow.batch,
      start_date: kegiatanRow.start_date,
      end_date: kegiatanRow.end_date,
      location: kegiatanRow.location,
      mode: kegiatanRow.mode,
      status: kegiatanRow.status,
      target_participants: kegiatanRow.target_participants,
      pic_name: kegiatanRow.pic_name,
      pic_phone: kegiatanRow.pic_phone,
      training_name: kegiatanRow.training?.name ?? null,
      training_jpl: kegiatanRow.training?.duration_jpl ?? null,
      organization_name: kegiatanRow.organizations?.name ?? null,
    },
    sections: orderedSections,
    participants,
    sessions: sessionRows,
    trainers: trainerList,
    checklist,
    summary: {
      registered: (regs ?? []).length,
      accepted,
      passed,
      average_final: averageFinal,
      total_jpl: totalJpl,
      session_count: sessionRows.length,
      day_count: dayCount,
      certificates_issued: (certificates ?? []).filter(
        (c) => c.status === "issued",
      ).length,
      attendance_rate: attendanceRate,
    },
    prepared_by: preparedName,
    approved_by: approvedName,
    generated_at: new Date(),
  };
}
