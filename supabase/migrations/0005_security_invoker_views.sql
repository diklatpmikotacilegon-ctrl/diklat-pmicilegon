-- 0005_security_invoker_views.sql
-- Hardening: view mengikuti hak akses (RLS) pengguna yang memanggil, bukan pemilik view.
-- Sebelum ini, v_final_scores / v_profiles dieksekusi dengan hak owner (bypass RLS),
-- sehingga peserta yang punya akses SELECT ke view bisa membaca nilai peserta lain.

ALTER VIEW public.v_final_scores SET (security_invoker = true);
ALTER VIEW public.v_profiles    SET (security_invoker = true);
