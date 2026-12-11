import "server-only";
import { inflateRawSync } from "node:zlib";

/**
 * Pembaca XLSX minimal tanpa dependensi.
 *
 * Spreadsheet baku di Drive adalah file .xlsx. Halaman "Tarik data" perlu
 * membaca isinya di server agar hasil ketikan panitia di Drive bisa masuk ke
 * sistem. Daripada menambah paket besar (xlsx/exceljs), kita membaca container
 * ZIP-nya sendiri: ekstrak `xl/sharedStrings.xml` dan `xl/worksheets/sheetN.xml`,
 * lalu ubah sel menjadi matriks teks.
 *
 * Batasan yang disengaja: hanya tipe sel yang lazim dipakai template
 * (shared string, inline string, angka, dan formula dengan hasil cached).
 * Rumus TIDAK dievaluasi — nilai cached yang tersimpan yang dibaca, sama
 * seperti yang tampil di Excel saat file tidak dihitung ulang.
 */

type IsiZip = Map<string, Buffer>;

/** Baca seluruh entri ZIP dari buffer (store + deflate). */
export function bacaZip(buf: Buffer): IsiZip {
  const hasil: IsiZip = new Map();
  // Cari End of Central Directory (0x06054b50) dari belakang.
  let eocd = -1;
  for (let i = buf.length - 22; i >= 0 && i > buf.length - 66_000; i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error("Bukan file XLSX yang valid (ZIP rusak).");

  const jumlah = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);

  for (let n = 0; n < jumlah; n++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) break;
    const metode = buf.readUInt16LE(p + 10);
    const ukuranPadat = buf.readUInt32LE(p + 20);
    const panjangNama = buf.readUInt16LE(p + 28);
    const panjangExtra = buf.readUInt16LE(p + 30);
    const panjangKomentar = buf.readUInt16LE(p + 32);
    const offsetLokal = buf.readUInt32LE(p + 42);
    const nama = buf.toString("utf8", p + 46, p + 46 + panjangNama);

    // Header lokal: nama + extra bisa berbeda panjang dari central directory.
    const namaLokal = buf.readUInt16LE(offsetLokal + 26);
    const extraLokal = buf.readUInt16LE(offsetLokal + 28);
    const mulai = offsetLokal + 30 + namaLokal + extraLokal;
    const padat = buf.subarray(mulai, mulai + ukuranPadat);

    if (metode === 0) hasil.set(nama, padat);
    else if (metode === 8) hasil.set(nama, inflateRawSync(padat));
    // Metode lain (mis. zip64/enkripsi) dilewati.

    p += 46 + panjangNama + panjangExtra + panjangKomentar;
  }
  return hasil;
}

function teksXml(xml: string) {
  return xml
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, d: string) => String.fromCharCode(Number(d)))
    .replace(/&amp;/g, "&");
}

/** Buang tag, gabungkan isi tspan/rich text dalam satu sel. */
function nilaiTeks(xml: string) {
  return teksXml(xml.replace(/<[^>]+>/g, "")).trim();
}

/** Nama kolom A→1, Z→26, AA→27. */
function kolomKeIndeks(ref: string) {
  const huruf = ref.match(/^[A-Z]+/)?.[0] ?? "A";
  let n = 0;
  for (const c of huruf) n = n * 26 + (c.charCodeAt(0) - 64);
  return n - 1;
}

export type LembarXlsx = { nama: string; baris: string[][] };

/**
 * Baca semua lembar (nama + matriks sel) dari file .xlsx.
 * Baris kosong di akhir dibuang; lebarnya mengikuti baris terpanjang.
 */
export function bacaXlsx(buf: Buffer): LembarXlsx[] {
  const zip = bacaZip(buf);

  // Shared strings: <si>…</si>, tiap si satu string (bisa kaya tspan).
  const sharedXml = zip.get("xl/sharedStrings.xml")?.toString("utf8") ?? "";
  const shared: string[] = [];
  for (const m of sharedXml.matchAll(/<si>([\s\S]*?)<\/si>/g)) shared.push(nilaiTeks(m[1]));

  // Nama sheet dari workbook.xml + relasi rId → target.
  const wbXml = zip.get("xl/workbook.xml")?.toString("utf8") ?? "";
  const relXml = zip.get("xl/_rels/workbook.xml.rels")?.toString("utf8") ?? "";
  const relMap = new Map<string, string>();
  for (const m of relXml.matchAll(/<Relationship[^>]*Id="([^"]+)"[^>]*Target="([^"]+)"/g)) {
    relMap.set(m[1], m[2].replace(/^\/?xl\//, "").replace(/^\//, ""));
  }

  const daftar: { nama: string; path: string }[] = [];
  for (const m of wbXml.matchAll(/<sheet[^>]*name="([^"]+)"[^>]*r:id="([^"]+)"/g)) {
    const target = relMap.get(m[2]);
    if (target) daftar.push({ nama: teksXml(m[1]), path: `xl/${target}` });
  }
  if (daftar.length === 0) {
    // Fallback: semua worksheet yang ada, urut nama file.
    [...zip.keys()]
      .filter((k) => /^xl\/worksheets\/sheet\d+\.xml$/.test(k))
      .sort()
      .forEach((k, i) => daftar.push({ nama: `Sheet${i + 1}`, path: k }));
  }

  const hasil: LembarXlsx[] = [];
  for (const s of daftar) {
    const xml = zip.get(s.path)?.toString("utf8");
    if (!xml) continue;

    const baris: string[][] = [];
    for (const r of xml.matchAll(/<row[^>]*>([\s\S]*?)<\/row>/g)) {
      const rowXml = r[1];
      const sel: string[] = [];
      for (const c of rowXml.matchAll(/<c([^>]*)>([\s\S]*?)<\/c>|<c([^>]*)\/>/g)) {
        const attr = c[1] ?? c[3] ?? "";
        const isi = c[2] ?? "";
        const ref = attr.match(/r="([A-Z]+\d+)"/)?.[1];
        const tipe = attr.match(/t="([^"]+)"/)?.[1];
        const idx = ref ? kolomKeIndeks(ref) : sel.length;

        let nilai = "";
        if (tipe === "inlineStr") nilai = nilaiTeks(isi);
        else {
          const v = isi.match(/<v>([\s\S]*?)<\/v>/)?.[1];
          if (v != null) {
            nilai = tipe === "s" ? (shared[Number(v)] ?? "") : teksXml(v).trim();
          }
        }
        while (sel.length < idx) sel.push("");
        sel[idx] = nilai;
      }
      baris.push(sel);
    }

    // Buang baris kosong di akhir dan rapikan lebar.
    while (baris.length && baris[baris.length - 1].every((v) => !v)) baris.pop();
    const lebar = baris.reduce((a, b) => Math.max(a, b.length), 0);
    for (const b of baris) while (b.length < lebar) b.push("");

    hasil.push({ nama: s.nama, baris });
  }
  return hasil;
}

/** Cari baris header: baris pertama yang memuat ≥ 2 kata kunci. */
export function cariHeader(
  baris: string[][],
  kunci: string[]
): { indeks: number; kolom: Record<string, number> } | null {
  for (let i = 0; i < Math.min(baris.length, 25); i++) {
    const baris_ = baris[i].map((v) => v.toLowerCase());
    let cocok = 0;
    const kolom: Record<string, number> = {};
    for (const k of kunci) {
      const j = baris_.findIndex((v) => v.includes(k.toLowerCase()));
      if (j >= 0) {
        kolom[k] = j;
        cocok++;
      }
    }
    if (cocok >= 2 && baris_.length > 0) return { indeks: i, kolom };
  }
  return null;
}

/**
 * Parser CSV sederhana (RFC 4180): mendukung tanda kutip, koma di dalam
 * kutip, dan baris baru di dalam kutip. Dipakai saat Drive mengekspor
 * Google Sheets sebagai CSV — jalur yang tidak butuh pembaca XLSX.
 */
export function bacaCsv(teks: string): string[][] {
  const baris: string[][] = [];
  let sel = "";
  let isi: string[] = [];
  let dalamKutip = false;

  for (let i = 0; i < teks.length; i++) {
    const c = teks[i];
    if (dalamKutip) {
      if (c === '"') {
        if (teks[i + 1] === '"') {
          sel += '"';
          i++;
        } else dalamKutip = false;
      } else sel += c;
      continue;
    }
    if (c === '"') dalamKutip = true;
    else if (c === ",") {
      isi.push(sel);
      sel = "";
    } else if (c === "\r") {
      // abaikan; newline menutup baris
    } else if (c === "\n") {
      isi.push(sel);
      baris.push(isi);
      isi = [];
      sel = "";
    } else sel += c;
  }
  if (sel.length || isi.length) {
    isi.push(sel);
    baris.push(isi);
  }
  return baris.filter((b) => b.some((v) => v.trim()));
}
