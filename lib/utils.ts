import { clsx, type ClassValue } from "clsx";

export function cn(...inputs: ClassValue[]) {
  return clsx(inputs);
}

const MONTHS = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

export function formatDate(date?: string | null) {
  if (!date) return "—";
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return "—";
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

export function formatDateShort(date?: string | null) {
  if (!date) return "—";
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" });
}

export function formatDateTime(date?: string | null) {
  if (!date) return "—";
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("id-ID", {
    day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit",
  });
}

/**
 * Format waktu dalam zona WIB (Asia/Jakarta).
 *
 * Server Vercel berjalan di UTC, jadi `toLocaleString` tanpa `timeZone`
 * akan menampilkan jam yang meleset 7 jam dari jam dinding WIB. Semua waktu
 * yang berhubungan dengan jadwal (masa berlaku tugas, dsb.) harus memakai
 * fungsi ini.
 */
export function formatDateTimeWib(value?: string | Date | null) {
  if (!value) return "—";
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }) + " WIB";
}

/**
 * Ubah nilai `<input type="datetime-local">` ("2026-12-12T17:00") menjadi
 * Date. Nilai itu tidak memuat zona waktu; bagi panitia PMI Cilegon artinya
 * jam dinding WIB (UTC+7), bukan jam server (UTC).
 */
export function dariDatetimeLokalWib(nilai: string): Date | null {
  const bersih = nilai.trim();
  if (!bersih) return null;
  // Sudah memuat zona waktu eksplisit (mis. diisi program) → hormati apa adanya.
  if (/(?:Z|[+-]\d{2}:?\d{2})$/.test(bersih)) {
    const d = new Date(bersih);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const cocok = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(bersih);
  if (!cocok) {
    const d = new Date(bersih);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const [, th, bl, tg, jm, mn, dt] = cocok;
  const iso = `${th}-${bl}-${tg}T${jm}:${mn}:${dt ?? "00"}+07:00`;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Kebalikan dari dariDatetimeLokalWib — untuk mengisi value input. */
export function keDatetimeLokalWib(value?: string | Date | null) {
  if (!value) return "";
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  const bagian = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(d);
  const ambil = (t: string) => bagian.find((p) => p.type === t)?.value ?? "";
  return `${ambil("year")}-${ambil("month")}-${ambil("day")}T${ambil("hour")}:${ambil("minute")}`;
}

export function formatNumber(value?: number | null, digits = 0) {
  if (value === null || value === undefined || Number.isNaN(value)) return "—";
  return new Intl.NumberFormat("id-ID", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value);
}

export function formatRupiah(value?: number | null) {
  if (value === null || value === undefined) return "—";
  return new Intl.NumberFormat("id-ID", {
    style: "currency", currency: "IDR", maximumFractionDigits: 0,
  }).format(value);
}

export function initials(name?: string | null) {
  if (!name) return "?";
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n[0]?.toUpperCase())
    .join("");
}

export function gradeOf(score: number) {
  if (score >= 85) return "A";
  if (score >= 75) return "B";
  if (score >= 65) return "C";
  if (score >= 55) return "D";
  return "E";
}

export function percent(part: number, total: number) {
  if (!total) return 0;
  return Math.round((part / total) * 100);
}

export function slugify(text: string) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}
