-- =====================================================================
-- SIMDIKLAT — Seed data awal (organisasi, katalog, kurikulum, contoh kegiatan)
-- Aman dijalankan berulang (idempoten).
-- =====================================================================

-- ---------- Organisasi & Unit ----------
insert into public.organizations (id, code, name, type, parent_id, address) values
('11111111-1111-1111-1111-000000000001','PMI-PUSAT','Palang Merah Indonesia Pusat','pusat',null,'Jl. Jenderal Gatot Subroto Kav. 96, Jakarta Selatan'),
('11111111-1111-1111-1111-000000000002','PMI-BANTEN','PMI Provinsi Banten','provinsi','11111111-1111-1111-1111-000000000001','Jl. Raya Serang KM 8, Banten'),
('11111111-1111-1111-1111-000000000003','PMI-CILEGON','PMI Kota Cilegon','cabang','11111111-1111-1111-1111-000000000002','Jl. Jenderal Sudirman, Cilegon, Banten')
on conflict (code) do nothing;

insert into public.units (id, organization_id, code, name, type, address, contact_person, phone) values
('22222222-2222-2222-2222-000000000001','11111111-1111-1111-1111-000000000003','KSR-UNIVAL','KSR PMI Unit Universitas Al-Khairiyah Cilegon','universitas','Jl. Gatot Subroto, Cilegon','Komandan KSR Unival','0254-123456'),
('22222222-2222-2222-2222-000000000002','11111111-1111-1111-1111-000000000003','KSR-UMUM','KSR PMI Unit Markas Kota Cilegon','lainnya','Markas PMI Kota Cilegon','Koordinator Relawan','0254-654321')
on conflict (code) do nothing;

-- ---------- Katalog Diklat ----------
insert into public.trainings (id, code, name, category, description, objective, participant_criteria, duration_jpl, duration_days, cost, sk_percentage) values
('33333333-3333-3333-3333-000000000001','DIK-KSR-DASAR','Pendidikan dan Pelatihan Dasar KSR','dasar','Diklat wajib bagi calon anggota Korps Sukarela PMI untuk membentuk relawan yang terampil dan berjiwa kemanusiaan.','Memberikan pengetahuan, keterampilan, dan sikap dasar kepalangmerahan sesuai standar kompetensi PMI.','Aktif sebagai mahasiswa, siap mengabdi kepada PMI, tidak terlibat hukum.',70,14,0,76.57),
('33333333-3333-3333-3333-000000000002','DIK-PELATIH','Pelatihan Pelatih PMI','pelatih','Pelatihan untuk menyiapkan pelatih dan fasilitator Diklat PMI yang kompeten.','Peserta mampu memfasilitasi pelatihan PMI sesuai kurikulum dan metodologi pelatihan.',null,50,6,0,75),
('33333333-3333-3333-3333-000000000003','DIK-POSKO','Pelatihan KSR Spesialisasi Posko','spesialisasi','Pelatihan pengelolaan posko PMI, mekanisme pelaporan, dan pelayanan kemanusiaan.','Meningkatkan kapasitas relawan dalam mengelola posko dan pelaporan pelayanan.',null,40,5,0,75),
('33333333-3333-3333-3333-000000000004','DIK-PMR','Pelatihan Pembina PMR','manajemen','Pelatihan bagi pembina Palang Merah Remaja di sekolah dan madrasah.','Membekali pembina PMR dengan metode pembinaan dan materi kepalangmerahan.',null,32,4,0,75)
on conflict (code) do nothing;

-- ---------- Kurikulum Diklat Dasar KSR (19 unit, 70 JPL) ----------
insert into public.training_curriculum (training_id, code, material_name, jpl, sort_order) values
('33333333-3333-3333-3333-000000000001','O.842340.028.01','Menyosialisasikan Misi dan Layanan Organisasi',4,1),
('33333333-3333-3333-3333-000000000001','O.842340.048.01','Mengoptimalkan Kerja Relawan',4,2),
('33333333-3333-3333-3333-000000000001','P.85SOF00.017.1','Membangun Kemampuan Berkomunikasi yang Efektif',2,3),
('33333333-3333-3333-3333-000000000001','P.85SOF00.019.1','Mengembangkan Kemampuan Bekerja Sama dalam Tim',4,4),
('33333333-3333-3333-3333-000000000001','P.85SOF00.020.1','Mengembangkan Kemampuan Dasar Dalam Memimpin Kelompok Kecil',2,5),
('33333333-3333-3333-3333-000000000001','O.842340.026.01','Memberi Layanan Tanggap Darurat',6,6),
('33333333-3333-3333-3333-000000000001','O.842340.025.01','Melakukan Pengkajian Cepat Dalam Konteks Penanggulangan Bencana',5,7),
('33333333-3333-3333-3333-000000000001','P.00RFL.000.002.01','Melaksanakan Kegiatan Layanan Pemulihan Hubungan Keluarga',2,8),
('33333333-3333-3333-3333-000000000001','O.842340.001.01','Melakukan Kerja Efektif Pada Sektor Penanggulangan Bencana',2,9),
('33333333-3333-3333-3333-000000000001','O.842340.052.01','Melakukan Pertolongan Pertama',22,10),
('33333333-3333-3333-3333-000000000001','KES.001PK.001.01','Melakukan Perawatan di Rumah',4,11),
('33333333-3333-3333-3333-000000000001','SJK.PM02.006.01','Mengelola Pembelajaran di Dalam Masyarakat',1,12),
('33333333-3333-3333-3333-000000000001','KES.PG01.005.01','Menerapkan Berbagai Metode Pembelajaran Dalam Upaya Promosi Kesehatan',1,13),
('33333333-3333-3333-3333-000000000001','M.72AKP00.009.1','Melakukan Kegiatan Advokasi Kebijakan',1,14),
('33333333-3333-3333-3333-000000000001','N.78SPS02.064.1','Melaksanakan Pelatihan Berbasis Kompetensi',2,15),
('33333333-3333-3333-3333-000000000001','PROG-01','Menyusun Perencanaan dan Pelaporan Program',2,16),
('33333333-3333-3333-3333-000000000001','PROG-02','Memantau dan Mengevaluasi Pelaksanaan Program',2,17),
('33333333-3333-3333-3333-000000000001','PROG-03','Mempersiapkan Dokumen Laporan',2,18),
('33333333-3333-3333-3333-000000000001','O.842340.002.01','Memelihara Kesehatan di Lingkungan Kerja',2,19)
on conflict (training_id, code) do nothing;

-- ---------- Pelatih ----------
insert into public.trainers (id, full_name, gender, phone, email, organization, expertise, certification) values
('44444444-4444-4444-4444-000000000001','Embay Bahriyah, S.Ag., M.Si','P','0812-1111-2222','embay@pmicilegon.or.id','PMI Kota Cilegon',array['PMI dan Kepalangmerahan','Manajemen Relawan'],'Pelatih Terlatih PMI'),
('44444444-4444-4444-4444-000000000002','Areis Indrawan','L','0813-2222-3333','areis@pmicilegon.or.id','PMI Kota Cilegon',array['Posko','Pengantar Pelaporan','Mekanisme Alur Informasi'],'Pelatih Terlatih PMI'),
('44444444-4444-4444-4444-000000000003','Prawoto','L','0813-3333-4444','prawoto@pmicilegon.or.id','PMI Provinsi Banten',array['Mekanisme dan Alur Informasi Eksternal'],'Pelatih PMI'),
('44444444-4444-4444-4444-000000000004','Hady Prasetyo','L','0813-4444-5555','hady@pmicilegon.or.id','PMI Kota Cilegon',array['Sarana dan Prasarana','Logistik'],'Pelatih PMI'),
('44444444-4444-4444-4444-000000000005','Rina Utami','P','0812-5555-6666','rina@pmipusat.or.id','Badan Diklat PMI Pusat',array['Prosedur Diklat','Kurikulum','Penilaian'],'Master Trainer PMI'),
('44444444-4444-4444-4444-000000000006','Safithri Dewi','P','0812-6666-7777','safithri@pmiprovbanten.or.id','PMI Provinsi Banten',array['Komunikasi Efektif','Micro Teaching'],'Pelatih PMI')
on conflict (id) do nothing;

-- ---------- 24 Dokumen kelengkapan register ----------
insert into public.checklist_items (code, name, category, sort_order) values
('DOC-01','Album pelatihan','adm',1),('DOC-02','Analisa kebutuhan','adm',2),
('DOC-03','Biodata fasilitator','adm',3),('DOC-04','Biodata peserta','adm',4),
('DOC-05','Daftar hadir peserta','adm',5),('DOC-06','Daftar hadir fasilitator','adm',6),
('DOC-07','Album pelatihan (dokumentasi)','adm',7),('DOC-08','Info kit','adm',8),
('DOC-09','Jadwal pelatihan','adm',9),('DOC-10','Katalog pelatihan','adm',10),
('DOC-11','Kerangka acuan (TOR)','adm',11),('DOC-12','Laporan pelatihan','laporan',12),
('DOC-13','Lembar evaluasi pembelajaran','laporan',13),('DOC-14','Lembar evaluasi perilaku','laporan',14),
('DOC-15','Kumpulan materi pelatihan','laporan',15),('DOC-16','Notulensi pelatihan','laporan',16),
('DOC-17','Rekapitulasi KAP','nilai',17),('DOC-18','Rekapitulasi nilai','nilai',18),
('DOC-19','Standar minimum kelulusan (SMK)','nilai',19),('DOC-20','Surat permohonan dan pemberitahuan','sertifikasi',20),
('DOC-21','Tabulasi akhir','nilai',21),('DOC-22','Tabulasi evaluasi harian','nilai',22),
('DOC-23','Tabulasi nilai sikap','nilai',23),('DOC-24','Uraian tugas panitia','adm',24)
on conflict (code) do nothing;

-- ---------- Aspek wawancara ----------
insert into public.interview_aspects (code, label, sort_order) values
('pemahaman','Pemahaman KSR & Kepalangmerahan',1),
('motivasi','Motivasi & Integritas',2),
('komitmen','Komitmen & Manajemen Waktu',3),
('mental','Kesiapan Mental & Tanggung Jawab',4),
('komunikasi','Komunikasi & Kerja Sama Tim',5)
on conflict (code) do nothing;

-- ---------- Pertanyaan evaluasi ----------
insert into public.evaluation_questions (form_type, code, label, sort_order) values
('harian_umum','u1','Bagaimana keadaan Anda hari ini?',1),
('harian_umum','u2','Bagaimana pelayanan panitia hari ini?',2),
('harian_umum','u3','Bagaimana fasilitas yang disediakan oleh panitia selama pelatihan?',3),
('harian_umum','u4','Bagaimana keefisienan waktu yang diterapkan oleh panitia?',4),
('harian_umum','u5','Bagaimana pemahaman Anda terkait materi yang disampaikan oleh instruktur selama pelatihan?',5),
('harian_pelatih','p1','Penguasaan Materi',1),
('harian_pelatih','p2','Pengelolaan Waktu',2),
('harian_pelatih','p3','Sistematika Penyajian',3),
('harian_pelatih','p4','Penggunaan Metode dan Alat Bantu',4),
('harian_pelatih','p5','Penggunaan Media, Alat Bantu dan Slide Power Point',5),
('harian_pelatih','p6','Empati, Gaya dan Sikap terhadap Peserta',6),
('harian_pelatih','p7','Penggunaan Bahasa dan Volume Suara',7),
('harian_pelatih','p8','Pemberian Motivasi Belajar kepada Peserta',8),
('harian_pelatih','p9','Pencapaian Tujuan Pembelajaran Umum',9),
('harian_pelatih','p10','Kesempatan Tanya Jawab',10),
('harian_pelatih','p11','Kemampuan Penyajian',11),
('harian_pelatih','p12','Kerapihan Pakaian',12),
('harian_pelatih','p13','Kerjasama Antar Tim Pengajar',13),
('akhir','a1','Bagaimana perasaan Anda selama pelatihan?',1),
('akhir','a2','Bagaimana kesesuaian materi yang diberikan dengan kebutuhan Anda?',2),
('akhir','a3','Bagaimana manajemen waktu yang ada di pelatihan ini?',3),
('akhir','a4','Bagaimana tingkat pemahaman Anda terhadap materi yang disampaikan selama pelatihan ini?',4),
('akhir','a5','Bagaimana pelayanan yang diberikan oleh panitia selama pelatihan?',5),
('akhir','a6','Bagaimana kesesuaian materi dan keterampilan yang dimiliki dengan cara penyampaiannya?',6),
('akhir','a7','Bagaimana metode yang digunakan dalam menyampaikan materi?',7),
('akhir','a8','Bagaimana pengaturan waktu dalam pelatihan ini?',8),
('akhir','a9','Bagaimana pemilihan dan partisipasi peserta dalam pelatihan ini?',9),
('akhir','a10','Bagaimana pelaksanaan secara keseluruhan?',10)
on conflict (form_type, code) do nothing;

-- ---------- Kegiatan contoh ----------
insert into public.kegiatan (id, training_id, organization_id, unit_id, code, name, batch, start_date, end_date, location, mode, status, target_participants, budget, pic_name, pic_phone, notes) values
('55555555-5555-5555-5555-000000000001','33333333-3333-3333-3333-000000000001','11111111-1111-1111-1111-000000000003','22222222-2222-2222-2222-000000000001','KEG-2026-KSR-01','Diklat Dasar KSR PMI Unit Universitas Al-Khairiyah Cilegon 2026','Angkatan 2026','2026-11-10','2026-11-24','Aula Universitas Al-Khairiyah Cilegon','hybrid','completed',30,18500000,'Embay Bahriyah, S.Ag., M.Si','0812-1111-2222','Diklat 70 JPL, metode blended learning.'),
('55555555-5555-5555-5555-000000000002','33333333-3333-3333-3333-000000000003','11111111-1111-1111-1111-000000000003','22222222-2222-2222-2222-000000000002','KEG-2026-POSKO-01','Pelatihan Spesialisasi Posko PMI Kota Cilegon','Angkatan 1','2026-12-08','2026-12-13','Markas PMI Kota Cilegon','offline','ongoing',20,9500000,'Areis Indrawan','0813-2222-3333','Fokus pengelolaan posko dan mekanisme pelaporan.'),
('55555555-5555-5555-5555-000000000003','33333333-3333-3333-3333-000000000001','11111111-1111-1111-1111-000000000003','22222222-2222-2222-2222-000000000001','KEG-2027-KSR-01','Diklat Dasar KSR PMI Unit Universitas Al-Khairiyah Cilegon 2027','Angkatan 2027','2027-02-01','2027-02-14','Aula Universitas Al-Khairiyah Cilegon','hybrid','registration',40,21000000,'Komandan KSR Unival','0254-123456','Pendaftaran dibuka untuk mahasiswa aktif semester 2-6.')
on conflict (code) do nothing;

insert into public.kegiatan_trainers (kegiatan_id, trainer_id, role) values
('55555555-5555-5555-5555-000000000001','44444444-4444-4444-4444-000000000001','utama'),
('55555555-5555-5555-5555-000000000001','44444444-4444-4444-4444-000000000002','utama'),
('55555555-5555-5555-5555-000000000001','44444444-4444-4444-4444-000000000004','utama'),
('55555555-5555-5555-5555-000000000001','44444444-4444-4444-4444-000000000003','asisten'),
('55555555-5555-5555-5555-000000000002','44444444-4444-4444-4444-000000000002','utama'),
('55555555-5555-5555-5555-000000000002','44444444-4444-4444-4444-000000000004','utama'),
('55555555-5555-5555-5555-000000000002','44444444-4444-4444-4444-000000000006','pendamping')
on conflict (kegiatan_id, trainer_id) do nothing;

insert into public.sessions (kegiatan_id, day_no, session_no, date, start_time, end_time, material_code, material_name, jpl, trainer_id, method) values
('55555555-5555-5555-5555-000000000001',1,1,'2026-11-10','08:00','12:00','O.842340.028.01','Menyosialisasikan Misi dan Layanan Organisasi',4,'44444444-4444-4444-4444-000000000001','Ceramah & diskusi'),
('55555555-5555-5555-5555-000000000001',1,2,'2026-11-10','13:00','15:30','O.842340.048.01','Mengoptimalkan Kerja Relawan',4,'44444444-4444-4444-4444-000000000001','Studi kasus'),
('55555555-5555-5555-5555-000000000001',2,1,'2026-11-11','08:00','10:00','P.85SOF00.017.1','Membangun Kemampuan Berkomunikasi yang Efektif',2,'44444444-4444-4444-4444-000000000006','Role play'),
('55555555-5555-5555-5555-000000000001',2,2,'2026-11-11','10:15','12:15','P.85SOF00.020.1','Mengembangkan Kemampuan Dasar Dalam Memimpin Kelompok Kecil',2,'44444444-4444-4444-4444-000000000003','Simulasi'),
('55555555-5555-5555-5555-000000000001',3,1,'2026-11-12','08:00','13:00','O.842340.026.01','Memberi Layanan Tanggap Darurat',6,'44444444-4444-4444-4444-000000000002','Simulasi lapangan'),
('55555555-5555-5555-5555-000000000001',4,1,'2026-11-13','08:00','16:00','O.842340.052.01','Melakukan Pertolongan Pertama',11,'44444444-4444-4444-4444-000000000002','Praktik keterampilan'),
('55555555-5555-5555-5555-000000000001',5,1,'2026-11-14','08:00','15:00','O.842340.052.01','Melakukan Pertolongan Pertama (lanjutan)',11,'44444444-4444-4444-4444-000000000004','Praktik & uji keterampilan'),
('55555555-5555-5555-5555-000000000002',1,1,'2026-12-08','08:00','12:00','POSKO-01','Manajemen Posko PMI',4,'44444444-4444-4444-4444-000000000002','Ceramah & diskusi'),
('55555555-5555-5555-5555-000000000002',2,1,'2026-12-09','08:00','12:00','POSKO-02','Mekanisme Posko & Pengantar Pelaporan',4,'44444444-4444-4444-4444-000000000002','Praktik aplikasi'),
('55555555-5555-5555-5555-000000000002',3,1,'2026-12-10','08:00','12:00','POSKO-03','Sarana dan Prasarana Posko',4,'44444444-4444-4444-4444-000000000004','Ceramah');

-- ---------- Peserta contoh ----------
insert into public.registrations (id, kegiatan_id, reg_no, full_name, gender, birth_place, education, institution, origin, phone, email, status) values
('66666666-6666-6666-6666-000000000001','55555555-5555-5555-5555-000000000001','REG-KSR26-001','Sumardi','L','Cilegon','SMA','Universitas Al-Khairiyah','Kabupaten Tangerang','0812-0000-0001','sumardi@example.com','accepted'),
('66666666-6666-6666-6666-000000000002','55555555-5555-5555-5555-000000000001','REG-KSR26-002','Nurul Aisyah','P','Serang','SMA','Universitas Al-Khairiyah','Kota Cilegon','0812-0000-0002','nurul@example.com','accepted'),
('66666666-6666-6666-6666-000000000003','55555555-5555-5555-5555-000000000001','REG-KSR26-003','Rizky Ramadhan','L','Cilegon','SMK','Universitas Al-Khairiyah','Kota Cilegon','0812-0000-0003','rizky@example.com','accepted'),
('66666666-6666-6666-6666-000000000004','55555555-5555-5555-5555-000000000001','REG-KSR26-004','Dewi Lestari','P','Cilegon','SMA','Universitas Al-Khairiyah','Kota Serang','0812-0000-0004','dewi@example.com','accepted'),
('66666666-6666-6666-6666-000000000005','55555555-5555-5555-5555-000000000001','REG-KSR26-005','Fajar Nugraha','L','Pandeglang','SMA','Universitas Al-Khairiyah','Kota Tangerang Selatan','0812-0000-0005','fajar@example.com','accepted'),
('66666666-6666-6666-6666-000000000006','55555555-5555-5555-5555-000000000001','REG-KSR26-006','Siti Nurhaliza','P','Serang','SMA','Universitas Al-Khairiyah','Kota Tangerang','0812-0000-0006','siti@example.com','accepted'),
('66666666-6666-6666-6666-000000000007','55555555-5555-5555-5555-000000000001','REG-KSR26-007','Andi Saputra','L','Cilegon','SMA','Universitas Al-Khairiyah','Kabupaten Serang','0812-0000-0007','andi@example.com','accepted'),
('66666666-6666-6666-6666-000000000008','55555555-5555-5555-5555-000000000001','REG-KSR26-008','Maya Puspita','P','Cilegon','SMA','Universitas Al-Khairiyah','Kota Cilegon','0812-0000-0008','maya@example.com','accepted'),
('66666666-6666-6666-6666-000000000009','55555555-5555-5555-5555-000000000001','REG-KSR26-009','Ahmad Fauzi','L','Cilegon','SMA','Universitas Al-Khairiyah','Kabupaten Serang','0812-0000-0009','ahmad@example.com','accepted'),
('66666666-6666-6666-6666-000000000010','55555555-5555-5555-5555-000000000001','REG-KSR26-010','Putri Handayani','P','Cilegon','SMA','Universitas Al-Khairiyah','Kota Cilegon','0812-0000-0010','putri@example.com','accepted'),
('66666666-6666-6666-6666-000000000011','55555555-5555-5555-5555-000000000001','REG-KSR26-011','Bayu Setiawan','L','Cilegon','SMK','Universitas Al-Khairiyah','Kota Cilegon','0812-0000-0011','bayu@example.com','accepted'),
('66666666-6666-6666-6666-000000000012','55555555-5555-5555-5555-000000000001','REG-KSR26-012','Intan Permata','P','Cilegon','SMA','Universitas Al-Khairiyah','Kota Serang','0812-0000-0012','intan@example.com','accepted'),
('66666666-6666-6666-6666-000000000013','55555555-5555-5555-5555-000000000001','REG-KSR26-013','Reza Fahlevi','L','Cilegon','SMA','Universitas Al-Khairiyah','Kota Cilegon','0812-0000-0013','reza@example.com','accepted'),
('66666666-6666-6666-6666-000000000014','55555555-5555-5555-5555-000000000001','REG-KSR26-014','Lina Marlina','P','Cilegon','SMA','Universitas Al-Khairiyah','Kota Tangerang','0812-0000-0014','lina@example.com','accepted'),
('66666666-6666-6666-6666-000000000015','55555555-5555-5555-5555-000000000001','REG-KSR26-015','Hendra Gunawan','L','Cilegon','SMA','Universitas Al-Khairiyah','Kabupaten Tangerang','0812-0000-0015','hendra@example.com','accepted'),
('66666666-6666-6666-6666-000000000016','55555555-5555-5555-5555-000000000001','REG-KSR26-016','Wulan Sari','P','Cilegon','SMA','Universitas Al-Khairiyah','Kota Cilegon','0812-0000-0016','wulan@example.com','accepted')
on conflict do nothing;

-- ---------- Nilai KAP, sikap, tes, kehadiran, simulasi ----------
insert into public.kap_records (kegiatan_id, registration_id, date, aspect, score)
select '55555555-5555-5555-5555-000000000001', b.id, d.d, a.aspect,
  case a.aspect
    when 'pengetahuan' then round((68 + (b.rn * 13 % 27))::numeric, 2)
    when 'sikap' then round((74 + (b.rn * 7 % 21))::numeric, 2)
    else round((70 + (b.rn * 11 % 25))::numeric, 2)
  end
from (select id, row_number() over (order by reg_no) as rn from public.registrations
      where kegiatan_id = '55555555-5555-5555-5555-000000000001') b
cross join (values ('2026-11-10'::date),('2026-11-11'::date),('2026-11-12'::date),('2026-11-13'::date),('2026-11-14'::date)) as d(d)
cross join (values ('pengetahuan'),('sikap'),('keterampilan')) as a(aspect)
on conflict (registration_id, date, aspect) do nothing;

insert into public.attitude_scores (kegiatan_id, registration_id, date, disiplin, kesopanan, motivasi, kerjasama, kreativitas)
select '55555555-5555-5555-5555-000000000001', b.id, d.d,
  round((76 + (b.rn * 5 % 19))::numeric, 2), round((78 + (b.rn * 3 % 15))::numeric, 2),
  round((75 + (b.rn * 7 % 22))::numeric, 2), round((80 + (b.rn * 2 % 14))::numeric, 2),
  round((73 + (b.rn * 9 % 20))::numeric, 2)
from (select id, row_number() over (order by reg_no) as rn from public.registrations
      where kegiatan_id = '55555555-5555-5555-5555-000000000001') b
cross join (values ('2026-11-10'::date),('2026-11-11'::date),('2026-11-12'::date)) as d(d)
on conflict (registration_id, date) do nothing;

insert into public.test_results (kegiatan_id, registration_id, kind, date, correct, total_questions, score)
select '55555555-5555-5555-5555-000000000001', b.id, 'pretest', '2026-11-10',
  14 + (b.rn % 7), 26, round(((14 + (b.rn % 7))::numeric / 26) * 100, 2)
from (select id, row_number() over (order by reg_no) as rn from public.registrations
      where kegiatan_id = '55555555-5555-5555-5555-000000000001') b;

insert into public.test_results (kegiatan_id, registration_id, kind, date, correct, total_questions, score)
select '55555555-5555-5555-5555-000000000001', b.id, 'posttest', '2026-11-14',
  20 + (b.rn % 6), 26, round(((20 + (b.rn % 6))::numeric / 26) * 100, 2)
from (select id, row_number() over (order by reg_no) as rn from public.registrations
      where kegiatan_id = '55555555-5555-5555-5555-000000000001') b;

insert into public.attendance (kegiatan_id, registration_id, date, status)
select '55555555-5555-5555-5555-000000000001', r.id, d.d, 'hadir'
from public.registrations r
cross join (values ('2026-11-10'::date),('2026-11-11'::date),('2026-11-12'::date),('2026-11-13'::date),('2026-11-14'::date)) as d(d)
where r.kegiatan_id = '55555555-5555-5555-5555-000000000001'
on conflict (registration_id, date) do nothing;

insert into public.simulation_scores (kegiatan_id, registration_id, sim_no, score)
select '55555555-5555-5555-5555-000000000001', x.id, x.sim,
  round((74 + (x.rn * 7 % 23))::numeric, 2)
from (select r.id, s.sim, row_number() over (order by r.reg_no, s.sim) as rn
      from public.registrations r cross join (values (1),(2)) as s(sim)
      where r.kegiatan_id = '55555555-5555-5555-5555-000000000001') x
on conflict (registration_id, sim_no) do nothing;

-- ---------- Nilai akhir (bobot 40/20/40, SMK 76,57) ----------
insert into public.final_assessments (kegiatan_id, registration_id, knowledge_score, attitude_score, skill_score, final_score, threshold, is_passed)
select '55555555-5555-5555-5555-000000000001', r.id,
  round(avg(k.score) filter (where k.aspect='pengetahuan'), 2),
  round(avg(k.score) filter (where k.aspect='sikap'), 2),
  round(avg(k.score) filter (where k.aspect='keterampilan'), 2),
  round(avg(k.score) filter (where k.aspect='pengetahuan')*0.4
      + avg(k.score) filter (where k.aspect='sikap')*0.2
      + avg(k.score) filter (where k.aspect='keterampilan')*0.4, 2),
  76.57,
  round(avg(k.score) filter (where k.aspect='pengetahuan')*0.4
      + avg(k.score) filter (where k.aspect='sikap')*0.2
      + avg(k.score) filter (where k.aspect='keterampilan')*0.4, 2) >= 76.57
from public.registrations r join public.kap_records k on k.registration_id = r.id
where r.kegiatan_id = '55555555-5555-5555-5555-000000000001'
group by r.id
on conflict (registration_id) do update set
  knowledge_score = excluded.knowledge_score, attitude_score = excluded.attitude_score,
  skill_score = excluded.skill_score, final_score = excluded.final_score,
  threshold = excluded.threshold, is_passed = excluded.is_passed, computed_at = now();

-- ---------- Kelengkapan dokumen & sertifikat ----------
insert into public.compliance_documents (kegiatan_id, checklist_code, status, reviewer_stage)
select '55555555-5555-5555-5555-000000000001', c.code,
  case when c.sort_order <= 17 then 'verified' when c.sort_order <= 21 then 'uploaded' else 'missing' end,
  'kota'
from public.checklist_items c
on conflict (kegiatan_id, checklist_code) do nothing;

insert into public.certificates (kegiatan_id, registration_id, pin_number, status)
select '55555555-5555-5555-5555-000000000001', x.id, 'PIN-KSR26-' || lpad(x.rn::text, 4, '0'), 'draft'
from (select id, row_number() over (order by reg_no) as rn from public.registrations
      where kegiatan_id = '55555555-5555-5555-5555-000000000001') x
on conflict (registration_id) do nothing;

-- ---------- Catatan ----------
-- Akun demo (admin@/pelatih@/relawan@diklatpmi.test, kata sandi Simdiklat2026!)
-- dibuat melalui Supabase Auth Admin API, bukan lewat SQL migrasi, agar
-- hash kata sandi konsisten dengan kebijakan Supabase Auth.
