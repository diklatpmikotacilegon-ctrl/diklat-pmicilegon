#!/usr/bin/env node
/**
 * Pemeriksa batas server/klien.
 *
 * Next.js membiarkan modul server meng-import nilai dari modul `"use client"`;
 * kegagalannya baru muncul saat render dan — di produksi — pesannya disamarkan
 * menjadi "An error occurred in the Server Components render…". Itu yang dulu
 * membuat `/penilaian` mustahil didiagnosis: penyebabnya `susunNilaiAwal()`
 * yang didefinisikan di komponen klien.
 *
 * Aturan yang ditegakkan: modul tanpa `"use client"` hanya boleh meng-import
 * **komponen** (huruf besar) dari modul `"use client"`. Fungsi bantu murni
 * harus tinggal di `lib/`.
 *
 * Jalankan: `node scripts/cek-batas-server.mjs`
 */
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join, dirname, normalize, relative } from "node:path";

const AKAR = process.cwd();
const LEWATI = new Set(["node_modules", ".next", ".git", ".vercel", "out", "build", "dist"]);

function berkas(dir, hasil = []) {
  for (const nama of readdirSync(dir)) {
    if (LEWATI.has(nama)) continue;
    const jalur = join(dir, nama);
    const st = statSync(jalur);
    if (st.isDirectory()) berkas(jalur, hasil);
    else if (/\.(ts|tsx)$/.test(nama)) hasil.push(normalize(jalur));
  }
  return hasil;
}

const semua = berkas(AKAR);
const adalahKlien = (jalur) => /^\s*["']use client["']/.test(readFileSync(jalur, "utf8"));
const klien = new Set(semua.filter(adalahKlien));

function selesaikan(spek, dariBerkas) {
  let dasar;
  if (spek.startsWith("@/")) dasar = join(AKAR, spek.slice(2));
  else if (spek.startsWith(".")) dasar = join(dirname(dariBerkas), spek);
  else return null;
  for (const ext of ["", ".ts", ".tsx", "/index.ts", "/index.tsx"]) {
    const calon = normalize(dasar + ext);
    if (existsSync(calon) && statSync(calon).isFile()) return calon;
  }
  return null;
}

const pelanggaran = [];
for (const jalur of semua) {
  if (klien.has(jalur)) continue;
  const isi = readFileSync(jalur, "utf8");
  const pola = /import\s+(type\s+)?\{([^}]*)\}\s+from\s+["']([^"']+)["']/g;
  let m;
  while ((m = pola.exec(isi))) {
    if (m[1]) continue; // `import type` tidak membawa kode ke bundel
    const target = selesaikan(m[3], jalur);
    if (!target || !klien.has(target)) continue;
    const nilai = m[2]
      .split(",")
      .map((n) => n.trim())
      .filter((n) => n && !n.startsWith("type "))
      // Komponen dirender sebagai JSX oleh server: sah. Fungsi bantu: tidak.
      .filter((n) => !/^[A-Z]/.test(n));
    if (nilai.length) {
      pelanggaran.push({
        berkas: relative(AKAR, jalur),
        dari: m[3],
        nama: nilai.join(", "),
      });
    }
  }
}

if (pelanggaran.length) {
  console.error("✖ Modul server memakai nilai dari modul klien:\n");
  for (const p of pelanggaran) {
    console.error(`  ${p.berkas}`);
    console.error(`    import { ${p.nama} } from "${p.dari}"`);
  }
  console.error(
    "\nPindahkan fungsi tersebut ke lib/ (tanpa \"use client\"), lalu re-ekspor dari komponen bila masih dipakai di klien."
  );
  process.exit(1);
}

console.log("✔ Batas server/klien aman: tidak ada fungsi klien yang dipanggil dari server.");
