-- Tugas akses Drive: `assessment_tasks.scope` perlu menerima 'drive'.
--
-- Tugas jenis ini tidak memakai halaman input nilai bertoken; penginput
-- membuka folder Drive kegiatan langsung. Tanpa nilai scope baru, pencatatan
-- akses dari halaman kegiatan selalu ditolak check constraint.
--
-- Sudah diterapkan live pada 2026-12-11; migrasi ini mencatatnya untuk
-- lingkungan baru.

alter table public.assessment_tasks
  drop constraint if exists assessment_tasks_scope_check;

alter table public.assessment_tasks
  add constraint assessment_tasks_scope_check
  check (scope in ('kap', 'pretest', 'posttest', 'harian', 'simulasi', 'sikap', 'akhir', 'semua', 'drive'));
