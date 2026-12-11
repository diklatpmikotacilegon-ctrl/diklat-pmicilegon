# Integrasi Google Drive

Ringkasan cara kerja folder Drive kegiatan, apa yang sudah otomatis, dan apa
yang perlu disiapkan sekali oleh admin teknis.

## Prinsip

**Sistem adalah master data.** Drive menerima cermin dan menjadi tempat
penginput tanpa akun mengetik. Bila terjadi selisih, angka di sistem yang
dipakai untuk laporan; Drive disegarkan dari sistem.

## Struktur folder baku

Setiap kegiatan memakai susunan yang sama dengan folder `DATA` di Drive PMI
Kota Cilegon:

```
DATA/
└── <Nama kegiatan> (<kode> · <tahun>)/
    ├── ADM/            10 dokumen administrasi
    ├── TRANSKIP NILAI/  7 dokumen nilai (Rekap KAP, Evaluasi Harian/Akhir,
    │                    skala sikap, SMK, soal pre-test, Rekap Nilai)
    └── LAPORAN/         2 dokumen laporan (panitia, pelatih)
```

Daftar 19 dokumen dan id file sumbernya ada di `lib/drive/baku.ts`; halaman
**Pengaturan → Dokumen Baku** menampilkan daftar yang sama untuk panitia.

## Tiga jalur yang tersedia

| Jalur | Butuh kredensial? | Caranya |
|---|---|---|
| Buat otomatis | Ya | Kegiatan baru langsung mendapat folder; atau tombol **Buat folder + salin template** di halaman kegiatan |
| Tempel tautan | Tidak | Salin folder contoh di Drive, ganti nama, tempel URL di halaman kegiatan |
| Tarik data | Tidak, bila folder dibagikan "siapa pun dengan tautan" | Isi spreadsheet peserta di Drive → **Tarik peserta** di halaman kegiatan |

## Yang berjalan otomatis

1. **Saat kegiatan dibuat** — `createKegiatan` memanggil
   `lib/drive/siapkan.ts`: folder + 3 subfolder + 19 dokumen disalin, folder
   dibagikan (baca) ke siapa pun yang punya tautan. Kegagalan Drive tidak
   membatalkan pembuatan kegiatan.
2. **Sinkron harian** — `/api/drive/sinkron` (Vercel Cron, `0 17 * * *` UTC,
   batas paket Hobby) menyapu kegiatan berstatus `registration`/`ongoing` dan
   menarik tabel peserta. Wajib `CRON_SECRET`; tanpa itu endpoint menolak.
3. **Cermin peserta** — tombol **Cermin peserta ke Drive (CSV)** menulis
   `peserta-sistem.csv` di subfolder ADM.

## Yang perlu disiapkan sekali (admin teknis)

1. Buat service account Google Cloud, aktifkan Drive API.
2. Bagikan folder `DATA` (`1S51uqi_iMlb6EXOSbdEmxKcEZwkJYMk0`) ke email
   service account sebagai **Editor**.
3. Pasang env di Vercel (Production + Preview):
   - `GOOGLE_SERVICE_ACCOUNT_JSON` (satu baris JSON), **atau**
     `GOOGLE_SERVICE_ACCOUNT_EMAIL` + `GOOGLE_PRIVATE_KEY`;
   - `CRON_SECRET` (sudah dipasang);
   - `SUPABASE_SERVICE_ROLE_KEY` (sudah dipasang, dipakai cron).
4. Deploy ulang. Halaman `/dokumen-baku` akan menampilkan "Pembuatan otomatis
   aktif" bila kredensial terbaca.

Tanpa langkah di atas, integrasi **tetap dapat dipakai** lewat jalur "tempel
tautan" dan "tarik data publik".

## Kolom tabel peserta yang dikenali

Header dicari berdasarkan kata kunci (urutan kolom bebas):

`NAMA` (wajib), `NIK`, `L/P`, `HP`, `EMAIL`, `INSTANSI`, `ALAMAT`.

Pencocokan: NIK lebih dulu, lalu nama (tanpa beda huruf besar/kecil). Baris
yang cocok **diperbarui tanpa menimpa status pendaftaran**; baris baru masuk
sebagai `pending` dengan nomor registrasi berurutan.

## Batasan yang diketahui

- Pembaca XLSX memakai nilai *cached* rumus; rumus yang belum pernah dihitung
  Excel/Sheets akan terbaca kosong. Sheets diekspor lewat CSV sehingga aman.
- Hanya tabel peserta yang ditarik otomatis. Nilai (KAP, evaluasi, sikap)
  masih lewat halaman Nilai yang sudah mengikuti 9 lembar template.
- Folder dibuat di My Drive pemilik service account; pindahkan ke Shared Drive
  bila kelak file harus dimiliki organisasi.
