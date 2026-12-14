# SIMDIKLAT — Sistem Manajemen Diklat PMI Kota Cilegon

Aplikasi manajemen Pendidikan dan Pelatihan (Diklat) untuk Palang Merah Indonesia
Kota Cilegon. Dibangun dari hasil kajian menyeluruh atas dokumen Google Drive
Diklat PMI (kerangka acuan, kurikulum, instrumen penilaian, register sertifikat,
dan laporan pelaksanaan).

## Ringkasan modul

| Modul | Cakupan |
| --- | --- |
| Dasbor | Statistik kegiatan, kelulusan, distribusi grade, kesiapan dokumen |
| Kegiatan Diklat | Perencanaan → pendaftaran → seleksi → pelaksanaan → penilaian → sertifikasi |
| Peserta & Seleksi | Verifikasi berkas, wawancara 5 aspek, kesehatan, fisik, keputusan akhir |
| Kurikulum | Katalog Diklat + 19 unit kompetensi KSR (70 JPL) |
| Pelatih | Basis data pelatih, keahlian, penugasan, JPL mengajar |
| Rekap KAP | Nilai harian Pengetahuan/Sikap/Keterampilan, tabulasi & ekspor CSV |
| Evaluasi | Evaluasi harian peserta (5 item), fasilitator (13 indikator), evaluasi akhir (10 item) |
| Sertifikat & Register | PIN, nomor sertifikat, pengajuan register Provinsi/Pusat |
| Kelengkapan Dokumen | 24 dokumen wajib register dengan status unggah/verifikasi |
| Verifikasi | Alur berjenjang Kota → Provinsi Banten → Badiklat Pusat |
| Laporan | Draft laporan panitia/pelatih/notulensi sesuai kerangka resmi + unduh Word (.docx) |
| Pengguna & Peran | 6 peran dengan matriks hak akses |
| Publik | Cek sertifikat berdasarkan PIN (`/cek-sertifikat`) + API |

## Aturan penilaian

- **Nilai Akhir = 0,4 × Pengetahuan + 0,2 × Sikap + 0,4 × Keterampilan**
- Ambang kelulusan mengikuti kolom `sk_percentage` pada jenis Diklat
  (Diklat Dasar KSR: **76,57**).
- Grade: A ≥ 85, B ≥ 75, C ≥ 65, D ≥ 55, E < 55.
- Skala evaluasi 1–4: 3,1–4,0 Sangat Baik · 2,1–3,0 Baik · 1,1–2,0 Cukup · 0–1,0 Buruk.

## Peran pengguna

| Peran | Wewenang utama |
| --- | --- |
| `super_admin` | Seluruh akses termasuk pengaturan peran |
| `admin` | Kelola kegiatan, peserta, nilai, sertifikat, dokumen |
| `provinsi` | Verifikasi register tingkat PMI Provinsi Banten |
| `pusat` | Verifikasi register tingkat Badiklat PMI Pusat |
| `pelatih` | Input KAP, evaluasi, laporan pelatih |
| `peserta` | Lihat nilai, kehadiran, dan sertifikat sendiri |

## Tumpukan teknologi

- Next.js 15 (App Router, Server Actions, Server Components) · React 19 · TypeScript
- Tailwind CSS 3 dengan tema PMI (merah `#c73030`)
- Supabase (PostgreSQL 17, Auth, Row Level Security, RPC)
- Deploy: Vercel

## Struktur basis data

- `supabase/migrations/0001_schema.sql` — 32 tabel inti (organisasi, unit, profil,
  Diklat, kurikulum, kegiatan, sesi, pendaftaran, seleksi, kehadiran, bank soal,
  tes, KAP, sikap, simulasi, nilai akhir, evaluasi, sertifikat, checklist,
  dokumen, register, surat, laporan, anggaran, pengumuman, audit).
- `supabase/migrations/0002_rls_views_rpc.sql` — RLS 32 tabel, view
  `v_final_scores`/`v_profiles`, RPC `compute_final_scores` &
  `dashboard_stats`, trigger profil otomatis.
- `supabase/migrations/0003_seed.sql` — data awal: organisasi, unit, 4 jenis
  Diklat, 19 unit kompetensi KSR, 6 pelatih, 24 checklist, 29 pertanyaan
  evaluasi, bank soal benar–salah, 3 kegiatan contoh, 16 peserta, nilai KAP.
- `supabase/migrations/0004_public_verify_rpc.sql` — fungsi `verify_certificate(pin)`
  SECURITY DEFINER untuk halaman publik `/cek-sertifikat` (hanya field publik).
- `supabase/migrations/0005_security_invoker_views.sql` — hardening view:
  `security_invoker = true` pada `v_final_scores` dan `v_profiles`.
- `supabase/migrations/0006_storage_notifications.sql` — bucket privat
  `dokumen-register` (20 MB/berkas, policy staf), tabel `notifications`
  (personal atau per peran) + fungsi `notify_user`, kolom `file_mime`/`file_size`
  pada `compliance_documents`.

## Menjalankan secara lokal

```bash
npm install
cp .env.example .env.local   # isi kredensial Supabase
npm run dev
```

`.env.local` membutuhkan:

```
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
```

## Akun demo (lingkungan review)

| Peran | Email | Kata sandi |
| --- | --- | --- |
| Administrator | `admin@diklatpmi.test` | `Simdiklat2026!` |
| Pelatih | `pelatih@diklatpmi.test` | `Simdiklat2026!` |
| Peserta | `relawan@diklatpmi.test` | `Simdiklat2026!` |
| Operator unit (KSR Unival) | `operator.unival@diklatpmi.test` | `Simdiklat2026!` |

> Ganti kata sandi akun demo sebelum produksi.

**Akun operator.** Peran `operator` hanya melihat dan mengelola kegiatan unit
penyelenggaranya sendiri, dan hanya kegiatan yang ia buat (`created_by`).
Admin dapat membuat akun operator dari halaman `/pengguna` → *Buat akun
operator*; akun baru harus lebih dulu ada di Supabase Authentication.
Bila butuh operator kedua untuk unit yang sama, sampaikan dulu kebijakan
kepemilikan yang diinginkan (lihat `REKOMENDASI-REVISI.md` butir B1).

## Fitur v1.1

- **Unggah dokumen register** — halaman `/dokumen` kini punya tombol unggah per
  item checklist. Berkas disimpan di bucket privat `dokumen-register`
  (path `{kegiatan_id}/{kode}/{timestamp}-{slug}.{ext}`), unduhan memakai signed
  URL 15 menit, dan status otomatis menjadi `uploaded`.
- **Notifikasi in-app** — lonceng di topbar + halaman `/notifikasi`. Notifikasi
  dikirim otomatis saat status pendaftaran berubah, dokumen diverifikasi,
  register diajukan/disetujui, dan sertifikat terbit. Penerima bisa personal
  (`recipient_id`) atau per peran (`role_audience`).
- **QR verifikasi & cetak sertifikat** — `/sertifikat/cetak/[id]` menampilkan
  lembar sertifikat A4 landscape siap cetak/PDF dengan QR yang menuju
  `/cek-sertifikat?pin=…`. Staf bisa membuka semua sertifikat; peserta hanya
  sertifikat miliknya.
- **Ekspor laporan ke Word (.docx)** — setiap laporan di `/laporan` punya tombol
  **Unduh Word** (`GET /api/laporan/[id]/docx`). Dokumen mengikuti tata letak
  laporan resmi PMI: A4, Times New Roman 12pt, spasi 1,5, kop berwarna, nomor
  halaman "Halaman X dari Y", daftar isi otomatis, dan blok tanda tangan.

  Sekitar 60% isi terisi otomatis dari database: identitas kegiatan, jadwal &
  JPL per sesi, daftar fasilitator, rekap kehadiran, rekap asal peserta, nilai
  KAP & nilai akhir, ringkasan kelulusan, daftar sertifikat + PIN, serta 24 item
  kelengkapan dokumen. Panitia hanya menulis 9 bagian naratif.

  Jenis **notulen** otomatis lebih ringkas (tanpa tabel nilai lengkap dan tanpa
  lampiran). Data kosong ditampilkan sebagai "—", bukan error.

  Batasan: hanya staf (admin/pelatih) yang dapat mengunduh, karena dokumen
  memuat nilai dan data pribadi peserta.

  Rincian estimasi & keputusan cakupan: `docs/penilaian-ekspor-laporan.md`.

## Deploy

- Produksi: https://simdiklat-pmi-cilegon.vercel.app
- Vercel hanya membutuhkan `NEXT_PUBLIC_SUPABASE_URL` dan
  `NEXT_PUBLIC_SUPABASE_ANON_KEY`. **Service-role key tidak dipasang di Vercel**;
  semua akses istimewa dilakukan lewat RPC `SECURITY DEFINER` atau RLS.

## Verifikasi publik sertifikat

- Halaman: `/cek-sertifikat?pin=PIN-KSR26-0002`
- API: `GET /api/public/certificate?pin=PIN-KSR26-0002`

## Lisensi & atribusi

Dibuat untuk PMI Kota Cilegon. Konten kurikulum, instrumen evaluasi, dan daftar
dokumen mengikuti standar Diklat PMI (Badan Diklat PMI Pusat).
