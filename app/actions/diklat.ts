"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getSession, isAdminRole, isStaffRole } from "@/lib/auth";
import { notify } from "@/lib/notifications";

export type ActionState = { ok?: boolean; message?: string } | null;

async function guardStaff() {
  const s = await getSession();
  if (!isStaffRole(s.profile.role)) throw new Error("Tidak berwenang");
  return s;
}

async function guardAdmin() {
  const s = await getSession();
  if (!isAdminRole(s.profile.role)) throw new Error("Tidak berwenang");
  return s;
}

export async function updateRegistrationStatus(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const { supabase, profile } = await guardStaff();
  const id = String(formData.get("id"));
  const status = String(formData.get("status"));

  const { data: reg } = await supabase
    .from("registrations")
    .select("profile_id, full_name, status")
    .eq("id", id)
    .maybeSingle();

  const { error } = await supabase
    .from("registrations")
    .update({
      status: status as never,
      verified_by: profile.id,
      verified_at: new Date().toISOString(),
    })
    .eq("id", id);

  if (error) return { ok: false, message: error.message };

  const STATUS_TEXT: Record<string, string> = {
    submitted: "berhasil dikirim dan menunggu verifikasi",
    verified: "lolos verifikasi administrasi",
    interview: "dijadwalkan sesi wawancara",
    accepted: "DITERIMA sebagai peserta Diklat",
    rejected: "belum dapat diterima pada kegiatan ini",
    waitlist: "masuk daftar tunggu",
  };

  if (reg?.profile_id) {
    await notify(supabase, {
      recipientId: reg.profile_id,
      kind: status === "accepted" ? "success" : status === "rejected" ? "danger" : "info",
      title: status === "accepted" ? "Selamat, Anda diterima!" : "Status pendaftaran diperbarui",
      body: `Pendaftaran ${reg.full_name} ${STATUS_TEXT[status] ?? `diubah menjadi ${status}`}.`,
      href: "/sertifikat-saya",
      entity: "registrations",
      entityId: id,
    });
  }

  await supabase.from("audit_logs").insert({
    actor: profile.id,
    action: "registration.status",
    entity: "registrations",
    entity_id: id,
    detail: { status },
  });

  revalidatePath("/peserta");
  revalidatePath("/kegiatan");
  return { ok: true, message: `Status peserta diubah menjadi ${status}.` };
}

export async function saveSelection(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const { supabase } = await guardStaff();
  const registration_id = String(formData.get("registration_id"));
  const num = (k: string) => {
    const v = formData.get(k);
    return v ? Number(v) : null;
  };

  const { error } = await supabase.from("selection_assessments").upsert(
    {
      registration_id,
      interview_score: num("interview_score"),
      health_status: (formData.get("health_status") as never) || null,
      physical_status: (formData.get("physical_status") as never) || null,
      admin_status: (formData.get("admin_status") as never) || null,
      final_status: (formData.get("final_status") as never) || null,
      interview_notes: (formData.get("interview_notes") as string) || null,
      assessed_at: new Date().toISOString(),
    },
    { onConflict: "registration_id" }
  );

  if (error) return { ok: false, message: error.message };
  revalidatePath("/peserta");
  return { ok: true, message: "Hasil seleksi tersimpan." };
}

export async function saveKap(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const { supabase } = await guardStaff();
  const registration_id = String(formData.get("registration_id"));
  const kegiatan_id = String(formData.get("kegiatan_id"));
  const date = String(formData.get("date"));
  const rows = ["pengetahuan", "sikap", "keterampilan"]
    .map((aspect) => ({ aspect, raw: formData.get(aspect) }))
    .filter((r) => r.raw !== null && r.raw !== "")
    .map((r) => ({
      kegiatan_id,
      registration_id,
      date,
      aspect: r.aspect,
      score: Number(r.raw),
    }));

  if (!rows.length) return { ok: false, message: "Isi minimal satu aspek." };

  const { error } = await supabase
    .from("kap_records")
    .upsert(rows as never, { onConflict: "registration_id,date,aspect" });

  if (error) return { ok: false, message: error.message };
  revalidatePath("/nilai");
  return { ok: true, message: "Nilai KAP tersimpan." };
}

export async function computeScores(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const { supabase } = await guardStaff();
  const kegiatan_id = String(formData.get("kegiatan_id"));

  const { data, error } = await supabase.rpc("compute_final_scores", { p_kegiatan_id: kegiatan_id });
  if (error) return { ok: false, message: error.message };

  revalidatePath("/nilai");
  revalidatePath("/dashboard");
  return { ok: true, message: `Nilai akhir dihitung untuk ${data} peserta.` };
}

export async function setComplianceStatus(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const { supabase, profile } = await guardStaff();
  const kegiatan_id = String(formData.get("kegiatan_id"));
  const checklist_code = String(formData.get("checklist_code"));
  const status = String(formData.get("status")) as "missing" | "uploaded" | "verified" | "rejected";

  const { error } = await supabase.from("compliance_documents").upsert(
    {
      kegiatan_id,
      checklist_code,
      status,
      verified_by: status === "verified" ? profile.id : null,
      verified_at: status === "verified" ? new Date().toISOString() : null,
      uploaded_by: status !== "missing" ? profile.id : null,
      uploaded_at: status !== "missing" ? new Date().toISOString() : null,
    },
    { onConflict: "kegiatan_id,checklist_code" }
  );

  if (error) return { ok: false, message: error.message };

  if (status === "verified") {
    await notify(supabase, {
      roleAudience: "admin",
      kind: "success",
      title: "Dokumen register terverifikasi",
      body: `${checklist_code} sudah diverifikasi oleh ${profile.full_name}.`,
      href: "/dokumen",
      entity: "compliance_documents",
    });
  }

  revalidatePath("/dokumen");
  revalidatePath("/dashboard");
  return { ok: true, message: "Status dokumen diperbarui." };
}

export async function submitRegister(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const { supabase, profile } = await guardStaff();
  const kegiatan_id = String(formData.get("kegiatan_id"));
  const submitted_to = String(formData.get("submitted_to")) as "provinsi" | "pusat";

  const { data: docs } = await supabase
    .from("compliance_documents")
    .select("checklist_code, status")
    .eq("kegiatan_id", kegiatan_id);

  const missing = (docs ?? []).filter((d) => d.status === "missing").length;
  if (missing > 0) {
    return {
      ok: false,
      message: `Masih ada ${missing} dokumen belum diunggah. Lengkapi dulu sebelum mengajukan register.`,
    };
  }

  const { error } = await supabase.from("register_submissions").insert({
    kegiatan_id,
    submission_no: `REG/${new Date().getFullYear()}/${Math.floor(Math.random() * 9000 + 1000)}`,
    submitted_to,
    status: "submitted",
    checklist_snapshot: docs ?? [],
    notes: `Diajukan oleh ${profile.full_name}`,
  });

  if (error) return { ok: false, message: error.message };
  await supabase.from("kegiatan").update({ status: "certifying" }).eq("id", kegiatan_id);

  await notify(supabase, {
    roleAudience: submitted_to === "pusat" ? "pusat" : "provinsi",
    kind: "warning",
    title: "Pengajuan register sertifikat menunggu verifikasi",
    body: `Diajukan oleh ${profile.full_name}. Mohon diperiksa kelengkapan dokumennya.`,
    href: "/verifikasi",
    entity: "register_submissions",
    entityId: kegiatan_id,
  });

  revalidatePath("/sertifikat");
  revalidatePath("/verifikasi");
  return { ok: true, message: "Register berhasil diajukan." };
}

export async function reviewSubmission(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const { supabase, profile } = await guardStaff();
  const id = String(formData.get("id"));
  const status = String(formData.get("status")) as "approved" | "revision" | "rejected";
  const review_notes = String(formData.get("review_notes") ?? "");

  const { error } = await supabase
    .from("register_submissions")
    .update({
      status,
      review_notes,
      reviewed_by: profile.id,
      reviewed_at: new Date().toISOString(),
    })
    .eq("id", id);

  if (error) return { ok: false, message: error.message };

  await notify(supabase, {
    roleAudience: "admin",
    kind: status === "approved" ? "success" : status === "rejected" ? "danger" : "warning",
    title:
      status === "approved"
        ? "Register disetujui verifikator"
        : status === "rejected"
          ? "Register ditolak verifikator"
          : "Register perlu revisi",
    body: review_notes || `Keputusan: ${status}.`,
    href: "/verifikasi",
    entity: "register_submissions",
    entityId: id,
  });

  revalidatePath("/verifikasi");
  return { ok: true, message: "Keputusan verifikasi tersimpan." };
}

export async function issueCertificates(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const { supabase, profile } = await guardAdmin();
  const kegiatan_id = String(formData.get("kegiatan_id"));

  const { data: passed, error } = await supabase
    .from("final_assessments")
    .select("registration_id")
    .eq("kegiatan_id", kegiatan_id)
    .eq("is_passed", true);

  if (error) return { ok: false, message: error.message };

  const year = new Date().getFullYear();
  const rows = (passed ?? []).map((p, i) => ({
    kegiatan_id,
    registration_id: p.registration_id,
    cert_number: `SERT/${year}/${String(i + 1).padStart(3, "0")}/PMI-CLG`,
    issued_date: new Date().toISOString().slice(0, 10),
    signed_by: "Ketua PMI Kota Cilegon",
    status: "issued" as const,
  }));

  if (!rows.length) return { ok: false, message: "Belum ada peserta lulus." };

  const { error: upErr } = await supabase
    .from("certificates")
    .upsert(rows, { onConflict: "registration_id" });

  if (upErr) return { ok: false, message: upErr.message };

  // Notifikasi personal ke setiap peserta yang sertifikatnya terbit.
  const { data: regs } = await supabase
    .from("registrations")
    .select("id, profile_id")
    .in("id", rows.map((r) => r.registration_id));

  const notifRows = (regs ?? [])
    .filter((r) => r.profile_id)
    .map((r) => ({
      recipient_id: r.profile_id,
      kind: "success" as const,
      title: "Sertifikat Diklat Anda telah terbit",
      body: "Buka halaman Sertifikat Saya untuk melihat nomor sertifikat dan PIN verifikasi.",
      href: "/sertifikat-saya",
      entity: "certificates",
    }));

  if (notifRows.length) {
    await supabase.from("notifications").insert(notifRows);
  }

  await supabase.from("kegiatan").update({ status: "completed" }).eq("id", kegiatan_id);
  revalidatePath("/sertifikat");
  revalidatePath("/dashboard");
  return { ok: true, message: `${rows.length} sertifikat diterbitkan oleh ${profile.full_name}.` };
}

export async function createKegiatan(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const { supabase, profile } = await guardAdmin();
  const training_id = String(formData.get("training_id"));
  const name = String(formData.get("name") ?? "").trim();
  if (!name) return { ok: false, message: "Nama kegiatan wajib diisi." };

  const { error } = await supabase.from("kegiatan").insert({
    training_id,
    organization_id: profile.organization_id,
    unit_id: (formData.get("unit_id") as string) || null,
    code: String(formData.get("code") ?? `KEG-${Date.now()}`),
    name,
    batch: (formData.get("batch") as string) || null,
    start_date: (formData.get("start_date") as string) || null,
    end_date: (formData.get("end_date") as string) || null,
    location: (formData.get("location") as string) || null,
    mode: ((formData.get("mode") as string) || "offline") as never,
    status: "registration",
    target_participants: Number(formData.get("target_participants") ?? 30),
    budget: Number(formData.get("budget") ?? 0),
    pic_name: (formData.get("pic_name") as string) || null,
    pic_phone: (formData.get("pic_phone") as string) || null,
    created_by: profile.id,
  });

  if (error) return { ok: false, message: error.message };
  revalidatePath("/kegiatan");
  return { ok: true, message: "Kegiatan baru dibuat." };
}

export async function saveEvaluation(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const { supabase } = await guardStaff();
  const kegiatan_id = String(formData.get("kegiatan_id"));
  const form_type = String(formData.get("form_type")) as never;
  const answers: { code: string; label: string; score: number }[] = [];

  formData.forEach((value, key) => {
    if (key.startsWith("q_")) {
      const score = Number(value);
      if (score > 0) answers.push({ code: key.slice(2), label: key, score });
    }
  });

  if (!answers.length) return { ok: false, message: "Belum ada jawaban yang diisi." };

  const avg = answers.reduce((a, b) => a + b.score, 0) / answers.length;
  const baik = answers.filter((a) => a.score >= 3).length;
  const kurang = answers.filter((a) => a.score <= 1).length;

  const { error } = await supabase.from("evaluations").insert({
    kegiatan_id,
    form_type,
    date: (formData.get("date") as string) || new Date().toISOString().slice(0, 10),
    subject_trainer_id: (formData.get("subject_trainer_id") as string) || null,
    answers: answers as never,
    avg_score: Number(avg.toFixed(2)),
    baik_pct: Number(((baik / answers.length) * 100).toFixed(2)),
    kurang_pct: Number(((kurang / answers.length) * 100).toFixed(2)),
    comment: (formData.get("comment") as string) || null,
  });

  if (error) return { ok: false, message: error.message };
  revalidatePath("/evaluasi");
  return { ok: true, message: `Evaluasi tersimpan (rata-rata ${avg.toFixed(2)} / 4).` };
}

export async function updateProfileRole(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const { supabase } = await guardAdmin();
  const id = String(formData.get("id"));
  const role = String(formData.get("role"));

  const { error } = await supabase.from("profiles").update({ role: role as never }).eq("id", id);
  if (error) return { ok: false, message: error.message };
  revalidatePath("/pengguna");
  return { ok: true, message: "Peran pengguna diperbarui." };
}

export async function saveReport(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const { supabase, profile } = await guardStaff();
  const kegiatan_id = String(formData.get("kegiatan_id"));
  const type = String(formData.get("type")) as never;

  const sections = {
    latar_belakang: formData.get("latar_belakang"),
    dasar_pelaksanaan: formData.get("dasar_pelaksanaan"),
    waktu_tempat: formData.get("waktu_tempat"),
    proses: formData.get("proses"),
    evaluasi: formData.get("evaluasi"),
    perbaikan: formData.get("perbaikan"),
    pengembangan: formData.get("pengembangan"),
    rekomendasi: formData.get("rekomendasi"),
    penutup: formData.get("penutup"),
  };

  const { error } = await supabase.from("reports").insert({
    kegiatan_id,
    type,
    title: (formData.get("title") as string) || "Laporan Diklat",
    sections: sections as never,
    status: "draft",
    prepared_by: profile.id,
  });

  if (error) return { ok: false, message: error.message };
  revalidatePath("/laporan");
  return { ok: true, message: "Draft laporan tersimpan." };
}
