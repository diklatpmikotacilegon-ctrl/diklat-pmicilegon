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
