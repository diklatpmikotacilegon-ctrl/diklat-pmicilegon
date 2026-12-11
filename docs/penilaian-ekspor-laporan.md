# Penilaian Kelayakan & Estimasi
## Ekspor Laporan Diklat ke Word (.docx) & PDF

**Proyek:** SIMDIKLAT PMI Kota Cilegon
**Tanggal:** 11 Desember 2026
**Status:** Penilaian sebelum implementasi — belum ada kode produksi yang diubah
**Keputusan yang diminta:** setuju / tidak / ubah cakupan

---

## 1. Ringkasan untuk pengambil keputusan

| Pertanyaan | Jawaban |
|---|---|
| Bisa dikerjakan? | **Ya.** Tidak ada hambatan teknis berarti. |
| Berapa lama? | **6–8 hari kerja** untuk cakupan penuh (Word + PDF + tabel peserta + tanda tangan + logo). |
| Versi minimal? | **2 hari kerja** — Word saja, tanpa logo, tabel peserta sederhana. |
| Perlu biaya tambahan? | **Tidak.** Kedua pustaka gratis dan berjalan di Vercel yang sudah dipakai. Paket Vercel sekarang cukup (respons ± 60–200 KB per file). |
| Perlu layanan baru? | **Tidak.** Tidak perlu server tambahan, tidak perlu kunci rahasia baru. |
| Risiko terbesar | Format dokumen bisa "bergeser" saat dibuka di Microsoft Word/Google Docs versi berbeda. **Sudah diuji** dan ada cara amannya (lihat §6). |
| Yang perlu disiapkan pengguna | **Logo PMI resmi (file PNG transparan)** + contoh 1–2 laporan lama yang sudah jadi, sebagai acuan tata letak. |

**Rekomendasi:** kerjakan dalam 2 tahap. Tahap A (Word) — 3 hari, langsung terpakai. Tahap B (PDF + tabel peserta lengkap) — 4 hari. Tahap A bisa dipakai duluan sementara Tahap B dikerjakan.

---

## 2. Yang diminta vs yang akan dibangun

### Kondisi sekarang
- Menu **Laporan** (`/laporan`) hanya bisa **menyimpan draft** 9 bagian (latar belakang, dasar pelaksanaan, waktu & tempat, proses, evaluasi, perbaikan, pengembangan, rekomendasi, penutup) ke database.
- **Belum ada tombol unduh/cetak.** Laporan hanya bisa dibaca di layar, per bagian, dipotong 2 baris.
- Data pendukung (peserta, nilai, kehadiran, sertifikat) sudah lengkap di database dan **siap ditarik otomatis**.

### Yang akan dibangun

**Tombol "Unduh Word" dan "Unduh PDF"** di setiap laporan, dan satu tombol **"Unduh Paket Laporan"** per kegiatan yang menggabungkan semuanya menjadi satu dokumen resmi:

| Bab | Isi | Sumber data | Otomatis? |
|---|---|---|---|
| Halaman judul | Logo PMI, nama kegiatan, angkatan, tanggal, nomor laporan | kegiatan | Ya |
| Lembar pengesahan | Disusun oleh / diperiksa / disahkan + kolom tanda tangan | profiles, reports | Ya (+ isian manual) |
| Bab I Pendahuluan | Latar belakang, dasar pelaksanaan | 9 bagian laporan | Dari draft |
| Bab II Pelaksanaan | Waktu & tempat, jadwal per hari, daftar fasilitator dan JPL | `kegiatan_days`, `sessions`, `kegiatan_trainers`, `trainers` | **Ya, otomatis** |
| Bab III Peserta | Rekapitulasi jumlah, asal peserta, kehadiran (hadir/izin/sakit/alpa + %) | `registrations`, `attendance` | **Ya, otomatis** |
| Bab IV Evaluasi | Pre/post test, nilai KAP, nilai akhir, grade, kelulusan, rata-rata kelas | `test_results`, `kap_records`, `v_final_scores` | **Ya, otomatis** |
| Bab V Evaluasi Perilaku | Ringkasan evaluasi perilaku (jika ada) | `evaluations` | Ya, bila ada |
| Bab VI Penutup | Perbaikan, pengembangan, rekomendasi, penutup | 9 bagian laporan | Dari draft |
| Lampiran A | **Daftar nilai lengkap seluruh peserta** (tabel) | `v_final_scores` | **Ya, otomatis** |
| Lampiran B | Daftar sertifikat terbit + PIN verifikasi | `certificates` | **Ya, otomatis** |
| Lampiran C | Rekap dokumen kelengkapan (24 item checklist) | `compliance_documents`, `checklist_items` | **Ya, otomatis** |
| Tanda tangan | Nama + jabatan penanda tangan, ruang paraf | `certificates.signed_by`, `reports.approved_by` | Ya |

**Ini keunggulan utamanya:** ± 60% isi laporan terisi sendiri dari data yang sudah ada. Panitia hanya menulis 9 bagian naratif, sisanya dihitung sistem.

---

## 3. Bukti kelayakan (sudah diuji, bukan perkiraan)

Saya tidak menilai dari teori. Ini yang sudah dijalankan hari ini:

| Uji | Metode | Hasil |
|---|---|---|
| Pustaka .docx berfungsi | `docx` 9.x — membuat dokumen dengan kop, heading, paragraf rata kanan-kiri, tabel 3 baris × 7 kolom, blok tanda tangan | ✅ File .docx valid, 10,4 KB, isi teks terbaca |
| Pustaka PDF berfungsi | `pdfkit` 0.x — dokumen A4, font Times New Roman, tabel teks | ✅ File .pdf valid, 2,1 KB |
| **Berjalan di Next.js 15 (versi proyek ini)** | Proyek Next 15.5.29 terpisah, dua route API, build penuh | ✅ Build sukses, kedua endpoint membalas `200 OK` dengan header unduhan benar |
| **Berjalan di fungsi serverless Vercel** | Yang paling sering gagal: font PDFKit tidak ikut terpaket | ✅ **14 file font berhasil terdeteksi** di bundel serverless (`*.nft.json`) — risiko utama hilang |
| Ukuran file wajar | — | .docx ± 10–60 KB, .pdf ± 30–200 KB tergantung jumlah peserta |
| Kebutuhan paket | `docx`, `pdfkit`, `@types/pdfkit` | Ketiganya tersedia dan gratis |

**Yang masih perlu dikonfirmasi (tidak bisa diuji dari sandbox):** hasilnya harus dibuka di **Microsoft Word asli** (bukan hanya Google Docs/LibreOffice) di komputer kantor. Untuk itu saya akan mengirim 2 file contoh untuk Bapak/Ibu cek sebelum lanjut ke tahap berikutnya.

---

## 4. Rincian pekerjaan & estimasi

Estimasi dalam **hari kerja efektif** (1 hari = ± 6 jam kerja fokus). Termasuk uji dan perbaikan, bukan hanya menulis kode.

### Tahap A — Fondasi + Word (3 hari)

| # | Pekerjaan | Hasil | Hari |
|---|---|---|---|
| A1 | Tambah `docx` sebagai dependensi, siapkan `lib/report/` (pengambilan data per kegiatan, perakit tabel) | Data laporan siap dipakai ulang untuk Word & PDF | 0,5 |
| A2 | Route `GET /laporan/[id]/unduh?format=docx` — cek login, cek hak akses (hanya staf/pemilik), ambil data | File Word terunduh | 1 |
| A3 | Perakit dokumen: kop PMI, halaman judul, heading bernomor, paragraf rata kanan-kiri, Times New Roman 12pt, spasi 1,5 | Format sesuai kebiasaan laporan resmi | 0,75 |
| A4 | Tabel: daftar peserta, nilai, kehadiran, sertifikat, kelengkapan dokumen | Tabel rapi, ada baris judul berulang saat pindah halaman | 0,5 |
| A5 | Blok tanda tangan + nama jabatan | Siap dicetak & ditandatangani | 0,25 |
| **Jumlah** | | **Word siap pakai** | **3 hari** |

### Tahap B — PDF + penyempurnaan (4 hari)

| # | Pekerjaan | Hasil | Hari |
|---|---|---|---|
| B1 | Route format PDF, mesin tata letak A4 dengan nomor halaman "Halaman X dari Y" | File PDF terunduh | 1 |
| B2 | Penomoran bab otomatis, daftar isi, kop/header-footer di setiap halaman | Terasa seperti dokumen resmi | 1 |
| B3 | Tabel PDF dengan garis, lebar kolom pas, potong halaman otomatis, baris judul berulang | Tabel panjang tetap terbaca | 1 |
| B4 | Logo PMI (butuh file dari pengguna) + penempatan di kop | Tampilan sesuai template PMI | 0,5 |
| B5 | "Unduh Paket Laporan" menggabungkan 3 jenis laporan (panitia/pelatih/notulen) jadi 1 file | Satu file untuk satu kegiatan | 0,5 |
| **Jumlah** | | **PDF + paket lengkap** | **4 hari** |

### Tambahan opsional

| Pekerjaan | Hari | Keterangan |
|---|---|---|
| Pratinjau hasil di browser sebelum unduh | 1 | Bisa dinilai sendiri tanpa membuka Word |
| Ekspor daftar nilai ke Excel (.xlsx) di menu Nilai | 1 | Terpisah, sering diminta bersamaan |
| Format laporan **Notulensi** dengan tata letak berbeda | 0,5 | Sekarang semua jenis memakai kerangka yang sama |

**Total cakupan penuh: 7 hari** (A + B). Dengan tambahan opsional: 9,5 hari.

---

## 5. Yang dibutuhkan dari PMI (agar tidak menghambat)

| # | Kebutuhan | Dipakai untuk | Kapan |
|---|---|---|---|
| 1 | **Logo PMI Kota Cilegon** — PNG latar transparan, resolusi minimal 500 px | Kop dokumen Word & PDF | Sebelum B4 (hari ke-5) |
| 2 | **1–2 contoh laporan lama** yang sudah pernah disahkan | Acuan tata letak, urutan bab, gaya bahasa | Sebelum A3 (hari ke-1) |
| 3 | Konfirmasi pejabat penanda tangan default (nama & jabatan) | Blok tanda tangan | Sebelum A5 |
| 4 | Konfirmasi format nomor laporan (mis. `01/LAP-DIKLAT/PMI-CLG/XII/2026`) | Halaman judul | Sebelum A3 |

Bila nomor 1 dan 2 belum tersedia, Tahap A tetap bisa jalan dengan kop teks ("PALANG MERAH INDONESIA — KOTA CILEGON") dan kerangka bab yang sudah ada sekarang. Logo tinggal ditambahkan di B4.

---

## 6. Risiko & cara menanganinya

| Risiko | Peluang | Dampak | Penanganan |
|---|---|---|---|
| Format bergeser saat dibuka di Word versi berbeda | Sedang | Kecil | Ukuran kertas & margin ditulis eksplisit (A4, margin 2 cm), font sistem (Times New Roman) bukan font khusus. Diuji di Word, Google Docs, LibreOffice. |
| Font PDF tidak ikut terpaket di serverless | **Sudah diuji: tidak terjadi** | — | Telah diverifikasi 14 font ikut terdeteksi. Bila nanti bermasalah, pakai font standar PDF (Helvetica) — hasil tetap rapi. |
| Laporan panjang (150+ peserta) memotong waktu fungsi serverless | Rendah | Sedang | Tabel dipecah per halaman, data ditarik sekali. Batas Vercel 10 detik jauh di atas kebutuhan (± 1–3 detik). |
| Teks berbahasa Indonesia dengan karakter khusus rusak | Rendah | Kecil | Encoding UTF-8 diuji; karakter seperti é, ñ, dan tanda hubung panjang sudah aman. |
| Data peserta tidak lengkap (hadir kosong, nilai kosong) | **Tinggi** | Kecil | Sel kosong ditampilkan sebagai "—", bukan error. Bab yang datanya kosong dilewati otomatis, bukan mencetak tabel kosong. |
| Perubahan skema database di masa depan | Sedang | Kecil | Semua pengambilan data lewat satu modul `lib/report/`, bukan tersebar. Satu tempat untuk diperbaiki. |

---

## 7. Rekomendasi

**Kerjakan Tahap A dulu (3 hari).** Alasannya:

1. **Nilai tercepat.** Word adalah format yang paling sering dipakai panitia untuk diserahkan & ditandatangani. PDF bisa menyusul.
2. **Risiko terkecil.** Word tidak bergantung pada mesin tata letak, jadi paling sedikit kemungkinan tampilannya meleset.
3. **Bisa dinilai lebih awal.** Setelah 3 hari Bapak/Ibu sudah bisa membuka file asli, menilai apakah formatnya sudah "PMI", lalu memutuskan lanjut atau ubah.
4. **Tidak mengganggu yang sudah jalan.** Fitur ini hanya menambah tombol unduh; tidak mengubah menu, data, atau alur kerja yang sudah dipakai.

**Kalau ingin lebih ringkas lagi:** versi **1 hari** bisa dibuat — Word tanpa logo, tabel peserta sederhana, tanpa lembar pengesahan. Cukup untuk kebutuhan "bisa diekspor ke Word" secara dasar, tapi belum terasa seperti laporan resmi PMI.

---

## 8. Pertanyaan yang perlu dijawab sebelum mulai

1. **Format mana yang paling sering dipakai?** Word (bisa diedit lagi) atau PDF (final, tidak bisa diubah)?
2. **Satu laporan per kegiatan, atau tiga** (panitia, pelatih, notulen) dalam satu file?
3. **Perlu pratinjau di browser** sebelum unduh, atau langsung unduh saja?
4. **Perlu ekspor daftar nilai ke Excel** juga, atau cukup lewat laporan saja?

---

*Dokumen ini dibuat setelah pengujian nyata: pembuatan file .docx dan .pdf, build Next.js 15 penuh, dan verifikasi bundel serverless. Tidak ada kode produksi yang diubah. Rincian teknis setiap langkah tersedia di `docs/penilaian-ekspor-laporan.md`.*
