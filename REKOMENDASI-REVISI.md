# Rekomendasi Lanjutan SIMDIKLAT — untuk Direview

Disusun menyertai 9 poin revisi yang sudah dikerjakan (commit `7fa60c7`).
**Tidak satu pun di bawah ini diimplementasikan.** Semuanya usulan; silakan
pilih yang disetujui, dicoret, atau ditunda.

Cara membaca: setiap butir memuat *(alasan)*, *(dampak bila dikerjakan)*, dan
*(ukuran keberhasilan)* — supaya keputusan bisa diambil tanpa membuka kode.

> **Pembaruan 2026-12-11.** Migrasi `0016` **sudah diterapkan ke basis data
> produksi** (A1 selesai). Lihat bagian *Catatan pelaksanaan migrasi live*
> di bawah untuk bukti pemeriksaannya. Butir A2–A4, B1–B4, dan C tetap
> berupa usulan dan belum dikerjakan.

---

## Ringkasan yang sudah beres (konteks)

| Revisi | Status | Bukti uji |
|---|---|---|
| 1. CRUD peserta lama | Selesai — Ubah/Hapus per baris di `/peserta` + dialog Tambah | 5 uji aksi + render halaman |
| 2. Tambah kegiatan gagal | Selesai — penyebabnya unit tidak ada; kini bisa buat penyelenggara baru di form | 4 uji aksi + 8 uji DB |
| 3. Hapus nominal anggaran | Selesai — UI & aksi bersih | tsc/build |
| 4. CRUD daftar tugas | Selesai — Ubah ditambahkan (tautan lama tetap) | 5 uji aksi |
| 5. Operator per unit | Selesai — peran, akun, policy DB (live), penyaringan UI | 14 uji DB + 6 uji aksi + 8 uji live |
| 6. CRUD pelatih | Selesai — hapus hanya bila tanpa penugasan | 4 uji aksi |
| 7. Dashboard ber-CRUD | Selesai — setiap kartu menautkan ke halaman kelola | render per peran |
| 8. Uji korelasi | Selesai — 42 pemeriksaan otomatis + build | lihat lampiran |
| 9. Rekomendasi | Dokumen ini | — |

---

## A. Prioritas tinggi (disarankan segera)

### A1. Terapkan migrasi `0016` ke basis data produksi, lalu buat 1 operator uji
**Status: SELESAI 2026-12-11.** Dirinci di bagian *Catatan pelaksanaan migrasi
live* di bawah. Teks asli dipertahankan sebagai catatan alasan.

**Alasan.** Peran `operator` belum ada di database live (`profiles_role_check`
masih menolak). Selama migrasi belum dijalankan, tombol "Buat akun operator"
akan gagal dengan pesan constraint — bukan bug kode, tetapi membingungkan.
**Dampak.** ±2 menit: jalankan satu berkas SQL di Supabase SQL Editor, lalu
buat satu akun operator untuk satu unit, login, dan pastikan hanya kegiatan
unit itu yang terlihat.
**Ukuran keberhasilan.** Login operator → menu hanya Dasbor, Kegiatan,
Kurikulum, Profil; angka dashboard hanya kegiatan miliknya; membuka kegiatan
unit lain → 404.

### A2. Unit penyelenggara perlu halaman pengelolaan sendiri
**Alasan.** Saat ini unit bisa dibuat dari form kegiatan (cukup untuk
memulai), tetapi belum bisa diubah namanya, dinonaktifkan, atau dilihat
daftarnya. Bila salah ketik nama unit, admin harus mengandalkan SQL.
**Usulan.** Halaman `/unit` (admin) berisi daftar unit + jumlah kegiatan,
tombol ubah/nonaktif, dan penanda operator yang terhubung.
**Dampak.** 1 halaman + 1 aksi CRUD (±150 baris). Tidak ada migrasi baru.
**Ukuran keberhasilan.** Nama unit bisa diperbaiki tanpa SQL; unit nonaktif
tidak muncul di form kegiatan baru.

### A3. Ambang "Gagal" otomatis + pengingat kegiatan menggantung
**Alasan.** Status `failed` sekarang hanya diisi manual. Kegiatan yang lewat
tanggal selesai tetapi masih `ongoing` akan terus dihitung "aktif" di
dashboard sehingga angka tidak mencerminkan kenyataan.
**Usulan.** Tugas cron harian (sudah ada `CRON_SECRET` + jadwal `0 17 * * *`)
yang mengirim notifikasi ke admin/operator: "Kegiatan X lewat 7 hari dari
tanggal selesai, status masih Pelaksanaan". Tidak mengubah status otomatis —
keputusan tetap di manusia.
**Dampak.** 1 fungsi cron + 1 template notifikasi (±60 baris).
**Ukuran keberhasilan.** Tidak ada kegiatan berstatus aktif yang tanggal
selesainya lebih dari 14 hari lalu tanpa alasan tercatat.

### A4. Notifikasi ke operator saat kegiatannya berubah
**Alasan.** Admin bisa mengubah/menghapus kegiatan milik operator, tetapi
operator tidak diberi tahu — ia baru tahu saat membuka aplikasi.
**Usulan.** Panggil `notify()` (sudah ada) pada `updateKegiatan`,
`hapusKegiatan`, dan `ubahStatusKegiatan` bila pelakunya bukan pemilik.
**Dampak.** ±20 baris, tanpa migrasi (role_audience `operator` sudah diterima).
**Ukuran keberhasilan.** Operator menerima notifikasi berisi nama kegiatan dan
apa yang berubah.

---

## B. Prioritas sedang

### B1. Pemisahan "operator pembuat" vs "operator unit"
**Alasan.** Saat ini operator hanya mengelola kegiatan **yang ia buat**. Bila
satu unit punya dua operator, operator B tidak bisa menyunting kegiatan
operator A — bisa menjadi ganjalan saat operator A cuti.
**Pilihan yang perlu diputuskan:**
- **(i) Tetap** seperti sekarang (paling aman, jejak kepemilikan jelas);
- **(ii) Longgarkan ke seluruh unit** (semua operator unit saling mengelola);
- **(iii) Peran ketiga** `operator_unit` (kelola semua unit) vs `operator`
  (hanya miliknya).
**Dampak.** (ii)/(iii) = ubah satu fungsi `can_manage_kegiatan` + policy, ±30
baris, tetapi mengubah arti "kegiatan milik saya" di seluruh UI.
**Ukuran keberhasilan.** Tercatat eksplisit di matriks hak akses halaman
Pengguna.

### B2. Laporan/rekap per unit penyelenggara
**Alasan.** Setelah unit dan operator ada, pertanyaan pertama pengurus adalah
"unit mana yang paling banyak menyelenggarakan Diklat dan bagaimana hasilnya".
Laporan sekarang masih per kegiatan.
**Usulan.** Halaman `/laporan` atau `/unit` menampilkan tabel per unit: jumlah
kegiatan, peserta diterima, rerata nilai akhir, persentase lulus, 12 bulan
terakhir. Bisa masuk ke berkas Excel yang sudah ada (`lib/laporan/xlsx.ts`).
**Dampak.** ±1 query agregat + 1 lembar Excel (±120 baris).
**Ukuran keberhasilan.** Ketua PMI Kota Cilegon dapat menjawab pertanyaan di
atas tanpa meminta rekap manual.

### B3. Penghapusan kegiatan: arsip lunak (soft delete) alih-alih permanen
**Alasan.** Sekarang kegiatan **tanpa sertifikat** dihapus permanen (cascade ke
peserta, nilai, jadwal). Bila admin salah hapus, tidak ada jalan pulang.
**Usulan.** Kolom `deleted_at`; semua daftar menyaring `deleted_at is null`;
admin bisa "Pulihkan" dari panel khusus. Kegiatan dengan sertifikat tetap
ditolak dihapus (sudah berlaku).
**Dampak.** 1 migrasi + filter di ±6 kueri + panel sampah (±150 baris).
**Ukuran keberhasilan.** Salah hapus bisa dipulihkan dalam 30 hari.

### B4. Riwayat audit yang bisa di-query dari UI
**Alasan.** `audit_logs` sudah mencatat create/update/delete, tetapi hanya
sebagian yang tampil (galat render). Saat ada sengketa data ("siapa yang
mengubah nilai ini?"), admin tetap harus minta bantuan teknis.
**Usulan.** Tab "Riwayat aktivitas" di halaman Pengguna: filter aktor, jenis
entitas, rentang tanggal; 200 baris terakhir.
**Dampak.** 1 halaman baca-saja (±120 baris), tanpa migrasi.
**Ukuran keberhasilan.** Pertanyaan "siapa mengubah X" terjawab tanpa SQL.

### B5. Validasi impor peserta dari Drive
**Alasan.** Tarik peserta dari spreadsheet Drive sudah ada, tetapi baris yang
formatnya salah belum dilaporkan per baris — pengguna hanya melihat jumlah.
**Usulan.** Setelah tarik data, tampilkan tabel "baris ditolak + alasannya"
(nama kosong, email ganda, tanggal lahir tidak valid) dan tombol unduh CSV
kesalahan.
**Dampak.** ±80 baris di `lib/drive/tarik.ts` + panel hasil.
**Ukuran keberhasilan.** Panitia bisa memperbaiki spreadsheet tanpa menebak.

---

## C. Prioritas rendah / pemeliharaan

### C1. Uji otomatis permanen
Skrip uji yang dipakai sesi ini (42 pemeriksaan) masih di `tmp-uji/` dan tidak
ikut di-commit. Usul: pindahkan ke `tests/` + `npm run test` agar regresi RLS
dan otorisasi tertangkap sebelum deploy. Butuh tambahan devDependency
`@electric-sql/pglite` dan `sucrase` (keduanya sudah dipakai tidak langsung).
**Ukuran keberhasilan.** `npm run test` hijau di CI sebelum build.

### C2. Indeks untuk penyaringan operator
Policy baru memakai `kegiatan.unit_id` + `created_by` dan `kegiatan_id` di
tabel turunan. Pada data kecil tidak terasa; pada ribuan baris perlu indeks.
Usul: `create index on kegiatan (unit_id, created_by);` dan pastikan setiap
tabel nilai memiliki indeks `kegiatan_id`.

### C3. Seragamkan istilah status
Skema memakai `failed`, UI menampilkan "Gagal", sedangkan kolom
`failure_reason` menyimpan alasan pembatalan juga. Pertimbangkan satu istilah
baku di seluruh dokumen SOP agar tidak bercampur "gagal" dan "batal".

### C4. Hapus sisa kode mati anggaran
`trainings.cost` dan tabel `budget_items` masih ada di skema meski tidak
dipakai UI. Revisi hanya meminta menghapus **nominal anggaran pada kegiatan**.
Bila disetujui, kami bisa menambahkan migrasi yang menghapus kolom tersebut
(perlu konfirmasi karena mungkin dipakai laporan keuangan di luar sistem).

### C5. Panduan singkat 1 halaman untuk operator
Isi: cara masuk, membuat kegiatan, menambah penyelenggara, mengelola peserta,
menandai kegiatan gagal. Format PDF, dilampirkan di halaman login.

---

## Lampiran: hasil uji sesi ini

1. **Sintaks migrasi** — 15 berkas diurai dengan parser PostgreSQL asli
   (`libpg_query`): semua lolos, termasuk `0016` (36 pernyataan).
2. **Eksekusi DB nyata** (PostgreSQL/PGlite) — `0016` dijalankan apa adanya,
   lalu 14 pemeriksaan:
   - admin melihat 3 kegiatan; operator A hanya 2 (unitnya);
   - operator A tidak bisa menghapus kegiatan orang lain di unit yang sama;
   - operator A bisa menghapus kegiatannya sendiri;
   - operator A tidak melihat kegiatan unit B maupun tabel nilainya;
   - pelatih (staf) tetap melihat seluruh kegiatan;
   - operator B ditolak membuat kegiatan untuk unit A;
   - operator tidak bisa menitipkan `created_by` orang lain;
   - status `failed` + alasan tersimpan; status ngawur ditolak constraint;
   - peran `operator` dan `role_audience = 'operator'` diterima;
   - `v_operator_unit` dan `can_manage_kegiatan()` memberi nilai benar.
3. **Server Actions asli** (TypeScript ditranspilasi, Supabase tiruan) —
   28 pemeriksaan: create/update/delete kegiatan (+ unit baru, kode unik
   otomatis), status gagal wajib alasan, CRUD pelatih (termasuk penolakan
   hapus saat ada penugasan), CRUD peserta oleh operator (ditolak di kegiatan
   orang lain), siklus tugas (buat → ubah → cabut → hapus).
4. **Render halaman** (`next start` + server Supabase tiruan):
   - admin: `/dashboard`, `/kegiatan`, `/peserta`, `/pelatih`, `/pengguna`,
     `/penilaian`, `/nilai`, `/dokumen`, `/evaluasi` → 200;
   - operator: `/dashboard`, `/kegiatan` → 200; `/peserta`, `/pelatih`,
     `/pengguna`, `/penilaian` → 307 (dialihkan, sesuai desain);
   - HTML memuat fitur baru: "Kegiatan baru", "Tambah peserta", "Ubah",
     "Tambah pelatih", "Buat akun operator";
   - operator hanya melihat satu tombol hapus — untuk kegiatannya sendiri;
   - dashboard operator menampilkan "Kelola kegiatan saya", bukan "Rekap nilai".
5. **Statik**: `tsc --noEmit` bersih, `next build` sukses, `eslint` tanpa
   galat, pemeriksa batas server/klien lulus.

---

## Catatan pelaksanaan migrasi live (2026-12-11)

Migrasi `0016_operator_unit.sql` dijalankan langsung ke proyek Supabase
produksi `lkbxcyzijbsfenebubte` dalam tiga bagian berurutan (tiap bagian satu
transaksi). Ringkasan objek yang kini ada di produksi:

| Objek | Hasil |
|---|---|
| `profiles_role_check` | memuat `operator` (terverifikasi lewat `pg_get_constraintdef`) |
| `kegiatan_status_check` | memuat `failed` |
| `kegiatan.failure_reason`, `kegiatan.failed_at` | ada (2 kolom) |
| `units.short_name`, `units.created_by` | ada |
| `announcements.updated_at` | ada |
| `notifications.role_audience` | menerima `operator` |
| Fungsi | `is_operator`, `operator_unit`, `can_manage_kegiatan`, `buat_profil_operator` (4/4) |
| Policy ber-operator | 29 policy |
| View | `v_operator_unit` (security_invoker, `grant select to authenticated`) |

### Bukti uji pada data produksi

Data saat uji: 3 kegiatan, 1 registrasi, 2 unit, 4 profil (sebelum akun
operator dibuat). Semua uji tulis dijalankan di dalam transaksi yang
di-`rollback`, jadi tidak ada data yang berubah.

| Uji | Hasil |
|---|---|
| Admin — `is_admin()` + jangkauan | `true`, melihat 3 kegiatan / 1 registrasi / 2 unit |
| Peserta — tidak ikut tersaring | `is_staff=false`, melihat 3 kegiatan, 1 registrasi (sesuai aturan lama) |
| Operator (uji dalam transaksi) — penyaringan | `is_operator=true`, hanya melihat **1** kegiatan unitnya (dari 3) |
| Operator — `can_manage_kegiatan` milik orang lain | `false` (sesuai desain B1) |
| Operator — `can_manage_kegiatan` milik sendiri | `true` |
| Operator — insert kegiatan untuk **unit lain** | ditolak `ERROR 42501 … row-level security` ✅ |
| Operator — insert kegiatan untuk **unit sendiri** | berhasil ✅ |
| Akun operator nyata dibuat (`operator.unival@diklatpmi.test`, unit KSR-UNIVAL) | hanya melihat 2 kegiatan unitnya, `is_staff=false`, dikenali `v_operator_unit` |

Catatan teknis: pembuatan akun lewat `insert` langsung ke `auth.users`
memicu trigger `handle_new_user` yang sudah membuat baris `profiles`; baris
itu yang kemudian di-`update` menjadi `operator` + `unit_id`. Menambah
`auth.identities` memakai `provider_id = user_id` sesuai constraint unik
`(provider_id, provider)`.

Langkah manual yang tersisa bila ingin mengulangi: cukup buat pengguna lewat
**Supabase → Authentication → Add user**, lalu ubah perannya di halaman
`/pengguna` aplikasi (tombol "Buat akun operator" sudah berfungsi di produksi).

---

## Yang perlu keputusan Anda

1. **A1** — ~~boleh kami terapkan `0016` ke produksi sekarang?~~ **Sudah
   diterapkan dan diverifikasi 2026-12-11.**
2. **B1** — operator tetap "hanya milik sendiri", atau dilonggarkan per unit?
   *(saat ini diterapkan: hanya milik sendiri)*
3. **C4** — kolom/tabel anggaran dihapus dari skema, atau dibiarkan?
   *(saat ini: dibiarkan)*
4. Dari daftar A–C, mana yang ingin dikerjakan berikutnya?
