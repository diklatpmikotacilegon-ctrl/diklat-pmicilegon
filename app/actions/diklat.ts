"use server";

import { revalidatePath } from "next/cache";
import { siapkanFolderDrive } from "@/lib/drive/siapkan";
import { cerminkanNilai, cerminkanPeserta } from "@/lib/drive/cermin";
import { getSession, isAdminRole, isStaffRole, isVerifierRole } from "@/lib/auth";
import { notify } from "@/lib/notifications";
import type { RegistrationStatus } from "@/lib/supabase/types";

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

async function guardVerifier() {
  const s = await getSession();
  if (!isVerifierRole(s.profile.role)) throw new Error("Tidak berwenang");
  return s;
}

// Bertipe RegistrationStatus agar tidak mungkin lagi memuat status yang
// tidak dikenal basis data (dulu ada key `interview` yang tak pernah valid).
const STATUS_TEXT: Record<RegistrationStatus, string> = {
  draft: "masih berupa draft",
  submitted: "berhasil dikirim dan menunggu verifikasi",
  verified: "lolos verifikasi administrasi",
  waitlist: "masuk daftar tunggu",
  accepted: "DITERIMA sebagai peserta Diklat",
  rejected: "belum dapat diterima pada kegiatan ini",
  cancelled: "dibatalkan",
};

export async function updateRegistrationStatus(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const { supabase, profile } = await guardStaff();
  const id = String(formData.get("id"));
  const rawStatus = String(formData.get("status"));

  // Tolak status di luar daftar sebelum menyentuh basis data agar pesan
  // kesalahannya jelas, bukan pesan check constraint PostgreSQL.
  if (!(rawStatus in STATUS_TEXT)) {
    return { ok: false, message: "Status pendaftaran tidak dikenal." };
  }
  const status = rawStatus as RegistrationStatus;

  const { data: reg } = await supabase
    .from("registrations")
    .select("profile_id, full_name, status, kegiatan_id")
    .eq("id", id)
    .maybeSingle();

  if (!reg) return { ok: false, message: "Pendaftar tidak ditemukan." };

  const { error } = await supabase
    .from("registrations")
    .update({
      status: status as never,
      verified_by: profile.id,
      verified_at: new Date().toISOString(),
    })
    .eq("id", id);

  if (error) return { ok: false, message: error.message };

  if (reg.profile_id) {
    await notify(supabase, {
      recipientId: reg.profile_id,
      kind: status === "accepted" ? "success" : status === "rejected" ? "danger" : "info",
      title: status === "accepted" ? "Selamat, Anda diterima!" : "Status pendaftaran diperbarui",
      body: `Pendaftaran ${reg.full_name} ${STATUS_TEXT[status]}.`,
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

  // Perubahan status langsung terlihat oleh panitia yang membuka Drive.
  await cerminkanPeserta(supabase, reg.kegiatan_id).catch(() => null);

  revalidatePath("/peserta");
  revalidatePath("/kegiatan");
  return { ok: true, message: `Status peserta diubah menjadi ${status}.` };
}

const SELECTION_ENUMS = {
  health_status: ["sehat", "catatan", "tidak_layak"],
  physical_status: ["lulus", "tidak_lulus"],
  admin_status: ["lengkap", "kurang"],
  final_status: ["lulus", "cadangan", "tidak_lulus"],
} as const;

export async function saveSelection(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const { supabase, profile } = await guardStaff();
  const registration_id = String(formData.get("registration_id") ?? "");
  if (!registration_id) return { ok: false, message: "Peserta tidak dipilih." };

  const rawScore = formData.get("interview_score");
  const interviewScore =
    rawScore === null || String(rawScore).trim() === "" ? null : Number(rawScore);

  if (interviewScore !== null && (Number.isNaN(interviewScore) || interviewScore < 0 || interviewScore > 5)) {
    return { ok: false, message: "Nilai wawancara harus berada di antara 0 dan 5." };
  }

  // Kolom bertipe enum: kosongkan bila tidak dipilih, dan tolak nilai asing
  // sebelum PostgreSQL menolaknya dengan pesan check constraint.
  const pick = (key: keyof typeof SELECTION_ENUMS) => {
    const v = String(formData.get(key) ?? "");
    if (!v) return null;
    if (!SELECTION_ENUMS[key].includes(v as never)) {
      return undefined;
    }
    return v;
  };

  const health = pick("health_status");
  const physical = pick("physical_status");
  const admin = pick("admin_status");
  const final = pick("final_status");

  if ([health, physical, admin, final].includes(undefined)) {
    return { ok: false, message: "Pilihan seleksi tidak dikenal." };
  }

  const { error } = await supabase.from("selection_assessments").upsert(
    {
      registration_id,
      interview_score: interviewScore,
      health_status: health as never,
      physical_status: physical as never,
      admin_status: admin as never,
      final_status: final as never,
      interview_notes: (String(formData.get("interview_notes") ?? "").trim() || null) as never,
      assessed_by: profile.id,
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
  const registration_id = String(formData.get("registration_id") ?? "").trim();
  const kegiatan_id = String(formData.get("kegiatan_id") ?? "").trim();
  const date = String(formData.get("date") ?? "").trim();

  if (!registration_id || !kegiatan_id) {
    return { ok: false, message: "Peserta dan kegiatan wajib dipilih." };
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return { ok: false, message: "Tanggal penilaian belum dipilih." };
  }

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
  const kegiatan_id = String(formData.get("kegiatan_id") ?? "").trim();
  if (!kegiatan_id) return { ok: false, message: "Pilih kegiatan terlebih dahulu." };

  const { data, error } = await supabase.rpc("compute_final_scores", { p_kegiatan_id: kegiatan_id });
  if (error) return { ok: false, message: error.message };

  // Cermin ke Drive agar berkas di folder kegiatan ikut mutakhir. Kegagalan
  // Drive tidak menggagalkan perhitungan nilai yang sudah tersimpan.
  let catatan = "";
  try {
    const ok = await cerminkanNilai(supabase, kegiatan_id);
    if (ok) catatan = " Nilai juga dicermin ke Drive.";
  } catch {
    catatan = " (Cermin Drive gagal — nilai tetap tersimpan di sistem.)";
  }

  revalidatePath("/nilai");
  revalidatePath("/dashboard");
  return { ok: true, message: `Nilai akhir dihitung untuk ${data} peserta.${catatan}` };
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
  // Pengajuan register ke provinsi/pusat adalah kewenangan administrator
  // markas, bukan pelatih maupun verifikator.
  const { supabase, profile } = await guardAdmin();
  const kegiatan_id = String(formData.get("kegiatan_id"));
  const submitted_to = String(formData.get("submitted_to"));

  if (!kegiatan_id) return { ok: false, message: "Pilih kegiatan terlebih dahulu." };
  if (submitted_to !== "provinsi" && submitted_to !== "pusat") {
    return { ok: false, message: "Tujuan pengajuan tidak dikenal." };
  }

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

const REVIEW_STATUS = ["approved", "revision", "rejected"] as const;

export async function reviewSubmission(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  // Hanya verifikator (kota/provinsi/pusat) yang boleh memutuskan register.
  const { supabase, profile } = await guardVerifier();
  const id = String(formData.get("id"));
  const rawStatus = String(formData.get("status"));
  const review_notes = String(formData.get("review_notes") ?? "");

  if (!REVIEW_STATUS.includes(rawStatus as (typeof REVIEW_STATUS)[number])) {
    return { ok: false, message: "Keputusan verifikasi tidak dikenal." };
  }
  const status = rawStatus as (typeof REVIEW_STATUS)[number];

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

  if (!kegiatan_id) return { ok: false, message: "Pilih kegiatan terlebih dahulu." };

  let list = passed ?? [];
  if (!list.length) {
    // Kegiatan contoh memakai `final_assessments` yang dihitung RPC, tetapi
    // data hasil impor bisa hanya ada di view v_final_scores. Pakai view
    // sebagai cadangan agar tombol terbit tidak "kosong" tanpa penjelasan.
    const { data: viewRows } = await supabase
      .from("v_final_scores")
      .select("registration_id")
      .eq("kegiatan_id", kegiatan_id)
      .eq("is_passed", true);
    list = viewRows ?? [];
  }

  if (!list.length) {
    return {
      ok: false,
      message: "Belum ada peserta lulus. Hitung nilai akhir terlebih dahulu di menu Rekap KAP.",
    };
  }

  const year = new Date().getFullYear();

  // Nomor sertifikat harus unik lintas kegiatan. Dulu nomor dimulai ulang dari
  // 001 pada setiap klik, sehingga peserta dari kegiatan berbeda bisa memegang
  // nomor yang sama. Ambil nomor terakhir yang sudah terpakai, lalu lanjutkan.
  const { data: existing } = await supabase.from("certificates").select("cert_number");
  const lastSeq = (existing ?? []).reduce((max, row) => {
    const match = /^SERT\/\d{4}\/(\d+)\//.exec(row.cert_number ?? "");
    return match ? Math.max(max, Number(match[1])) : max;
  }, 0);
  const nomorUrut = new Map<string, string>();
  list.forEach((row, i) => {
    nomorUrut.set(
      row.registration_id,
      `SERT/${year}/${String(lastSeq + i + 1).padStart(3, "0")}/PMI-CLG`
    );
  });

  // Sertifikat yang sudah issued dengan nomor sah tidak boleh ditimpa nomornya
  // saat tombol ditekan ulang.
  const { data: current } = await supabase
    .from("certificates")
    .select("registration_id, cert_number, status")
    .eq("kegiatan_id", kegiatan_id);
  const bisaDitimpa = new Set(
    (current ?? [])
      .filter((c) => !c.cert_number || !["issued", "approved", "registered"].includes(c.status ?? ""))
      .map((c) => c.registration_id)
  );

  const rows = list
    .filter((row) => !current?.some((c) => c.registration_id === row.registration_id) || bisaDitimpa.has(row.registration_id))
    .map((row) => ({
      kegiatan_id,
      registration_id: row.registration_id,
      cert_number: nomorUrut.get(row.registration_id),
      issued_date: new Date().toISOString().slice(0, 10),
      signed_by: "Ketua PMI Kota Cilegon",
      status: "issued" as const,
    }));

  if (!rows.length) {
    return { ok: false, message: "Seluruh peserta lulus sudah memiliki nomor sertifikat." };
  }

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

  // Kegiatan baru dianggap selesai bila semua peserta lulus sudah bersertifikat.
  const { count: lulusCount } = await supabase
    .from("v_final_scores")
    .select("registration_id", { count: "exact", head: true })
    .eq("kegiatan_id", kegiatan_id)
    .eq("is_passed", true);
  const { count: bersertifikat } = await supabase
    .from("certificates")
    .select("id", { count: "exact", head: true })
    .eq("kegiatan_id", kegiatan_id)
    .eq("status", "issued");

  if (lulusCount && bersertifikat && bersertifikat >= lulusCount) {
    await supabase.from("kegiatan").update({ status: "completed" }).eq("id", kegiatan_id);
  }

  revalidatePath("/sertifikat");
  revalidatePath("/dashboard");
  revalidatePath("/kegiatan");
  return { ok: true, message: `${rows.length} sertifikat diterbitkan oleh ${profile.full_name}.` };
}

export async function createKegiatan(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const { supabase, profile } = await guardAdmin();
  const training_id = String(formData.get("training_id") ?? "").trim();
  const name = String(formData.get("name") ?? "").trim();
  const text = (key: string) => String(formData.get(key) ?? "").trim() || null;

  if (!name) return { ok: false, message: "Nama kegiatan wajib diisi." };
  if (!training_id) return { ok: false, message: "Jenis Diklat wajib dipilih." };

  const startDate = text("start_date");
  const endDate = text("end_date");
  if (startDate && endDate && endDate < startDate) {
    return { ok: false, message: "Tanggal selesai tidak boleh sebelum tanggal mulai." };
  }

  const mode = text("mode") ?? "offline";
  if (!["offline", "online", "hybrid"].includes(mode)) {
    return { ok: false, message: "Metode pelaksanaan tidak dikenal." };
  }

  // `??` tidak menangkap string kosong, sehingga kode kegiatan bisa tersimpan
  // sebagai "" dan kegiatan berikutnya gagal karena batasan unik. Pakai
  // trim() lalu bangun fallback dari tanggal agar mudah dibaca.
  const code =
    text("code") ??
    `KEG-${new Date().getFullYear()}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;

  const target = Number(formData.get("target_participants") ?? 30);

  const { data: baru, error } = await supabase.from("kegiatan").insert({
    training_id,
    organization_id: profile.organization_id,
    unit_id: text("unit_id"),
    code,
    name,
    batch: text("batch"),
    start_date: startDate,
    end_date: endDate,
    location: text("location"),
    mode: mode as never,
    status: "registration",
    target_participants: Number.isFinite(target) && target >= 0 ? Math.trunc(target) : 30,
    pic_name: text("pic_name"),
    pic_phone: text("pic_phone"),
    created_by: profile.id,
  });

  if (error) {
    if (error.code === "23505") {
      return { ok: false, message: "Kode kegiatan sudah dipakai. Gunakan kode lain." };
    }
    return { ok: false, message: error.message };
  }
  // Siapkan folder Drive kegiatan SEKARANG, bukan menunggu diklik.
  //
  // Kegagalan Drive tidak boleh membatalkan pembuatan kegiatan: kegiatan
  // sudah sah tersimpan, dan panitia selalu bisa membuat folder dari halaman
  // detail. Karena itu kegagalan hanya dilaporkan sebagai catatan tambahan.
  let catatan = "";
  const idBaru = (baru as unknown as { id?: string } | null)?.id;
  if (idBaru) {
    try {
      const hasil = await siapkanFolderDrive(idBaru, supabase);
      if (hasil.ok) catatan = " Folder Drive beserta 19 dokumen baku sudah dibuat.";
      else if (!hasil.diam) catatan = ` Folder Drive belum dibuat: ${hasil.pesan}`;
    } catch (e) {
      catatan = ` Folder Drive belum dibuat: ${e instanceof Error ? e.message : "galat tak dikenal"}`;
    }
  }

  revalidatePath("/kegiatan");
  return { ok: true, message: `Kegiatan baru dibuat.${catatan}` };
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
  const { supabase, profile } = await guardAdmin();
  const id = String(formData.get("id"));
  const role = String(formData.get("role"));
  const unitId = String(formData.get("unit_id") ?? "").trim();

  const VALID_ROLES = [
    "super_admin",
    "admin",
    "provinsi",
    "pusat",
    "pelatih",
    "operator",
    "peserta",
  ];
  if (!VALID_ROLES.includes(role)) {
    return { ok: false, message: "Peran tidak dikenal." };
  }

  // Jangan sampai admin menurunkan perannya sendiri lalu terkunci di luar.
  if (id === profile.id && role !== "admin" && role !== "super_admin") {
    const { count } = await supabase
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .in("role", ["super_admin", "admin"]);
    if ((count ?? 0) <= 1) {
      return {
        ok: false,
        message: "Anda satu-satunya administrator. Angkat administrator lain sebelum mengubah peran sendiri.",
      };
    }
  }

  // Operator tanpa unit tidak bisa mengelola apa pun; tolak lebih awal dengan
  // pesan yang bisa ditindaklanjuti alih-alih membiarkan akun "setengah jadi".
  const patch: Record<string, unknown> = { role };
  if (role === "operator") {
    const { data: lama } = await supabase
      .from("profiles")
      .select("unit_id")
      .eq("id", id)
      .maybeSingle();
    const unit = unitId || lama?.unit_id;
    if (!unit) {
      return {
        ok: false,
        message: "Pilih unit penyelenggara saat mengubah peran menjadi Operator Unit.",
      };
    }
    const { data: unitRow } = await supabase
      .from("units")
      .select("organization_id")
      .eq("id", unit)
      .maybeSingle();
    patch.unit_id = unit;
    patch.organization_id = unitRow?.organization_id ?? null;
  } else if (unitId) {
    patch.unit_id = unitId;
  }

  const { error } = await supabase.from("profiles").update(patch as never).eq("id", id);
  if (error) return { ok: false, message: error.message };

  await supabase.from("audit_logs").insert({
    actor: profile.id,
    action: "profile.role",
    entity: "profiles",
    entity_id: id,
    detail: { role, unit_id: patch.unit_id ?? null },
  } as never);

  revalidatePath("/pengguna");
  return { ok: true, message: "Peran pengguna diperbarui." };
}

const REPORT_TYPES = ["panitia", "pelatih", "notulen"] as const;
export const REPORT_SECTION_KEYS = [
  "latar_belakang",
  "dasar_pelaksanaan",
  "waktu_tempat",
  "proses",
  "evaluasi",
  "perbaikan",
  "pengembangan",
  "rekomendasi",
  "penutup",
] as const;

function readReportSections(formData: FormData) {
  const sections: Record<string, string | null> = {};
  for (const key of REPORT_SECTION_KEYS) {
    const raw = formData.get(key);
    const value = typeof raw === "string" ? raw.trim() : "";
    sections[key] = value || null;
  }
  return sections;
}

/**
 * Simpan laporan: membuat draft baru bila `id` kosong, atau memperbarui draft
 * yang sudah ada. Laporan yang sudah diajukan/disahkan tidak boleh ditimpa
 * agar jejak persetujuan tetap sah.
 */
export async function saveReport(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const { supabase, profile } = await guardStaff();
  const id = String(formData.get("id") ?? "");
  const kegiatan_id = String(formData.get("kegiatan_id") ?? "");
  const type = String(formData.get("type") ?? "");

  if (!kegiatan_id) return { ok: false, message: "Pilih kegiatan terlebih dahulu." };
  if (!REPORT_TYPES.includes(type as (typeof REPORT_TYPES)[number])) {
    return { ok: false, message: "Jenis laporan tidak dikenal." };
  }

  const payload = {
    kegiatan_id,
    type: type as "panitia" | "pelatih" | "notulen",
    title: (String(formData.get("title") ?? "").trim() || "Laporan Diklat").slice(0, 180),
    sections: readReportSections(formData) as never,
  };

  if (id) {
    const { data: existing } = await supabase
      .from("reports")
      .select("id, status")
      .eq("id", id)
      .maybeSingle();

    if (!existing) return { ok: false, message: "Laporan tidak ditemukan." };
    if (existing.status !== "draft") {
      return {
        ok: false,
        message: "Laporan yang sudah diajukan atau disahkan tidak dapat diubah.",
      };
    }

    const { error } = await supabase.from("reports").update(payload).eq("id", id);
    if (error) return { ok: false, message: error.message };

    await supabase.from("audit_logs").insert({
      actor: profile.id,
      action: "report.update",
      entity: "reports",
      entity_id: id,
      detail: { type },
    });

    revalidatePath("/laporan");
    return { ok: true, message: "Draft laporan diperbarui." };
  }

  const { error } = await supabase.from("reports").insert({
    ...payload,
    status: "draft",
    prepared_by: profile.id,
  });

  if (error) return { ok: false, message: error.message };
  revalidatePath("/laporan");
  return { ok: true, message: "Draft laporan tersimpan." };
}

/** Ajukan draft laporan untuk disahkan pimpinan. */
export async function submitReport(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const { supabase, profile } = await guardStaff();
  const id = String(formData.get("id") ?? "");
  if (!id) return { ok: false, message: "Laporan tidak ditemukan." };

  const { data: report } = await supabase
    .from("reports")
    .select("id, status, title")
    .eq("id", id)
    .maybeSingle();

  if (!report) return { ok: false, message: "Laporan tidak ditemukan." };
  if (report.status !== "draft") {
    return { ok: false, message: "Hanya draft yang dapat diajukan." };
  }

  const { error } = await supabase
    .from("reports")
    .update({ status: "submitted" })
    .eq("id", id)
    .eq("status", "draft");

  if (error) return { ok: false, message: error.message };

  await supabase.from("audit_logs").insert({
    actor: profile.id,
    action: "report.submit",
    entity: "reports",
    entity_id: id,
    detail: { title: report.title },
  });

  await notify(supabase, {
    roleAudience: "admin",
    kind: "info",
    title: "Laporan menunggu pengesahan",
    body: `${profile.full_name} mengajukan "${report.title ?? "Laporan Diklat"}" untuk disahkan.`,
    href: "/laporan",
    entity: "reports",
    entityId: id,
  });

  revalidatePath("/laporan");
  return { ok: true, message: "Laporan diajukan untuk disahkan." };
}

/** Sahkan laporan yang sudah diajukan; hanya admin yang berwenang. */
export async function approveReport(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const { supabase, profile } = await guardAdmin();
  const id = String(formData.get("id") ?? "");
  if (!id) return { ok: false, message: "Laporan tidak ditemukan." };

  const { data: report } = await supabase
    .from("reports")
    .select("id, status, title, prepared_by")
    .eq("id", id)
    .maybeSingle();

  if (!report) return { ok: false, message: "Laporan tidak ditemukan." };
  if (report.status !== "submitted") {
    return { ok: false, message: "Hanya laporan yang sudah diajukan dapat disahkan." };
  }

  const { error } = await supabase
    .from("reports")
    .update({
      status: "approved",
      approved_by: profile.id,
    })
    .eq("id", id)
    .eq("status", "submitted");

  if (error) return { ok: false, message: error.message };

  await supabase.from("audit_logs").insert({
    actor: profile.id,
    action: "report.approve",
    entity: "reports",
    entity_id: id,
    detail: { title: report.title },
  });

  if (report.prepared_by) {
    await notify(supabase, {
      recipientId: report.prepared_by,
      kind: "success",
      title: "Laporan disahkan",
      body: `"${report.title ?? "Laporan Diklat"}" telah disahkan oleh ${profile.full_name}.`,
      href: "/laporan",
      entity: "reports",
      entityId: id,
    });
  }

  revalidatePath("/laporan");
  return { ok: true, message: "Laporan disahkan dan siap diunduh sebagai Word." };
}

/** Hapus laporan; hanya draft yang boleh dihapus. */
export async function deleteReport(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const { supabase, profile } = await guardStaff();
  const id = String(formData.get("id") ?? "");
  if (!id) return { ok: false, message: "Laporan tidak ditemukan." };

  const { data: report } = await supabase
    .from("reports")
    .select("id, status, title")
    .eq("id", id)
    .maybeSingle();

  if (!report) return { ok: false, message: "Laporan tidak ditemukan." };
  if (report.status !== "draft") {
    return {
      ok: false,
      message: "Hanya draft yang dapat dihapus. Laporan yang sudah diajukan tetap diarsipkan.",
    };
  }

  const { error } = await supabase.from("reports").delete().eq("id", id);
  if (error) return { ok: false, message: error.message };

  await supabase.from("audit_logs").insert({
    actor: profile.id,
    action: "report.delete",
    entity: "reports",
    entity_id: id,
    detail: { title: report.title },
  });

  revalidatePath("/laporan");
  return { ok: true, message: "Draft laporan dihapus." };
}
