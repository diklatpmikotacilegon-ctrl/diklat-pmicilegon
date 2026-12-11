import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { tarikPesertaDariDrive } from "@/lib/drive/tarik";

/**
 * Sinkronisasi berkala: tarik tabel peserta dari Drive untuk semua kegiatan
 * yang punya folder tertaut.
 *
 * Dipanggil oleh Vercel Cron (lihat `vercel.json`) atau manual oleh admin
 * dengan header `authorization: Bearer $CRON_SECRET`. Tanpa `CRON_SECRET`
 * endpoint menolak semua permintaan agar tidak ada jalur tulis publik.
 *
 * Prinsip keamanan: endpoint ini memakai service role, jadi ia TIDAK boleh
 * menerima parameter yang menentukan kegiatan mana yang disentuh — daftar
 * kegiatan dibaca dari database, bukan dari request.
 */
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: Request) {
  const rahasia = process.env.CRON_SECRET;
  const header = req.headers.get("authorization") ?? "";
  if (!rahasia || header !== `Bearer ${rahasia}`) {
    return NextResponse.json({ ok: false, pesan: "Tidak berwenang." }, { status: 401 });
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const kunci = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !kunci) {
    return NextResponse.json(
      { ok: false, pesan: "SUPABASE_SERVICE_ROLE_KEY belum dipasang." },
      { status: 503 }
    );
  }

  const db = createClient(url, kunci, { auth: { persistSession: false } });

  const { data: daftar, error } = await db
    .from("kegiatan")
    .select("id, name, drive_folder_id")
    .not("drive_folder_id", "is", null)
    .in("status", ["registration", "ongoing"])
    .limit(50);

  if (error) {
    return NextResponse.json({ ok: false, pesan: error.message }, { status: 500 });
  }

  const hasil: { kegiatan: string; pesan: string }[] = [];
  for (const k of (daftar ?? []) as { id: string; name: string }[]) {
    const r = await tarikPesertaDariDrive(k.id, db, { hanyaTabelBaku: true });
    hasil.push({ kegiatan: k.name, pesan: r.pesan });
  }

  return NextResponse.json({
    ok: true,
    waktu: new Date().toISOString(),
    diproses: hasil.length,
    hasil,
  });
}
