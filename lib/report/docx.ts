import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  Header,
  HeadingLevel,
  PageBreak,
  PageNumber,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TableOfContents,
  TextRun,
  WidthType,
  type FileChild,
  type ITableCellOptions,
} from "docx";
import { formatDate } from "@/lib/utils";
import {
  REPORT_TYPE_LABEL,
  SECTION_LABEL,
  type ChecklistRow,
  type ParticipantRow,
  type ReportBundle,
} from "./data";

/* ------------------------------------------------------------------ */
/*  Gaya dasar laporan resmi PMI                                       */
/* ------------------------------------------------------------------ */

const FONT = "Times New Roman";
const BODY_SIZE = 24; // setengah poin → 12pt
const SMALL_SIZE = 18; // 9pt
const TABLE_SIZE = 20; // 10pt

const STATUS_SERTIFIKAT: Record<string, string> = {
  draft: "Draf",
  registered: "Terdaftar",
  approved: "Disahkan",
  issued: "Terbit",
  revoked: "Dicabut",
};

const HARI = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];

const n = (v: number | null | undefined, digits = 2) =>
  v === null || v === undefined || Number.isNaN(v)
    ? "—"
    : new Intl.NumberFormat("id-ID", {
        minimumFractionDigits: digits,
        maximumFractionDigits: digits,
      }).format(v);

/** "Sabtu, 11 Desember 2026" */
function tanggalPanjang(date?: string | null) {
  if (!date) return "—";
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return "—";
  return `${HARI[d.getDay()]}, ${formatDate(date)}`;
}

/** Data batch bisa sudah mengandung kata "Angkatan". */
function labelBatch(batch?: string | null) {
  if (!batch) return "";
  return /^angkatan\b/i.test(batch.trim())
    ? batch.trim()
    : `Angkatan ${batch.trim()}`;
}

/** Rentang tanggal kegiatan, mis. "8 – 12 Desember 2026" */
function rentangTanggal(start?: string | null, end?: string | null) {
  if (!start && !end) return "—";
  if (!start) return formatDate(end);
  if (!end) return formatDate(start);
  const a = new Date(start);
  const b = new Date(end);
  if (a.getMonth() === b.getMonth() && a.getFullYear() === b.getFullYear()) {
    return `${a.getDate()} – ${formatDate(end)}`;
  }
  return `${formatDate(start)} – ${formatDate(end)}`;
}

/* ------------------------------------------------------------------ */
/*  Pembuat blok                                                        */
/* ------------------------------------------------------------------ */

function p(
  text: string,
  opts: {
    bold?: boolean;
    size?: number;
    align?: (typeof AlignmentType)[keyof typeof AlignmentType];
    before?: number;
    after?: number;
    indent?: boolean;
    italic?: boolean;
    keepNext?: boolean;
  } = {},
) {
  return new Paragraph({
    alignment: opts.align ?? AlignmentType.JUSTIFIED,
    spacing: {
      before: opts.before ?? 0,
      after: opts.after ?? 120,
      line: 360, // spasi 1,5
    },
    indent: opts.indent ? { firstLine: 720 } : undefined,
    keepNext: opts.keepNext,
    children: [
      new TextRun({
        text,
        bold: opts.bold,
        italics: opts.italic,
        size: opts.size ?? BODY_SIZE,
        font: FONT,
      }),
    ],
  });
}

function h1(text: string) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_1,
    pageBreakBefore: true,
    alignment: AlignmentType.CENTER,
    spacing: { before: 0, after: 240, line: 360 },
    children: [new TextRun({ text, bold: true, size: 28, font: FONT })],
  });
}

/** Sub-judul di dalam bab, mis. "A. Latar Belakang" */
function h2(section: string, text: string) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_2,
    spacing: { before: 240, after: 120, line: 360 },
    keepNext: true,
    children: [new TextRun({ text, bold: true, size: BODY_SIZE, font: FONT })],
  });
}

function cell(
  text: string,
  opts: {
    bold?: boolean;
    align?: (typeof AlignmentType)[keyof typeof AlignmentType];
    width?: number;
  } = {},
): TableCell {
  const options: ITableCellOptions = {
    children: [
      new Paragraph({
        alignment: opts.align ?? AlignmentType.LEFT,
        spacing: { before: 20, after: 20, line: 240 },
        children: [
          new TextRun({
            text,
            bold: opts.bold,
            size: TABLE_SIZE,
            font: FONT,
          }),
        ],
      }),
    ],
    margins: { top: 40, bottom: 40, left: 80, right: 80 },
    width: opts.width
      ? { size: opts.width, type: WidthType.PERCENTAGE }
      : undefined,
  };
  return new TableCell(options);
}

const BORDER = { style: BorderStyle.SINGLE, size: 4, color: "808080" };
const TABLE_BORDERS = {
  top: BORDER,
  bottom: BORDER,
  left: BORDER,
  right: BORDER,
  insideHorizontal: BORDER,
  insideVertical: BORDER,
};

type Col = {
  label: string;
  width: number;
  align?: (typeof AlignmentType)[keyof typeof AlignmentType];
};

function table(cols: Col[], rows: string[][]) {
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: TABLE_BORDERS,
    rows: [
      new TableRow({
        tableHeader: true,
        children: cols.map((c) =>
          cell(c.label, {
            bold: true,
            align: AlignmentType.CENTER,
            width: c.width,
          }),
        ),
      }),
      ...rows.map(
        (r) =>
          new TableRow({
            children: r.map((v, i) =>
              cell(v, { width: cols[i]?.width, align: cols[i]?.align }),
            ),
          }),
      ),
    ],
  });
}

function keterangan(text: string) {
  return p(text, {
    size: SMALL_SIZE,
    italic: true,
    after: 200,
    align: AlignmentType.LEFT,
  });
}

function kosong(text: string) {
  return p(`— ${text} —`, {
    italic: true,
    align: AlignmentType.CENTER,
    before: 120,
    after: 200,
  });
}

/* ------------------------------------------------------------------ */
/*  Perakit dokumen                                                     */
/* ------------------------------------------------------------------ */

export async function buildReportDocx(bundle: ReportBundle): Promise<Buffer> {
  const {
    kegiatan,
    sections,
    participants,
    sessions,
    trainers,
    checklist,
    summary,
    report,
  } = bundle;

  const typeLabel = REPORT_TYPE_LABEL[report.type];
  // Notulen tidak lazim memuat daftar nilai lengkap; nilainya cukup diringkas.
  const isNotulen = report.type === "notulen";
  const judul =
    report.title?.trim() ||
    `${typeLabel} Kegiatan ${kegiatan.training_name ?? kegiatan.name}`;

  const rowPeserta = participants.filter(
    (x) => x.final_score !== null || x.is_passed !== null,
  );
  const sesiPerHari = new Map<number, typeof sessions>();
  for (const s of sessions) {
    const list = sesiPerHari.get(s.day_no) ?? [];
    list.push(s);
    sesiPerHari.set(s.day_no, list);
  }

  const children: FileChild[] = [];

  /* ---------------- Halaman judul ---------------- */
  children.push(
    p("PALANG MERAH INDONESIA", {
      bold: true,
      size: 32,
      align: AlignmentType.CENTER,
      after: 0,
    }),
    p("KOTA CILEGON", {
      bold: true,
      size: 32,
      align: AlignmentType.CENTER,
      after: 60,
    }),
    p("Markas PMI Kota Cilegon", {
      size: 20,
      align: AlignmentType.CENTER,
      after: 720,
      italic: true,
    }),
    p(typeLabel.toUpperCase(), {
      bold: true,
      size: 36,
      align: AlignmentType.CENTER,
      after: 120,
    }),
    p(judul, { bold: true, size: 28, align: AlignmentType.CENTER, after: 240 }),
    p(
      `${kegiatan.training_name ?? kegiatan.name}${kegiatan.batch ? ` — ${labelBatch(kegiatan.batch)}` : ""}`,
      { size: 24, align: AlignmentType.CENTER, after: 60 },
    ),
    p(`Nomor Kegiatan: ${kegiatan.code}`, {
      size: 22,
      align: AlignmentType.CENTER,
      after: 720,
    }),
    p("Disusun oleh:", { size: 22, align: AlignmentType.CENTER, after: 60 }),
    p(bundle.prepared_by ?? "Panitia Diklat PMI Kota Cilegon", {
      bold: true,
      size: 24,
      align: AlignmentType.CENTER,
      after: 720,
    }),
    p("PALANG MERAH INDONESIA", {
      bold: true,
      size: 22,
      align: AlignmentType.CENTER,
      after: 0,
    }),
    p("KOTA CILEGON", {
      bold: true,
      size: 22,
      align: AlignmentType.CENTER,
      after: 0,
    }),
    p(String(new Date(bundle.generated_at).getFullYear()), {
      bold: true,
      size: 22,
      align: AlignmentType.CENTER,
      after: 0,
    }),
  );

  /* ---------------- Lembar pengesahan ---------------- */
  children.push(h1("LEMBAR PENGESAHAN"));
  children.push(
    p(
      `${typeLabel} ini disusun sebagai pertanggungjawaban pelaksanaan kegiatan pendidikan dan pelatihan di lingkungan PMI Kota Cilegon, dengan rincian sebagai berikut:`,
      {
        indent: true,
      },
    ),
  );

  const identitas: [string, string][] = [
    ["Nama Kegiatan", kegiatan.name],
    ["Kode Kegiatan", kegiatan.code],
    ["Jenis Diklat", kegiatan.training_name ?? "—"],
    ["Angkatan", kegiatan.batch ? labelBatch(kegiatan.batch) : "—"],
    ["Penyelenggara", kegiatan.organization_name ?? "PMI Kota Cilegon"],
    [
      "Waktu Pelaksanaan",
      rentangTanggal(kegiatan.start_date, kegiatan.end_date),
    ],
    ["Tempat", kegiatan.location ?? "—"],
    [
      "Jumlah Peserta",
      `${summary.registered} orang terdaftar, ${summary.accepted} orang diterima`,
    ],
    [
      "Jumlah JPL",
      `${summary.total_jpl} JPL dalam ${summary.session_count} sesi`,
    ],
  ];

  children.push(
    table(
      [
        { label: "No", width: 6, align: AlignmentType.CENTER },
        { label: "Uraian", width: 32 },
        { label: "Keterangan", width: 62 },
      ],
      identitas.map(([k, v], i) => [String(i + 1), k, v]),
    ),
  );

  children.push(
    p("", { after: 240 }),
    p("Cilegon, " + formatDate(new Date(bundle.generated_at).toISOString()), {
      align: AlignmentType.RIGHT,
      after: 360,
    }),
    p("Disusun oleh,", { align: AlignmentType.RIGHT, after: 720 }),
    p(bundle.prepared_by ?? ".....................................", {
      bold: true,
      align: AlignmentType.RIGHT,
      after: 0,
    }),
    p("Panitia Diklat", { align: AlignmentType.RIGHT, after: 480 }),
    p("Mengetahui,", { align: AlignmentType.RIGHT, after: 720 }),
    p(bundle.approved_by ?? ".....................................", {
      bold: true,
      align: AlignmentType.RIGHT,
      after: 0,
    }),
    p("Ketua PMI Kota Cilegon", { align: AlignmentType.RIGHT, after: 0 }),
  );

  /* ---------------- Daftar isi ---------------- */
  children.push(h1("DAFTAR ISI"));
  children.push(
    new TableOfContents("Daftar Isi", {
      hyperlink: true,
      headingStyleRange: "1-2",
    }),
  );
  children.push(
    p("", { after: 120 }),
    keterangan(
      'Daftar isi terisi otomatis saat dokumen dibuka di Microsoft Word. Jika muncul pertanyaan "Perbarui daftar isi?", pilih Ya.',
    ),
  );

  /* ---------------- BAB I ---------------- */
  children.push(h1("BAB I PENDAHULUAN"));
  children.push(h2("A.", "Latar Belakang"));
  children.push(p(sections.latar_belakang ?? "Belum diisi.", { indent: true }));
  children.push(h2("B.", "Dasar Pelaksanaan"));
  children.push(
    p(sections.dasar_pelaksanaan ?? "Belum diisi.", { indent: true }),
  );

  /* ---------------- BAB II ---------------- */
  children.push(h1("BAB II PELAKSANAAN KEGIATAN"));
  children.push(h2("A.", "Waktu dan Tempat"));
  children.push(p(sections.waktu_tempat ?? "Belum diisi.", { indent: true }));

  if (sessions.length) {
    children.push(h2("B.", "Jadwal dan Sesi Pembelajaran"));
    children.push(
      table(
        [
          { label: "Hari", width: 8, align: AlignmentType.CENTER },
          { label: "Tanggal", width: 20, align: AlignmentType.CENTER },
          { label: "Materi", width: 44 },
          { label: "Fasilitator", width: 20 },
          { label: "JPL", width: 8, align: AlignmentType.CENTER },
        ],
        sessions.map((s) => [
          String(s.day_no),
          tanggalPanjang(s.date),
          s.material_name,
          s.trainer_name ?? "—",
          String(s.jpl),
        ]),
      ),
      keterangan(
        `Total ${summary.total_jpl} JPL dalam ${summary.session_count} sesi pembelajaran, dilaksanakan dalam ${summary.day_count} hari.`,
      ),
    );
  }

  if (trainers.length) {
    children.push(h2("C.", "Fasilitator dan Panitia"));
    children.push(
      table(
        [
          { label: "No", width: 6, align: AlignmentType.CENTER },
          { label: "Nama Fasilitator", width: 34 },
          { label: "Peran", width: 16 },
          { label: "Instansi", width: 24 },
          { label: "Sertifikasi", width: 20 },
        ],
        trainers.map((t, i) => [
          String(i + 1),
          t.full_name,
          t.role === "utama"
            ? "Fasilitator Utama"
            : t.role === "asisten"
              ? "Asisten"
              : "Pendamping",
          t.organization ?? "—",
          t.certification ?? "—",
        ]),
      ),
    );
  }

  children.push(h2("D.", "Proses Pelaksanaan"));
  children.push(p(sections.proses ?? "Belum diisi.", { indent: true }));

  /* ---------------- BAB III ---------------- */
  children.push(h1("BAB III PESERTA DAN KEHADIRAN"));
  children.push(
    p(
      `Kegiatan ini diikuti oleh ${summary.registered} orang peserta terdaftar dan ${summary.accepted} orang dinyatakan diterima. Rekapitulasi kehadiran dan asal peserta disajikan pada tabel berikut.`,
      { indent: true },
    ),
  );

  children.push(h2("A.", "Rekapitulasi Kehadiran"));
  if (participants.length) {
    children.push(
      table(
        [
          { label: "No", width: 5, align: AlignmentType.CENTER },
          { label: "Nama Peserta", width: 30 },
          { label: "Asal", width: 22 },
          { label: "Hadir", width: 8, align: AlignmentType.CENTER },
          { label: "Izin", width: 7, align: AlignmentType.CENTER },
          { label: "Sakit", width: 8, align: AlignmentType.CENTER },
          { label: "Alpa", width: 7, align: AlignmentType.CENTER },
          { label: "%", width: 8, align: AlignmentType.CENTER },
        ],
        participants.map((x, i) => [
          String(i + 1),
          x.full_name,
          x.origin,
          String(x.attended),
          String(x.permitted),
          String(x.sick),
          String(x.absent),
          x.attendance_pct === null ? "—" : `${x.attendance_pct}%`,
        ]),
      ),
      keterangan(
        summary.attendance_rate === null
          ? "Data kehadiran belum lengkap."
          : `Rata-rata tingkat kehadiran peserta: ${summary.attendance_rate}%.`,
      ),
    );
  } else {
    children.push(kosong("Belum ada data peserta"));
  }

  children.push(h2("B.", "Rekapitulasi Asal Peserta"));
  const asal = new Map<string, number>();
  for (const x of participants)
    asal.set(x.origin, (asal.get(x.origin) ?? 0) + 1);
  if (asal.size) {
    children.push(
      table(
        [
          { label: "No", width: 8, align: AlignmentType.CENTER },
          { label: "Asal / Instansi", width: 72 },
          { label: "Jumlah Peserta", width: 20, align: AlignmentType.CENTER },
        ],
        Array.from(asal.entries())
          .sort((a, b) => b[1] - a[1])
          .map(([origin, count], i) => [String(i + 1), origin, String(count)]),
      ),
      keterangan(
        `Peserta berasal dari ${asal.size} instansi/asal yang berbeda.`,
      ),
    );
  } else {
    children.push(kosong("Belum ada data asal peserta"));
  }

  /* ---------------- BAB IV ---------------- */
  children.push(h1("BAB IV EVALUASI PEMBELAJARAN"));
  children.push(
    p(
      "Penilaian akhir peserta menggunakan bobot resmi PMI: 40% Pengetahuan, 20% Sikap, dan 40% Keterampilan. Peserta dinyatakan lulus apabila nilai akhir mencapai standar minimum kelulusan (SMK) yang ditetapkan.",
      { indent: true },
    ),
  );
  children.push(h2("A.", "Ringkasan Hasil Evaluasi"));

  const lulus = summary.passed;
  const dinilai = rowPeserta.length;
  const ringkasanEval: [string, string][] = [
    ["Peserta yang dinilai", `${dinilai} orang`],
    [
      "Peserta lulus",
      `${lulus} orang${dinilai ? ` (${Math.round((lulus / dinilai) * 100)}%)` : ""}`,
    ],
    ["Peserta tidak lulus", `${dinilai - lulus} orang`],
    [
      "Rata-rata nilai akhir",
      summary.average_final === null ? "—" : n(summary.average_final),
    ],
    [
      "Nilai tertinggi",
      dinilai ? n(Math.max(...rowPeserta.map((x) => x.final_score ?? 0))) : "—",
    ],
    [
      "Nilai terendah",
      dinilai ? n(Math.min(...rowPeserta.map((x) => x.final_score ?? 0))) : "—",
    ],
  ];

  children.push(
    table(
      [
        { label: "No", width: 8, align: AlignmentType.CENTER },
        { label: "Uraian", width: 52 },
        { label: "Keterangan", width: 40, align: AlignmentType.CENTER },
      ],
      ringkasanEval.map(([k, v], i) => [String(i + 1), k, v]),
    ),
  );

  if (!isNotulen) {
    children.push(h2("B.", "Rekapitulasi Nilai Peserta"));
    if (rowPeserta.length) {
      children.push(
        table(
          [
            { label: "No", width: 5, align: AlignmentType.CENTER },
            { label: "Nama Peserta", width: 27 },
            { label: "Pengetahuan", width: 12, align: AlignmentType.CENTER },
            { label: "Sikap", width: 10, align: AlignmentType.CENTER },
            { label: "Keterampilan", width: 13, align: AlignmentType.CENTER },
            { label: "Nilai Akhir", width: 12, align: AlignmentType.CENTER },
            { label: "Grade", width: 8, align: AlignmentType.CENTER },
            { label: "Status", width: 13, align: AlignmentType.CENTER },
          ],
          rowPeserta.map((x, i) => [
            String(i + 1),
            x.full_name,
            n(x.knowledge_score),
            n(x.attitude_score),
            n(x.skill_score),
            n(x.final_score),
            x.grade ?? "—",
            x.is_passed === null ? "—" : x.is_passed ? "Lulus" : "Tidak Lulus",
          ]),
        ),
      );
    } else {
      children.push(kosong("Nilai akhir belum dihitung"));
    }
  }

  children.push(h2(isNotulen ? "B." : "C.", "Evaluasi Pembelajaran"));
  children.push(p(sections.evaluasi ?? "Belum diisi.", { indent: true }));

  /* ---------------- BAB V ---------------- */
  const hasPenutup =
    sections.perbaikan ||
    sections.pengembangan ||
    sections.rekomendasi ||
    sections.penutup;
  children.push(h1("BAB V PENUTUP"));
  let letter = 0;
  const L = () => String.fromCharCode(65 + letter++) + ".";
  if (sections.perbaikan) {
    children.push(h2(L(), SECTION_LABEL.perbaikan));
    children.push(p(sections.perbaikan, { indent: true }));
  }
  if (sections.pengembangan) {
    children.push(h2(L(), SECTION_LABEL.pengembangan));
    children.push(p(sections.pengembangan, { indent: true }));
  }
  if (sections.rekomendasi) {
    children.push(h2(L(), SECTION_LABEL.rekomendasi));
    children.push(p(sections.rekomendasi, { indent: true }));
  }
  if (sections.penutup) {
    children.push(h2(L(), SECTION_LABEL.penutup));
    children.push(p(sections.penutup, { indent: true }));
  }
  if (!hasPenutup) children.push(kosong("Belum diisi"));
  for (const [key, value] of Object.entries(sections)) {
    if (key in SECTION_LABEL) continue;
    children.push(
      h2(
        L(),
        key.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
      ),
    );
    children.push(p(value, { indent: true }));
  }

  /* ---------------- Lampiran (bukan pada notulen) ---------------- */
  if (!isNotulen) {
    children.push(h1("LAMPIRAN A — DAFTAR SERTIFIKAT"));
    const bersertifikat = participants.filter(
      (x) => x.cert_number || x.pin_number,
    );
    if (bersertifikat.length) {
      children.push(
        table(
          [
            { label: "No", width: 6, align: AlignmentType.CENTER },
            { label: "Nama Peserta", width: 32 },
            { label: "Nomor Sertifikat", width: 26 },
            { label: "PIN Verifikasi", width: 22 },
            { label: "Status", width: 14, align: AlignmentType.CENTER },
          ],
          bersertifikat.map((x, i) => [
            String(i + 1),
            x.full_name,
            x.cert_number ?? "—",
            x.pin_number ?? "—",
            STATUS_SERTIFIKAT[x.cert_status ?? "draft"],
          ]),
        ),
        keterangan(
          `Sertifikat dapat diverifikasi keasliannya melalui halaman Cek Sertifikat menggunakan PIN masing-masing peserta. Jumlah sertifikat terbit: ${summary.certificates_issued}.`,
        ),
      );
    } else {
      children.push(kosong("Sertifikat belum diterbitkan"));
    }

    children.push(h1("LAMPIRAN B — KELENGKAPAN DOKUMEN"));
    const checklistRows: ChecklistRow[] = checklist;
    if (checklistRows.length) {
      const statusLabel: Record<ChecklistRow["status"], string> = {
        missing: "Belum ada",
        uploaded: "Telah diunggah",
        verified: "Terverifikasi",
        rejected: "Perlu perbaikan",
      };
      children.push(
        table(
          [
            { label: "No", width: 6, align: AlignmentType.CENTER },
            { label: "Kode", width: 12, align: AlignmentType.CENTER },
            { label: "Nama Dokumen", width: 58 },
            { label: "Status", width: 24, align: AlignmentType.CENTER },
          ],
          checklistRows.map((c, i) => [
            String(i + 1),
            c.code,
            c.name,
            statusLabel[c.status],
          ]),
        ),
        keterangan(
          `Dokumen terverifikasi: ${checklistRows.filter((c) => c.status === "verified").length} dari ${checklistRows.length} dokumen wajib.`,
        ),
      );
    } else {
      children.push(kosong("Daftar kelengkapan dokumen belum tersedia"));
    }
  }

  /* ---------------- Tanda tangan penutup ---------------- */
  children.push(
    p("", { after: 240 }),
    p("Cilegon, " + formatDate(new Date(bundle.generated_at).toISOString()), {
      align: AlignmentType.RIGHT,
      after: 360,
    }),
    p(bundle.prepared_by ?? ".....................................", {
      bold: true,
      align: AlignmentType.RIGHT,
      after: 0,
    }),
    p("Panitia Diklat", { align: AlignmentType.RIGHT, after: 0 }),
  );

  /* ---------------- Dokumen ---------------- */
  const doc = new Document({
    creator: "SIMDIKLAT PMI Kota Cilegon",
    title: judul,
    description: `${typeLabel} — ${kegiatan.name}`,
    features: { updateFields: true },
    styles: {
      default: {
        document: {
          run: { font: FONT, size: BODY_SIZE },
          paragraph: { spacing: { line: 360 } },
        },
        heading1: {
          run: { font: FONT, size: 28, bold: true, color: "000000" },
          paragraph: {
            alignment: AlignmentType.CENTER,
            spacing: { before: 240, after: 240 },
          },
        },
        heading2: {
          run: { font: FONT, size: BODY_SIZE, bold: true, color: "000000" },
          paragraph: { spacing: { before: 240, after: 120 }, keepNext: true },
        },
      },
    },
    sections: [
      {
        properties: {
          page: {
            margin: { top: 1134, bottom: 1134, left: 1418, right: 1134 },
          },
        },
        headers: {
          default: new Header({
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { after: 0 },
                children: [
                  new TextRun({
                    text: "PALANG MERAH INDONESIA — KOTA CILEGON",
                    size: SMALL_SIZE,
                    font: FONT,
                    bold: true,
                  }),
                ],
              }),
              new Paragraph({
                alignment: AlignmentType.CENTER,
                border: {
                  bottom: {
                    style: BorderStyle.SINGLE,
                    size: 6,
                    color: "C73030",
                  },
                },
                spacing: { after: 0 },
                children: [
                  new TextRun({
                    text: `${kegiatan.code} · ${kegiatan.name}`,
                    size: 16,
                    font: FONT,
                    color: "555555",
                  }),
                ],
              }),
            ],
          }),
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [
                  new TextRun({ text: "Halaman ", size: 16, font: FONT }),
                  new TextRun({
                    children: [PageNumber.CURRENT],
                    size: 16,
                    font: FONT,
                  }),
                  new TextRun({ text: " dari ", size: 16, font: FONT }),
                  new TextRun({
                    children: [PageNumber.TOTAL_PAGES],
                    size: 16,
                    font: FONT,
                  }),
                ],
              }),
            ],
          }),
        },
        children,
      },
    ],
  });

  return Packer.toBuffer(doc);
}
