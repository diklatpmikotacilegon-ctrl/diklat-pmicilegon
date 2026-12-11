# Ekspor Laporan Word (.docx) — Catatan Teknis

Dokumen ini mencatat **apa yang dibangun**, **mengapa begitu**, dan **apa yang masih
terbuka**. Bukan untuk pengguna akhir — untuk pengembang berikutnya.

Estimasi & keputusan cakupan ada di `penilaian-ekspor-laporan.md`.

---

## 1. Cakupan yang dibangun (Tahap A)

| Yang diminta | Yang dikerjakan |
|---|---|
| Word & PDF sama penting | **Word dulu** (Tahap A). PDF = Tahap B, belum dikerjakan. |
| Tiga file terpisah | **Satu file per laporan** — sudah sesuai. Satu kegiatan bisa punya 3 laporan (panitia/pelatih/notulen), masing-masing diunduh sendiri. |

## 2. Arsitektur

```
app/api/laporan/[id]/docx/route.ts   ← cek sesi + peran staf, kirim file
        │
        ├── lib/report/data.ts       ← ambil & rakit data (satu tempat)
        └── lib/report/docx.ts       ← rakit dokumen (murni fungsi, tanpa I/O)
```

**Aturan yang dijaga:**

- `data.ts` satu-satunya tempat yang tahu nama tabel/kolom. Perubahan skema cukup
  diperbaiki di sini.
- `docx.ts` **fungsi murni**: masuk `ReportBundle`, keluar `Buffer`. Tidak ada
  panggilan database, tidak ada `fetch`. Ini yang membuatnya bisa diuji dengan
  `tsx` tanpa server.
- Route hanya melakukan tiga hal: autentikasi, otorisasi, kirim.

## 3. Struktur dokumen yang dihasilkan

| Bagian | Sumber data | Otomatis? |
|---|---|---|
| Halaman judul | kegiatan + report | ✅ |
| Lembar pengesahan (9 baris identitas) | kegiatan + summary | ✅ |
| Daftar isi | heading Word (field TOC) | ✅ di Word |
| Bab I Pendahuluan (latar belakang, dasar) | `reports.sections` | ditulis panitia |
| Bab II Pelaksanaan (waktu, jadwal, fasilitator, proses) | `sessions`, `kegiatan_trainers`, `trainers` | ✅ |
| Bab III Peserta (kehadiran, asal) | `registrations`, `attendance` | ✅ |
| Bab IV Evaluasi (ringkasan, nilai, narasi) | `v_final_scores`, `reports.sections` | ✅ + narasi |
| Bab V Penutup (perbaikan→penutup) | `reports.sections` | ditulis panitia |
| Lampiran A Sertifikat | `certificates` | ✅ |
| Lampiran B Kelengkapan dokumen | `checklist_items`, `compliance_documents` | ✅ |
| Blok tanda tangan | `profiles` via `prepared_by`/`approved_by` | ✅ bila terisi |

**Notulen** lebih ringkas: tanpa tabel nilai lengkap (Bab IV B) dan tanpa kedua
lampiran. Alasannya: notulen mencatat jalannya rapat, bukan hasil penilaian.
Ringkasan evaluasi tetap ada.

## 4. Keputusan teknis & alasannya

| Keputusan | Alasan |
|---|---|
| `docx` 9.16.2 (bukan docxtemplater) | Tidak butuh file template `.docx` terpisah; format ditulis sebagai kode sehingga bisa di-review lewat diff. |
| `serverExternalPackages` **tidak** dipakai | Diuji: `docx` ter-bundle inline (~265 KB) dan lolos build. Tidak perlu pengecualian. |
| `features.updateFields: true` | Word otomatis memperbarui daftar isi saat file dibuka. Tanpa ini, daftar isi kosong sampai pengguna menekan F9. |
| Font Times New Roman (bukan font kustom) | Font sistem — tidak perlu di-embed, tidak ada risiko lisensi, dan pasti ada di komputer kantor. |
| Margin: atas/bawah 2 cm, kiri 2,5 cm, kanan 2 cm | Kebiasaan penjatahan laporan Indonesia (ruang jilid di kiri). |
| Tabel memakai `WidthType.PERCENTAGE` | Lebar kolom tetap proporsional walau kertasnya beda. |
| `tableHeader: true` | Baris judul tabel berulang otomatis saat tabel pindah halaman. |
| Spasi 1,5 (`line: 360`) | Standar laporan dinas. |

## 5. Batasan yang diketahui (jujur)

1. **Foto/logo PMI belum ada.** Kop saat ini teks tebal + garis merah. Logo PNG
   dari PMI tinggal ditambahkan di `lib/report/docx.ts` (lihat §6).
2. **Daftar isi butuh Word.** Di Google Docs/LibreOffice, field TOC mungkin
   tidak terisi otomatis — perlu "Update index".
3. **Belum ada pratinjau di browser.** Unduh langsung. Pratinjau = 1 hari kerja
   tambahan (lihat `penilaian-ekspor-laporan.md` §4 opsional).
4. **Nomor halaman "Halaman X dari Y"** memakai field `NUMPAGES` — akurat setelah
   Word melakukan refresh field (otomatis saat dibuka).
5. **Belum bisa mengubah isi laporan dari halaman daftar.** Hanya "Buat laporan"
   (insert). Untuk memperbaiki typo, saat ini harus lewat database. Ini celah
   yang layak ditutup berikutnya (~0,5 hari).
6. **`approved_by` selalu kosong.** Belum ada alur persetujuan laporan, jadi
   nama "Mengetahui" di lembar pengesahan tampil sebagai titik-titik sampai
   alur itu dibuat. `prepared_by` sudah benar (diisi `saveReport`).

## 6. Cara menambahkan logo (½ hari)

1. Simpan berkas ke `public/logo-pmi.png` (PNG latar transparan, ≥ 500 px).
2. Di `lib/report/docx.ts`, impor `ImageRun` dari `docx`, baca berkas dengan
   `fs.readFileSync(path.join(process.cwd(), "public/logo-pmi.png"))`.
3. Bungkus dalam `Paragraph` dengan `alignment: CENTER` di blok halaman judul.
4. **Penting untuk Vercel:** `public/` ikut ter-deploy, tapi pastikan file
   dibaca lewat `process.cwd()` dan bukan path relatif terhadap modul.

## 7. Celah yang ditemukan saat pengujian — **sudah ditutup**

| # | Temuan | Status |
|---|---|---|
| 1 | `approved_by` tidak pernah terisi | **Selesai** — aksi `approveReport` mengisi `approved_by` saat laporan disahkan admin. |
| 2 | Belum ada fungsi ubah/hapus laporan | **Selesai** — `saveReport` menerima `id` (mode sunting) dan `deleteReport` menghapus draft. |
| 3 | `reports.status` tidak bisa berubah dari UI | **Selesai** — tombol Ajukan (`submitReport`) → Sahkan (`approveReport`), dengan audit log + notifikasi. |
| 4 | Form laporan selalu memakai kegiatan pertama | **Selesai** — ada pemilih kegiatan di dalam form. |

**Aturan yang kini dijaga:**

- Hanya **draft** yang bisa disunting atau dihapus. Laporan `submitted`/`approved`
  dikunci agar jejak persetujuan tetap sah.
- Pengesahan hanya boleh dilakukan **admin**; pengajuan boleh oleh staf apa pun.
- Setiap perubahan status menulis `audit_logs` dan mengirim notifikasi ke pihak
  terkait (pengaju diberi tahu saat laporannya disahkan).

**Catatan:** `prepared_by` sudah diisi otomatis oleh `saveReport`, jadi nama
penyusun muncul benar di lembar pengesahan.

## 8. Cara menguji ulang

```bash
# 1. tipe & build
npx tsc --noEmit && npm run build

# 2. uji perakit tanpa server (fungsi murni)
npx tsx skrip-uji.mts   # lihat contoh di riwayat commit 8db8b42

# 3. uji end-to-end
npm run start &
curl -i http://localhost:3000/api/laporan/<id>/docx
# tanpa cookie → 307 ke /login (middleware)
# dengan sesi staf → 200 + application/vnd.openxmlformats-...
```

**Kasus yang sudah diuji dan hasilnya:**

| Kasus | Hasil |
|---|---|
| Data lengkap 16 peserta | 21,8 KB, 9 tabel, semua bab muncul |
| Notulen | 18,7 KB, 6 tabel, tanpa lampiran & rekap nilai |
| Semua data kosong | 14,9 KB, 6 placeholder "— … —", tidak error |
| 120 peserta + 40 sesi | 32,9 KB, **333 ms**, XML valid |
| Karakter khusus (é, ñ, Ø, ², —, ") | Utuh |
| Multi-baris dalam satu sel | Tetap terpisah |
| `batch` sudah mengandung kata "Angkatan" | Tidak lagi dobel |
| Tanpa cookie | 307 → `/login` |
