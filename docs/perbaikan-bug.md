# Catatan Perbaikan Bug

Sesi ini fokus pada satu instruksi: **perbaiki apa pun yang menjadi gangguan,
error, atau bug** — bukan sekadar mendokumentasikannya. Dokumen ini mencatat
temuan, penyebab, dan perbaikannya agar tidak terulang.

Tanggal: 11 Desember 2026. Branch `arena/4c8b5da8-diklat-pmicilegon`.

---

## Ringkasan

| # | Tingkat | Bug | Berkas utama |
|---|---|---|---|
| 1 | Kritis | Verifikator provinsi/pusat tidak bisa membuka menu verifikasi | `lib/auth.ts` |
| 2 | Kritis | Tidak ada `error.tsx` / `not-found.tsx` → layar putih saat galat server | `app/(app)/error.tsx`, `app/not-found.tsx`, `app/global-error.tsx` |
| 3 | Kritis | Nomor sertifikat berulang antar kegiatan → nomor kembar | `app/actions/diklat.ts` |
| 4 | Tinggi | Pilihan status "wawancara" tidak dikenal basis data; aksi menerima status apa pun | `app/actions/diklat.ts` |
| 5 | Tinggi | Ubah status/peran gagal tanpa pesan, nilai tidak dikembalikan | `status-select.tsx`, `role-select.tsx` |
| 6 | Tinggi | Tombol unduh CSV selalu menghasilkan berkas kosong | `app/(app)/nilai/page.tsx`, `nilai/unduh/route.ts` |
| 7 | Tinggi | Alur laporan buntu: tak ada ubah/hapus/ajukan/sahkan | `app/(app)/laporan/*`, `app/actions/diklat.ts` |
| 8 | Sedang | Gangguan basis data dilaporkan sebagai "sertifikat tidak ditemukan" | `lib/certificate.ts`, `cek-sertifikat`, API publik |
| 9 | Sedang | Kode kegiatan kosong membuat kegiatan kedua gagal | `createKegiatan` |
| 10 | Sedang | Status tak dikenal dapat membuat halaman galat (`st.badge` undefined) | `lib/constants.ts` |
| 11 | Sedang | Aksi seleksi wawancara ada tetapi tak bisa diakses dari UI | `selection-dialog.tsx` |
| 12 | Sedang | Open redirect pada parameter `next` saat login | `app/actions/auth.ts` |
| 13 | Ringan | Lint dimatikan saat build; 14 peringatan menumpuk | `next.config.ts`, `eslint.config.mjs` |
| 14 | Ringan | Teks bobot nilai memakai variabel `knowledge` dua kali | `app/(app)/nilai/page.tsx` |

---

## Rincian

### 1. Verifikator tidak bisa membuka menu verifikasi

`lib/auth.ts` mendefinisikan staf sebagai `super_admin | admin | pelatih`,
sedangkan fungsi PostgreSQL `public.is_staff()` **memasukkan** `provinsi` dan
`pusat`. Sidebar menampilkan `/verifikasi` dan `/sertifikat` untuk verifikator,
tetapi kedua halaman memanggil `requireStaff()` sehingga pengguna langsung
dialihkan ke dasbor. RLS mengizinkan mereka, aplikasi menolak — dua sumber
kebenaran yang berbeda.

**Perbaikan:** `isStaffRole` disamakan dengan definisi DB, ditambah
`isVerifierRole`/`requireVerifier`. `reviewSubmission` memakai penjaga
verifikator, `submitRegister` memakai penjaga admin. Tombol "Terbitkan
sertifikat" dan "Ajukan register" disembunyikan dari verifikator.

### 2. Tidak ada batas galat

Tidak ada `error.tsx`, `not-found.tsx`, maupun `global-error.tsx`. Setiap
kegagalan server (RLS, jaringan) tampil sebagai layar putih tanpa teks.

**Perbaikan:** tiga berkas ditambahkan. `error.tsx` menampilkan pesan bahasa
Indonesia, tombol "Coba lagi", tautan ke dasbor, dan kode galat untuk diagnosis.

### 3. Nomor sertifikat kembar

```
cert_number: `SERT/${year}/${String(i + 1).padStart(3, "0")}/PMI-CLG`
```

Penomoran dimulai ulang dari 001 setiap kali tombol ditekan, sehingga peserta
kegiatan berbeda dapat memegang nomor yang sama.

**Perbaikan:** nomor terakhir diambil dari seluruh tabel lalu dilanjutkan.
Sertifikat yang sudah `issued` tidak ditimpa nomornya. Kegiatan hanya ditandai
`completed` jika seluruh peserta lulus sudah bersertifikat.

### 4. Status pendaftaran tidak tervalidasi

`STATUS_TEXT` memuat key `interview` yang tidak ada pada check constraint
`registrations.status`. Nilai ini tak pernah dikirim UI, tetapi aksi menerima
string apa pun dari pemanggil lain dan baru gagal di tingkat PostgreSQL dengan
pesan teknis.

**Perbaikan:** `STATUS_TEXT` diberi tipe `Record<RegistrationStatus, string>`
sehingga kode mati tidak mungkin lolos, dan aksi menolak status asing sebelum
menyentuh basis data.

### 5. Kegagalan ubah status ditelan

`StatusSelect` mengubah nilai secara optimistis, lalu `await` tanpa
`try/catch`. Bila penjaga peran melempar galat, pilihan tetap tampak berubah
padahal tidak tersimpan.

**Perbaikan:** nilai dikembalikan ke status sebelumnya, pesan galat tampil di
bawah pilihan, dan `aria-invalid` diisi. Pola yang sama diterapkan pada
`RoleSelect`, `DocStatusButton`, `DocUpload`, `MarkAllReadButton`, dan
`ComputeButton`.

### 6. CSV selalu kosong

Tautan `/nilai/unduh` tidak membawa `?kegiatan=`, sedangkan rute memakai
`id ?? ""`. Hasilnya CSV berisi judul kolom saja.

**Perbaikan:** tautan menyertakan id kegiatan aktif; rute menolak permintaan
tanpa parameter (400) dan melaporkan galat kueri (500) alih-alih diam.

### 7. Alur laporan buntu

`saveReport` hanya `insert`; tidak ada cara menyunting, menghapus, mengajukan,
atau mengesahkan. Akibatnya `approved_by` selalu kosong dan cap tangan pada
lembar pengesahan Word tetap titik-titik.

**Perbaikan:** `saveReport` menangani buat **dan** ubah, ditambah `submitReport`,
`approveReport` (admin, mengisi `approved_by`), dan `deleteReport`. UI laporan
memperoleh tombol Sunting/Ajukan/Sahkan/Hapus serta pemilih kegiatan di form.
Hanya draft yang dapat diubah atau dihapus.

### 8. Gangguan DB dianggap sertifikat palsu

`fetchCertificate` mengembalikan `null` baik untuk "PIN tidak ada" maupun untuk
"basis data tidak terjangkau". Petugas di lapangan diberi tahu sertifikat tidak
ditemukan padahal layanan sedang gangguan.

**Perbaikan:** hasil dibedakan menjadi `found` / `not_found` / `error`. Halaman
menampilkan pesan gangguan tersendiri; API publik membalas **503**, bukan 404.

### 9–12. Perbaikan lain

- **Kode kegiatan kosong:** `??` tidak menangkap string kosong sehingga `code`
  bisa `""` dan kegiatan berikutnya gagal karena unique. Kini `trim()` + fallback
  yang dibaca manusia, plus pesan khusus untuk galat 23505.
- **Status tak dikenal:** pembantu `kegiatanStatus()`/`registrationStatus()`
  mengembalikan label "Tidak dikenal", bukan `undefined` yang membuat render
  melempar galat.
- **Seleksi wawancara:** aksi `saveSelection` sebelumnya yatim. Kini ada dialog
  di tabel peserta untuk mencatat wawancara, kesehatan, fisik, administrasi, dan
  keputusan seleksi — sekaligus mengisi `assessed_by`.
- **Open redirect:** `next.startsWith("/")` meloloskan `//situs-luar`. Kini
  ditolak lewat `safeNext()`.

### 13–14. Kebersihan

`eslint.ignoreDuringBuilds` diubah ke `false`; `eslint.config.mjs` ditambahkan
(config Next 15). Ke-14 peringatan (import mati, variabel tak terpakai)
dibersihkan sehingga build kini gagal bila aturan dilanggar. Teks bobot nilai
memakai `SCORE_WEIGHTS.skill` (sebelumnya `knowledge` dua kali — kebetulan
angkanya sama sehingga tidak terlihat).

---

## Verifikasi

| Uji | Hasil |
|---|---|
| `npx tsc --noEmit` | 0 galat |
| `npx eslint .` | 0 galat, 0 peringatan |
| `npx next build` | Lulus, 22 halaman, lint + tipe aktif |
| Uji logika murni (17 kasus) | 17/17 lulus |
| Ekspor Word data lengkap | 21.834 byte (sama dengan sebelum perbaikan — tanpa regresi) |
| Ekspor Word notulen | 18.681 byte |
| Rute publik `/api/public/certificate` tanpa PIN | 400 |
| Rute publik dengan PIN saat DB tak terjangkau | 503 + pesan gangguan |
| `/cek-sertifikat?pin=…` saat DB tak terjangkau | 200 + "Verifikasi belum dapat dilakukan" |
| Halaman terlindungi tanpa sesi | 307 ke `/login?next=…` |
| `not-found.tsx` terpakai | Terverifikasi di `.next/server/app/_not-found.html` |

Backend masih belum punya halaman `/cek-sertifikat` bercookie dan sandbox tidak
dapat menjangkau `*.supabase.co`, sehingga uji dengan sesi login harus dilakukan
manual di produksi.

## 15. Dasbor gagal total setelah login ("Aplikasi gagal dimuat")

**Gejala.** Setelah kredensial benar, aplikasi tidak pernah sampai ke dasbor;
yang tampil layar `global-error` — "Aplikasi gagal dimuat / Terjadi kesalahan
tak terduga".

**Diagnosis.** Teks itu hanya ada di `app/global-error.tsx`, dan berkas tersebut
hanya dipakai bila **layout** gagal dirender. Dua penyebab struktural ditemukan:

1. `app/(app)/error.tsx` berada **di dalam** `app/(app)/layout.tsx`, sehingga
   kegagalan layout itu tidak tertangkap boundary mana pun dan langsung jatuh ke
   `global-error` — layar tanpa petunjuk dan tanpa jalan pulih.
2. `app/(app)/layout.tsx` tidak menjaga query pelengkapnya (nama unit dan
   notifikasi). Satu lemparan saja di sana mematikan seluruh cangkang aplikasi.

**Reproduksi (bukan dugaan).** Next 15.5.29 dijalankan lokal — dev dan build
produksi — dengan server Supabase tiruan (GoTrue + PostgREST) dan cookie sesi
yang sah, lalu tiap skenario kegagalan diuji. Hasil A/B pada cangkang layout:

| Skenario | Sebelum | Sesudah |
|---|---|---|
| Normal | Render | Render |
| Query `units` melempar | **Layout gagal** | Render |
| Query `notifications` melempar | **Layout gagal** | Render |
| Keduanya melempar | **Layout gagal** | Render |

Dari reproduksi yang sama juga tertangkap bug laten lain: `fullName.split(" ")`
di `peserta-dashboard.tsx` melempar `TypeError: Cannot read properties of null`
ketika `profiles.full_name` bernilai NULL.

**Perbaikan.**

| Berkas | Perubahan |
|---|---|
| `app/error.tsx` (baru) | Boundary di akar segmen; kini membungkus `(app)/layout.tsx`. Terbukti: chunk `app/error` ikut dimuat saat layout gagal (sebelumnya hanya `global-error`). |
| `app/(app)/layout.tsx` | Query unit & notifikasi dibungkus `try/catch` dengan `console.error`; kegagalan hanya menghilangkan detail, bukan layar. |
| `lib/auth.ts` | `single()` → `maybeSingle()`; fallback profil tahan `null`/string kosong. |
| `app/(app)/dashboard/peserta-dashboard.tsx` | `fullName` dibuat opsional; cadangan "Relawan" (uji: `null` dan `""` lulus). |
| `app/(app)/dokumen/page.tsx` | `STATUS_META[...] ?? STATUS_META.missing`. |
| `app/(app)/pengguna/page.tsx`, `components/layout/topbar.tsx` | `ROLE_BADGE`/`ROLE_LABEL` diberi fallback. |
| `components/layout/notification-bell.tsx` | `timeAgo` menangani tanggal tidak valid. |

**Verifikasi.** `tsc` 0 galat, `eslint .` 0 galat, `next build` lulus, dan lima
rute inti (`/dashboard`, `/notifikasi`, `/dokumen`, `/pengguna`, `/kegiatan`)
merespons 200 tanpa memuat layar galat.

## 16. Login selalu gagal: "Database error querying schema"

**Gejala.** Setiap percobaan login di produksi berakhir dengan pesan ramah
"Layanan autentikasi sedang bermasalah, bukan akun Anda…" dan, setelah detail
diagnostik sementara dipasang, terlihat galat asli dari Supabase Auth:
`Database error querying schema` (HTTP 500, tanpa kode). Tidak pernah ada satu
pun sesi atau refresh token terbentuk.

**Cara membuktikan (bukan menebak).** Kredensial dan skema diperiksa satu per
satu dan semuanya bersih: 24 foreign key utuh, 31 indeks valid, ACL tabel dan
kolom lengkap, RLS aktif tanpa `FORCE`, trigger `handle_new_user` hanya
INSERT. Query login yang sama dijalankan manual sebagai `postgres` dan
mengembalikan baris admin dengan benar.

Dua eksperimen mempersempit penyebabnya:

1. **Login dengan sandi salah** juga menghasilkan 500 yang sama, padahal
   seharusnya `400 invalid_credentials`. Artinya kegagalan terjadi **sebelum**
   verifikasi sandi — bukan soal sandi atau hash.
2. `pg_stat_statements` menunjukkan `SELECT users.* … FROM users` **berhasil
   dieksekusi dan mengembalikan baris** (calls dan rows sama-sama bertambah
   setiap percobaan), tetapi query pemuatan relasi `identities`/`factors`
   tidak pernah menyusul. Jadi barisnya terbaca, lalu **gagal dipindai**.

**Akar masalah.** Struct `User` di GoTrue mendeklarasikan beberapa kolom
sebagai `string`/`int` biasa (bukan pointer maupun `NullString`):
`confirmation_token`, `recovery_token`, `email_change_token_new`,
`email_change`, `phone_change`, `phone_change_token`, `reauthentication_token`,
dan `email_change_confirm_status`. Baris akun demo memiliki **NULL** pada
kolom-kolom itu. Saat sqlx memindai baris, NULL tidak bisa masuk ke `string`,
`First()` mengembalikan galat, dan `FindUserByEmailAndAudience` meneruskannya.
GoTrue membungkusnya menjadi "Database error querying schema" — pesan yang
menyesatkan, karena skemanya sendiri sehat.

Inilah sebabnya seluruh pemeriksaan skema, hak akses, dan RLS selalu tampak
bersih: yang bermasalah bukan struktur, melainkan **isi sel**.

**Perbaikan.** Migrasi `0009_fix_auth_token_columns.sql` mengisi kolom-kolom
tersebut dengan nilai kosong ('' untuk teks, 0 untuk angka) — persis nilai
yang ditulis GoTrue saat membuat user lewat alur normal. Idempoten dan
menyertakan blok verifikasi yang menggagalkan migrasi bila masih ada NULL.

**Hasil.** Login berhasil untuk ketiga akun demo (`admin@`, `pelatih@`,
`relawan@diklatpmi.test`) dan mengembalikan sesi dengan `expiresAt`. Uji
negatif juga benar: sandi salah kini menghasilkan `400 invalid_credentials`,
bukan 500 lagi.

**Pelajaran.** Pesan `Database error querying schema` dari GoTrue berarti
"query gagal", bukan "skema salah". Urutan diagnosis yang efektif: cek apakah
sandi salah juga 500 (memisahkan kegagalan sebelum/sesudah verifikasi), lalu
pakai `pg_stat_statements` untuk melihat query mana yang benar-benar berjalan
dan berapa baris yang dikembalikan.

## 17. "404 setelah login" — audit menyeluruh dan tiga cacat yang sebenarnya

Keluhan yang masuk: setelah berhasil masuk, aplikasi menampilkan halaman
tidak ditemukan. Audit dilakukan berlapis, bukan menebak.

### Yang terbukti sehat

Semua rute nyata diuji di produksi memakai sesi sungguhan (login lewat
Server Action, cookie hasilnya dipakai untuk meminta halaman berikutnya):

- 13 rute staf sebagai admin: `/dashboard`, `/kegiatan`, `/pengguna`,
  `/peserta`, `/nilai`, `/laporan`, `/dokumen`, `/verifikasi`,
  `/sertifikat`, `/notifikasi`, `/evaluasi`, `/kurikulum`, `/pelatih`
  — semuanya **200**.
- Matriks 4 peran × 8 rute: setiap penolakan muncul sebagai
  **307 → `/dashboard`**, tidak satu pun **404**.
- `/kegiatan/55555555-5555-5555-5555-000000000001` (ID nyata) dibuka
  sebagai admin, pelatih, dan peserta: **200** "Detail Kegiatan".
- Tujuan semua `redirect()` dan setiap `href` di `app/` + `components/`
  diperiksa satu per satu: semuanya punya rute.

Jadi tidak ada rute yang hilang dan tidak ada tautan yang menunjuk
alamat mati.

### Tiga cacat yang benar-benar ada

**a. Galat kueri dilaporkan sebagai "data tidak ada".**
`/kegiatan/[id]` dan `/sertifikat/cetak/[id]` memakai `maybeSingle()` lalu
memanggil `notFound()` tanpa membedakan dua keadaan: datanya memang tidak
ada, atau kuerinya gagal (jaringan, RLS, DB sibuk). Akibatnya gangguan
sesaat muncul sebagai **404** — persis keluhan pengguna. Sekarang galat
kueri di-`throw` (dirender oleh `app/(app)/error.tsx` dengan tombol "Coba
lagi"), sedangkan `notFound()` hanya dipakai bila datanya benar-benar
absen.

**b. Menu peran tidak konsisten.**
`components/layout/sidebar.tsx` mendaftar `STAFF` tanpa `provinsi` dan
`pusat`, padahal `requireStaff()` di `lib/auth.ts` mengizinkan keduanya.
Pengguna dengan peran itu bisa membuka halamannya lewat URL tetapi tidak
melihat menunya. Daftar peran kini disamakan.

**c. Halaman galat kosong.**
Sebelumnya tidak ada `error.tsx` di segmen `(app)`, sehingga galat server
jatuh ke layar putih. Ditambahkan `app/(app)/error.tsx` (client boundary,
menampilkan pesan, tombol "Coba lagi", tautan ke daftar kegiatan, dan
digest galat untuk penelusuran).

### Catatan teknis: mengapa `curl` melihat halaman kosong

Saat galat dilempar dari Server Component yang sedang *streaming*, Next
mengirim **500 dengan kerangka HTML** lalu menaruh galatnya di payload
flight: `8:E{"digest":"..."}`. Boundary `error.tsx` dirender **di klien
setelah hidrasi**, jadi `curl` hanya melihat `<title>` dan `<!--$?-->`.
Ini perilaku normal Next 15, bukan tanda UI galat tidak ada. Kesimpulan:
jangan menilai keberadaan halaman galat dari HTML mentah.

### Temuan data (bukan bug kode)

Akun demo `relawan@diklatpmi.test` hanya memiliki **1** registrasi
tertaut; 15 dari 16 registrasi demo ber-`profile_id` **NULL**, sehingga
sertifikatnya tidak muncul di "Sertifikat Saya". Ini data contoh, bukan
cacat logika: pendaftaran nyata lewat `/daftar` membuat profil dengan id
yang sama dengan `auth.uid()`. Perbaikan opsional: isi `profile_id` pada
data demo, atau tautkan 15 registrasi itu ke profil peserta demo.

---

## Sesi lanjutan: unggah, peserta, dan penilaian (12 Desember 2026)

| # | Tingkat | Temuan | Perbaikan |
|---|---|---|---|
| 15 | Kritis | Semua unggahan gagal tanpa pesan | Batas body Server Action 1 MB dinaikkan ke 21 MB (`next.config.ts`) dan alur diganti menjadi unggah langsung ke Storage lewat *signed URL* (`prepareComplianceUpload` + `finalizeComplianceUpload`). Berkas 20 MB tidak lagi melewati Server Action.
| 16 | Tinggi | Peserta hanya bisa ditambah lewat form pendaftaran publik | `PesertaManager` di `/kegiatan/[id]`: tambah/ubah/hapus per baris, khusus Super Admin & Admin Markas (`requireAdmin`).
| 17 | Kritis | Template penilaian belum bisa diisi di sistem | Halaman `/penilaian` (staf) dengan form KAP, pre/post test, tes harian, simulasi, sikap, dan evaluasi akhir; tabel riwayat + hapus.
| 18 | Kritis | Penginput nilai harus punya akun | Tugas ber-token: `/penilaian` membuat tautan sekali-tampil, `/input-nilai/[token]` dibuka tanpa login. Token disimpan sebagai SHA-256; RPC `task_write_scores` memvalidasi cakupan kegiatan/peserta.
| 19 | Kritis | Tautan token tidak bisa dirender untuk anon | `kegiatan` hanya bisa dibaca `authenticated`; ditambah RPC SECURITY DEFINER `assessment_task_context` yang hanya mengembalikan kegiatan + peserta milik tugas.
| 20 | Tinggi | `evaluations` masih `with_check = true` (anon bisa menyuntik nilai) | `eval_insert` diganti `eval_staff_insert` (`is_staff()`); jalur token memakai RPC SECURITY DEFINER.
| 21 | Tinggi | Nilai baru tidak muncul di Nilai Akhir sampai tombol "Hitung" ditekan | `finalize_registration_score(uuid)` dipanggil setiap kali nilai disimpan/dihapus (staf maupun token); `compute_final_scores` memakai fungsi yang sama.
| 22 | Sedang | `material_code` NULL membuat tes harian berulang | Ditulis sebagai string kosong agar UNIQUE `(registration_id, kind, material_code, date)` berlaku.
| 23 | Sedang | `harian` dan `akhir` ditolak `task_write_scores` | Keduanya ditambahkan (`daily` untuk tes harian, tabel `evaluations` untuk `akhir`).
| 24 | Ringan | Logo masih placeholder SVG | Memakai `PMIlogo.png` dari Google Drive (`1J5-rHardiXeC7n3Mt6u5VO9-B-9tRdHz`), dipangkas persegi → `public/brand/pmi-logo.png`; dipakai di sidebar, login, sertifikat, dan ikon situs.
| 25 | Sedang | `/_next/image` menjawab 500 sehingga logo hilang di produksi | `Logo` memakai `<img>` langsung ke `/brand/pmi-logo.png` (46 KB, maksimal 56 px) — tidak lewat pengoptimal gambar.
| 26 | Kritis | Form input nilai tidak mengikuti template baku Google Drive | Butir, skala, dan kode jawaban disatukan di `lib/penilaian.ts` (`u1..u5` harian umum, `p1..p13` fasilitator, `a1..a10` akhir, `b1..b6` perilaku). Sebelumnya semua form memakai `q1..qN` sehingga jawaban evaluasi akhir dan fasilitator saling menimpa saat ditabulasi. Form staf & publik memakai komponen yang sama.
| 27 | Tinggi | Evaluasi harian tidak bisa ditabulasi per hari | Kolom `evaluations.day_no` + input "Hari pelatihan ke-" pada form harian; RPC `task_write_scores` menyimpan `day_no`.
| 28 | Tinggi | Masa berlaku tugas hanya tanggal (tanpa jam) | `assessment_tasks.starts_at` (baru) + `expires_at` kini dibaca sebagai jam; input `datetime-local` "Mulai berlaku" & "Berlaku sampai"; daftar tugas menampilkan status Aktif / Terjadwal / Kedaluwarsa / Dicabut beserta jamnya; RPC menolak token di luar jendela waktu.
| 29 | Sedang | Jam masa berlaku meleset 7 jam | Server Vercel berjalan UTC; `dariDatetimeLokalWib` membaca input sebagai jam dinding WIB (+07:00) dan `formatDateTimeWib` menampilkan kembali dalam WIB.
| 30 | Sedang | Belum ada tabulasi evaluasi sesuai template | `/nilai/unduh-evaluasi` (CSV): kolom Butir/Indikator, distribusi skala 4–1, persentase tiap skala, Baik/Kurang Baik, dan kesimpulan — sama seperti sheet "Tabulasi Perhitungan …".
| 31 | Kritis | Membuat tautan tugas gagal: "Jenis penilaian tidak dikenal" untuk semua jenis | Validasi di `buatTugasNilai` memakai `PREFIX_FORM` (kode butir evaluasi: harian_umum/harian_pelatih/akhir/perilaku) padahal cakupan tugas memakai `kap/pretest/posttest/harian/simulasi/sikap/akhir/semua`, sehingga `kap` & `sikap` selalu ditolak. Kini dipakai satu daftar `SCOPE_TUGAS` + `isScopeTugas()` yang dipakai bersama oleh dropdown panel tugas dan validasi server.
| 32 | Kritis | Input nilai berupa form per-butir tidak sesuai harapan; panitia terbiasa bekerja di file Excel | Input nilai diganti **tabel worksheet** yang meniru sel template Drive: baris = peserta, kolom = tanggal/butir/materi. `lib/worksheet.ts` menyimpan aturan bersama (skala 4/3/2/1, singkatan `SB/B/C/K`, tanggal WIB, label kolom A, B, C…), `WorksheetGrid` menangani navigasi sel (Enter = kanan, panah = pindah) dan kolom **auto** (Sub Total KAP, Total sikap, SKOR/N/KET harian, rata-rata simulasi & evaluasi). Halaman staf `/penilaian` dan halaman token memakai grid yang sama sehingga susunan kolomnya identik.
| 33 | Tinggi | Penginput tanpa akun tidak melihat nilai yang sudah ada, jadi rawan menimpa/mengetik ulang | RPC `task_read_scores(p_token, p_kind)` (SECURITY DEFINER) memvalidasi token & jendela waktu lalu mengembalikan nilai per cakupan; hasilnya diisi ke sel grid, jadi halaman token terasa seperti membuka file Excel yang sudah berisi angka. Migrasi `0012_task_read_scores.sql`.
| 34 | Sedang | Tanggal bergeser satu hari pada jam malam WIB | Perhitungan tanggal worksheet memakai komponen tanggal WIB murni (`tanggalPendek`, `geserTanggal`, `hariIniWib`) — bukan `Date` lokal server yang berjalan UTC. Ditemukan lewat uji otomatis (12/12 sempat tampil 11/12).
| 35 | Tinggi | Tugas bisa dibuat dengan tahun salah ketik (mis. `0206-12-11`) sehingga tautannya selalu "tidak berlaku" | `buatTugasNilai` menolak jam mulai/berakhir di luar rentang wajar (tahun sekarang −1 … +5) dengan pesan jelas. Satu baris data lama diperbaiki di produksi tanpa menghapus tugas.
| 36 | Tinggi | Lembar evaluasi 5 butir umum & 13 indikator fasilitator belum ada di input worksheet | Ditambah dua lembar: `harian_umum` (u1–u5) dan `harian_pelatih` (p1–p13), berdampingan dengan `akhir` (a1–a10). Cakupan token "Evaluasi Harian & Evaluasi Akhir" kini menampilkan ketiganya. Migrasi `0013_task_write_scores_evaluations.sql`: RPC menerima `harian_umum`/`harian_pelatih` dan cakupan `akhir` mengizinkannya.
| 37 | Sedang | Halaman token dengan cakupan "semua" gagal dirender di produksi | Tujuh tabel dirender sekaligus sehingga HTML membengkak. Kini hanya tab aktif yang dirender; isian semua tab disimpan di komponen induk agar tidak hilang saat berpindah tab.
