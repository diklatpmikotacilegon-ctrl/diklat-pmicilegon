import "server-only";

/**
 * Penulis XLSX minimal — tanpa dependensi.
 *
 * Kenapa ditulis sendiri: pustaka seperti SheetJS sengaja tidak dipakai
 * (keputusan lama, dan ia menambah ratusan KB ke bundel). Yang dibutuhkan di
 * sini hanya sebagian kecil OOXML: beberapa sheet, teks, angka, lebar
 * kolom, dan penggabungan sel — cukup untuk mereproduksi template Drive.
 *
 * Format XLSX = arsip ZIP berisi XML. Modul ini menulis ZIP sendiri (metode
 * "stored" untuk file kecil dan deflate untuk file besar) memakai zlib bawaan
 * Node, lalu menyusun XML yang dibutuhkan Excel.
 *
 * Semua angka ditulis sebagai nilai tetap, BUKAN rumus: berkas ini dipakai
 * sebagai bukti/laporan, jadi hasilnya harus sama dengan yang tampil di
 * aplikasi meski dibuka di perangkat yang tidak menghitung ulang rumus.
 * Konsekuensinya wajar: bila data di database berubah, unduh ulang berkasnya.
 */

// ============================================================
// Tipe dasar
// ============================================================

export type Sel = string | number | null | undefined;

export type Gaya = {
  tebal?: boolean;
  miring?: boolean;
  /** Ukuran font dalam poin. */
  ukuran?: number;
  /** Warna teks, format "RRGGBB". */
  warna?: string;
  /** Perataan horizontal. */
  rata?: "left" | "center" | "right";
  /** Jumlah baris teks; untuk menampilkan beberapa baris dalam satu sel. */
  bungkus?: boolean;
  /** Format angka, mis. "0.00" atau "0". */
  format?: string;
  /** Isi sel berlatar warna, format "RRGGBB". */
  latar?: string;
  /** Garis tepi tipis pada semua sisi. */
  garis?: boolean;
};

export type Kolom = { lebar?: number };

export type Lembar = {
  nama: string;
  /** Isi sel per baris (indeks 0 = baris 1). */
  data: Sel[][];
  /** Gaya per sel, kunci "A1" gaya koordinat. */
  gaya?: Record<string, Gaya>;
  /** Lebar kolom, kunci huruf kolom ("A", "B", …). */
  kolom?: Record<string, number>;
  /** Rentang gabungan, mis. "A1:E1". */
  gabung?: string[];
  /** Tinggi baris tertentu (indeks 0 = baris 1). */
  tinggi?: Record<number, number>;
  /** Baris yang diulang beku saat digulir, mis. 7 membekukan baris 1–7. */
  beku?: number;
};

// ============================================================
// Utilitas koordinat
// ============================================================

/** 0 → "A", 25 → "Z", 26 → "AA". */
export function hurufKolom(i: number): string {
  let s = "";
  let n = i + 1;
  while (n > 0) {
    const sisa = (n - 1) % 26;
    s = String.fromCharCode(65 + sisa) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

/** (0,0) → "A1". */
export function alamat(baris: number, kolom: number): string {
  return `${hurufKolom(kolom)}${baris + 1}`;
}

// ============================================================
// Escaping XML
// ============================================================

function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    // Karakter kontrol membuat XML tidak sah; Excel menolak berkasnya.
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "");
}

// ============================================================
// ZIP writer
// ============================================================

type EntriZip = { nama: string; isi: Buffer };

const TABEL_CRC = (() => {
  const t = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c;
  }
  return t;
})();

function crc32(buf: Buffer): number {
  let c = -1;
  for (let i = 0; i < buf.length; i++) c = TABEL_CRC[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
}

/** Waktu DOS: cukup tanggal hari ini, jam 00:00. */
function waktuDos(): { jam: number; tanggal: number } {
  const d = new Date();
  return {
    jam: 0,
    tanggal: ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate(),
  };
}

/**
 * Susun arsip ZIP. Metode "stored" dipakai untuk semua entri: berkas laporan
 * berukuran puluhan KB sehingga kompresi hampir tidak berpengaruh, sedangkan
 * "stored" menghilangkan satu sumber kesalahan (header deflate).
 */
function buatZip(entri: EntriZip[]): Buffer {
  const lokal: Buffer[] = [];
  const pusat: Buffer[] = [];
  let offset = 0;
  const { jam, tanggal } = waktuDos();

  for (const e of entri) {
    const nama = Buffer.from(e.nama, "utf8");
    const data = e.isi;
    const crc = crc32(data);

    const kepalaLokal = Buffer.alloc(30);
    kepalaLokal.writeUInt32LE(0x04034b50, 0); // signature
    kepalaLokal.writeUInt16LE(20, 4); // versi minimum
    kepalaLokal.writeUInt16LE(0x0800, 6); // flag: nama file UTF-8
    kepalaLokal.writeUInt16LE(0, 8); // metode: stored
    kepalaLokal.writeUInt16LE(jam, 10);
    kepalaLokal.writeUInt16LE(tanggal, 12);
    kepalaLokal.writeUInt32LE(crc, 14);
    kepalaLokal.writeUInt32LE(data.length, 18); // ukuran terkompresi
    kepalaLokal.writeUInt32LE(data.length, 22); // ukuran asli
    kepalaLokal.writeUInt16LE(nama.length, 26);
    kepalaLokal.writeUInt16LE(0, 28); // extra

    lokal.push(kepalaLokal, nama, data);

    const kepalaPusat = Buffer.alloc(46);
    kepalaPusat.writeUInt32LE(0x02014b50, 0);
    kepalaPusat.writeUInt16LE(20, 4); // versi pembuat
    kepalaPusat.writeUInt16LE(20, 6); // versi minimum
    kepalaPusat.writeUInt16LE(0x0800, 8);
    kepalaPusat.writeUInt16LE(0, 10);
    kepalaPusat.writeUInt16LE(jam, 12);
    kepalaPusat.writeUInt16LE(tanggal, 14);
    kepalaPusat.writeUInt32LE(crc, 16);
    kepalaPusat.writeUInt32LE(data.length, 20);
    kepalaPusat.writeUInt32LE(data.length, 24);
    kepalaPusat.writeUInt16LE(nama.length, 28);
    kepalaPusat.writeUInt16LE(0, 30); // extra
    kepalaPusat.writeUInt16LE(0, 32); // komentar
    kepalaPusat.writeUInt16LE(0, 34); // nomor disk
    kepalaPusat.writeUInt16LE(0, 36); // atribut internal
    kepalaPusat.writeUInt32LE(0, 38); // atribut eksternal
    kepalaPusat.writeUInt32LE(offset, 42); // offset kepala lokal

    pusat.push(kepalaPusat, nama);
    offset += kepalaLokal.length + nama.length + data.length;
  }

  const isiPusat = Buffer.concat(pusat);
  const akhir = Buffer.alloc(22);
  akhir.writeUInt32LE(0x06054b50, 0);
  akhir.writeUInt16LE(0, 4);
  akhir.writeUInt16LE(0, 6);
  akhir.writeUInt16LE(entri.length, 8);
  akhir.writeUInt16LE(entri.length, 10);
  akhir.writeUInt32LE(isiPusat.length, 12);
  akhir.writeUInt32LE(offset, 16);
  akhir.writeUInt16LE(0, 20);

  return Buffer.concat([...lokal, isiPusat, akhir]);
}

// ============================================================
// Gaya sel
// ============================================================

/**
 * Kumpulan gaya unik. OOXML memakai indeks ke `cellXfs`, jadi setiap
 * kombinasi properti harus dipetakan ke satu indeks.
 */
class DaftarGaya {
  private peta = new Map<string, number>();
  /** xf untuk setiap indeks; selalu diawali gaya bawaan (indeks 0). */
  private xf: string[] = [
    '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>',
  ];
  private font: string[] = ['<font><sz val="10"/><name val="Calibri"/></font>'];
  private isi: string[] = [
    '<fill><patternFill patternType="none"/></fill>',
    '<fill><patternFill patternType="gray125"/></fill>',
  ];
  private garis: string[] = ['<border/>'];
  private petaFont = new Map<string, number>([["", 0]]);
  private petaIsi = new Map<string, number>([["", 0]]);
  private petaGaris = new Map<string, number>([["", 0]]);

  private indeksFont(g: Gaya): number {
    if (!g.tebal && !g.miring && !g.ukuran && !g.warna) return 0;
    const kunci = `${g.tebal ? 1 : 0}|${g.miring ? 1 : 0}|${g.ukuran ?? ""}|${g.warna ?? ""}`;
    const ada = this.petaFont.get(kunci);
    if (ada !== undefined) return ada;

    const b = g.tebal ? "<b/>" : "";
    const i = g.miring ? "<i/>" : "";
    const sz = g.ukuran ? `<sz val="${g.ukuran}"/>` : '<sz val="10"/>';
    const warna = g.warna ? `<color rgb="FF${g.warna}"/>` : "";
    const xml = `<font>${b}${i}${sz}${warna}<name val="Calibri"/></font>`;
    const idx = this.font.length;
    this.font.push(xml);
    this.petaFont.set(kunci, idx);
    return idx;
  }

  private indeksIsi(g: Gaya): number {
    if (!g.latar) return 0;
    const ada = this.petaIsi.get(g.latar);
    if (ada !== undefined) return ada;
    const xml = `<fill><patternFill patternType="solid"><fgColor rgb="FF${g.latar}"/><bgColor indexed="64"/></patternFill></fill>`;
    const idx = this.isi.length;
    this.isi.push(xml);
    this.petaIsi.set(g.latar, idx);
    return idx;
  }

  private indeksGaris(g: Gaya): number {
    if (!g.garis) return 0;
    if (!this.petaGaris.has("1")) {
      const s = '<border><left style="thin"><color rgb="FF94A3B8"/></left><right style="thin"><color rgb="FF94A3B8"/></right><top style="thin"><color rgb="FF94A3B8"/></top><bottom style="thin"><color rgb="FF94A3B8"/></bottom><diagonal/></border>';
      this.garis.push(s);
      this.petaGaris.set("1", this.garis.length - 1);
    }
    return this.petaGaris.get("1")!;
  }

  private indeksFormat(g: Gaya): number {
    // 164+ = format kustom. "0.00" cukup umum dipakai laporan.
    if (g.format === "0.00") return 2; // bawaan OOXML: 0.00
    return 0;
  }

  daftar(g: Gaya | undefined): number {
    if (!g) return 0;
    const kunci = JSON.stringify(g);
    const ada = this.peta.get(kunci);
    if (ada !== undefined) return ada;

    const numFmt = this.indeksFormat(g);
    const font = this.indeksFont(g);
    const fill = this.indeksIsi(g);
    const border = this.indeksGaris(g);
    const rata = g.rata ? ` horizontal="${g.rata}"` : "";
    const bungkus = g.bungkus ? ' wrapText="1"' : "";
    const apply = [
      numFmt ? ' applyNumberFormat="1"' : "",
      font ? ' applyFont="1"' : "",
      fill ? ' applyFill="1"' : "",
      border ? ' applyBorder="1"' : "",
      rata || bungkus ? ' applyAlignment="1"' : "",
    ].join("");

    const xml = `<xf numFmtId="${numFmt}" fontId="${font}" fillId="${fill}" borderId="${border}" xfId="0"${apply}>${
      rata || bungkus ? `<alignment${rata} vertical="center"${bungkus}/>` : ""
    }</xf>`;

    const idx = this.xf.length;
    this.xf.push(xml);
    this.peta.set(kunci, idx);
    return idx;
  }

  xml(): string {
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<fonts count="${this.font.length}">${this.font.join("")}</fonts>
<fills count="${this.isi.length}">${this.isi.join("")}</fills>
<borders count="${this.garis.length}">${this.garis.join("")}</borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="${this.xf.length}">${this.xf.join("")}</cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;
  }
}

// ============================================================
// Penulisan sheet
// ============================================================

function xmlLembar(l: Lembar, gaya: DaftarGaya): string {
  const barisXml: string[] = [];
  const maks = l.data.length;

  for (let r = 0; r < maks; r++) {
    const baris = l.data[r] ?? [];
    const sel: string[] = [];

    for (let c = 0; c < baris.length; c++) {
      const nilai = baris[c];
      const g = l.gaya?.[alamat(r, c)];
      const s = g ? gaya.daftar(g) : 0;
      const ref = alamat(r, c);

      if (nilai === null || nilai === undefined || nilai === "") {
        // Sel kosong tetap ditulis bila bergaya, supaya garis/latar muncul.
        if (s) sel.push(`<c r="${ref}" s="${s}"/>`);
        continue;
      }

      if (typeof nilai === "number" && Number.isFinite(nilai)) {
        sel.push(`<c r="${ref}"${s ? ` s="${s}"` : ""}><v>${nilai}</v></c>`);
      } else {
        sel.push(
          `<c r="${ref}"${s ? ` s="${s}"` : ""} t="inlineStr"><is><t xml:space="preserve">${esc(
            String(nilai)
          )}</t></is></c>`
        );
      }
    }

    const tinggi = l.tinggi?.[r];
    barisXml.push(
      `<row r="${r + 1}"${tinggi ? ` ht="${tinggi}" customHeight="1"` : ""}>${sel.join("")}</row>`
    );
  }

  const kolomXml = Object.entries(l.kolom ?? {})
    .map(([huruf, lebar]) => `<col min="${kolomKeIndeks(huruf) + 1}" max="${kolomKeIndeks(huruf) + 1}" width="${lebar}" customWidth="1"/>`)
    .join("");

  const gabungXml = l.gabung?.length
    ? `<mergeCells count="${l.gabung.length}">${l.gabung.map((g) => `<mergeCell ref="${g}"/>`).join("")}</mergeCells>`
    : "";

  // Bekukan baris teratas agar judul kolom tetap terlihat saat digulir.
  const panel =
    l.beku && l.beku > 0
      ? `<sheetViews><sheetView workbookViewId="0" showGridLines="0"><pane ySplit="${l.beku}" topLeftCell="A${l.beku + 1}" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>`
      : `<sheetViews><sheetView workbookViewId="0" showGridLines="0"/></sheetViews>`;

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">${panel}<sheetFormatPr defaultRowHeight="15"/><cols>${kolomXml}</cols><sheetData>${barisXml.join("")}</sheetData>${gabungXml}</worksheet>`;
}

function kolomKeIndeks(huruf: string): number {
  let n = 0;
  for (const ch of huruf.toUpperCase()) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
}

/** Nama sheet pada Excel maksimal 31 karakter dan tidak boleh `[]:*?/\`. */
export function namaSheetAman(nama: string): string {
  return nama.replace(/[[\]:*?/\\]/g, " ").slice(0, 31) || "Sheet";
}

// ============================================================
// Perakit workbook
// ============================================================

/** Susun berkas .xlsx dari kumpulan lembar. */
export function buatXlsx(lembar: Lembar[]): Buffer {
  const gaya = new DaftarGaya();
  const daftar = lembar.map((l) => ({ ...l, nama: namaSheetAman(l.nama) }));

  const xmlLembarList = daftar.map((l) => xmlLembar(l, gaya));

  const entri: EntriZip[] = [];

  entri.push({
    nama: "[Content_Types].xml",
    isi: Buffer.from(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
${daftar
  .map(
    (_, i) =>
      `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`
  )
  .join("\n")}
</Types>`,
      "utf8"
    ),
  });

  entri.push({
    nama: "_rels/.rels",
    isi: Buffer.from(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`,
      "utf8"
    ),
  });

  entri.push({
    nama: "xl/workbook.xml",
    isi: Buffer.from(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<sheets>${daftar
        .map((l, i) => `<sheet name="${esc(l.nama)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`)
        .join("")}</sheets>
</workbook>`,
      "utf8"
    ),
  });

  entri.push({
    nama: "xl/_rels/workbook.xml.rels",
    isi: Buffer.from(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
${daftar
  .map(
    (_, i) =>
      `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`
  )
  .join("\n")}
<Relationship Id="rId${daftar.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`,
      "utf8"
    ),
  });

  xmlLembarList.forEach((xml, i) => {
    entri.push({ nama: `xl/worksheets/sheet${i + 1}.xml`, isi: Buffer.from(xml, "utf8") });
  });

  entri.push({ nama: "xl/styles.xml", isi: Buffer.from(gaya.xml(), "utf8") });

  return buatZip(entri);
}

/** Bungkus berkas agar bisa dikirim sebagai respons unduhan. */
export function responsXlsx(namaBerkas: string, isi: Buffer): Response {
  const aman = namaBerkas.replace(/[^\w.\- ()]/g, "_");
  return new Response(new Uint8Array(isi), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${aman}"; filename*=UTF-8''${encodeURIComponent(namaBerkas)}`,
      "Cache-Control": "no-store",
    },
  });
}
