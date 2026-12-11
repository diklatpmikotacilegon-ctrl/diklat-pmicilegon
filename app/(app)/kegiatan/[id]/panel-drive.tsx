"use client";

import { useActionState, useState } from "react";
import {
  Check,
  CloudUpload,
  Copy,
  DownloadCloud,
  ExternalLink,
  FolderOpen,
  Link2,
  Loader2,
  Share2,
  Unlink,
  UploadCloud,
} from "lucide-react";
import {
  buatFolderKegiatan,
  buatTugasDrive,
  cerminPesertaDrive,
  lepasFolder,
  tarikPesertaDrive,
  tautkanFolderManual,
} from "@/app/actions/drive";
import type { ActionState } from "@/app/actions/diklat";
import { hitungPerSubfolder } from "@/lib/drive/baku";

function Pesan({ state }: { state: ActionState }) {
  if (!state?.message) return null;
  return (
    <p
      role="status"
      className={`flex items-start gap-1.5 text-sm ${state.ok ? "text-emerald-700" : "text-red-600"}`}
    >
      {state.ok && <Check className="mt-0.5 h-4 w-4 shrink-0" />}
      {state.message}
    </p>
  );
}

function tombolSalin(teks: string) {
  void navigator.clipboard?.writeText(teks);
}

/**
 * Panel Drive pada halaman kegiatan.
 *
 * Tiga keadaan yang ditangani:
 *  1. belum ada folder  → buat otomatis (bila kredensial ada) atau tempel
 *     tautan folder yang dibuat panitia;
 *  2. folder sudah ada  → tampilkan subfolder baku, tautan, dan tombol
 *     berbagi ke penginput tanpa akun;
 *  3. folder manual     → tetap bisa dilepas/diganti tanpa menghapus isi Drive.
 */
export function PanelDrive({
  kegiatanId,
  kegiatanNama,
  folderUrl,
  manual,
  driveAktif,
  driveEmail,
  dokumen,
  admin,
}: {
  kegiatanId: string;
  kegiatanNama: string;
  folderUrl: string | null;
  manual: boolean;
  driveAktif: boolean;
  driveEmail: string | null;
  dokumen: { kunci: string; nama: string; subfolder: string; file_id?: string | null; web_view_link: string | null }[];
  admin: boolean;
}) {
  const [buatState, buat, buatPending] = useActionState(buatFolderKegiatan, null);
  const [tautState, taut, tautPending] = useActionState(tautkanFolderManual, null);
  const [lepasState, lepas, lepasPending] = useActionState(lepasFolder, null);
  const [tugasState, tugas, tugasPending] = useActionState(buatTugasDrive, null);
  const [tarikState, tarik, tarikPending] = useActionState(tarikPesertaDrive, null);
  const [cerminState, cermin, cerminPending] = useActionState(cerminPesertaDrive, null);
  const [filePilih, setFilePilih] = useState("");
  const [mode, setMode] = useState<"otomatis" | "manual">("otomatis");
  const [berbagi, setBerbagi] = useState(false);

  const sub = hitungPerSubfolder();

  if (!folderUrl) {
    return (
      <div className="space-y-3">
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs text-amber-900">
          <p className="font-semibold">Folder Drive untuk kegiatan ini belum dibuat.</p>
          <p className="mt-0.5">
            Folder baku berisi {sub.reduce((a, s) => a + s.jumlah, 0)} dokumen dalam {sub.length} subfolder
            ({sub.map((s) => s.nama).join(", ")}).
          </p>
        </div>

        {admin && (
          <>
            <div className="flex gap-1.5">
              {(
                [
                  ["otomatis", "Buat otomatis", CloudUpload],
                  ["manual", "Tempel tautan", Link2],
                ] as const
              ).map(([k, label, Ikon]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setMode(k)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium ${
                    mode === k
                      ? "border-pmi-700 bg-pmi-700 text-white"
                      : "border-ink-200 bg-white text-ink-600 hover:bg-ink-50"
                  }`}
                >
                  <Ikon className="h-3.5 w-3.5" /> {label}
                </button>
              ))}
            </div>

            {mode === "otomatis" ? (
              <form action={buat} className="space-y-2">
                <input type="hidden" name="kegiatan_id" value={kegiatanId} />
                <p className="text-[11px] text-ink-500">
                  {driveAktif
                    ? "Sistem akan membuat folder, tiga subfolder baku, lalu menyalin semua dokumen template."
                    : "Kredensial Google Drive belum dipasang di server, jadi pembuatan otomatis belum bisa berjalan. Pakai “Tempel tautan”, atau minta admin teknis memasang service account."}
                </p>
                {driveEmail && (
                  <p className="text-[11px] text-ink-400">
                    Bagikan folder induk DATA ke <span className="font-mono">{driveEmail}</span> (Editor) agar
                    penyalinan diizinkan.
                  </p>
                )}
                <div className="flex items-center gap-3">
                  <button
                    type="submit"
                    className="btn-primary text-sm"
                    disabled={buatPending || !driveAktif}
                  >
                    {buatPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <CloudUpload className="h-4 w-4" />}
                    {buatPending ? "Membuat…" : "Buat folder + salin template"}
                  </button>
                  <Pesan state={buatState} />
                </div>
              </form>
            ) : (
              <form action={taut} className="space-y-2">
                <input type="hidden" name="kegiatan_id" value={kegiatanId} />
                <label className="block">
                  <span className="label">Tautan folder Drive</span>
                  <input
                    className="input"
                    name="tautan"
                    required
                    placeholder="https://drive.google.com/drive/folders/…"
                  />
                  <span className="mt-1 block text-[11px] text-ink-400">
                    Salin folder contoh “DIKLAT UNIVAL 2026”, ganti namanya, lalu tempel tautannya di sini.
                  </span>
                </label>
                <div className="flex items-center gap-3">
                  <button type="submit" className="btn-secondary text-sm" disabled={tautPending}>
                    {tautPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Link2 className="h-4 w-4" />}
                    {tautPending ? "Menyimpan…" : "Tautkan folder"}
                  </button>
                  <Pesan state={tautState} />
                </div>
              </form>
            )}
          </>
        )}
        {!admin && <p className="text-xs text-ink-400">Hanya admin yang dapat menyiapkan folder Drive.</p>}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2">
        <FolderOpen className="h-4 w-4 text-emerald-700" />
        <span className="text-xs font-medium text-emerald-900">
          Folder Drive {manual ? "(dibuat manual)" : "(otomatis)"} · {dokumen.length || "—"} dokumen tercatat
        </span>
        <div className="ml-auto flex items-center gap-1.5">
          <a href={folderUrl} target="_blank" rel="noreferrer" className="btn-secondary text-xs">
            <ExternalLink className="h-3.5 w-3.5" /> Buka Drive
          </a>
          <button type="button" className="btn-ghost text-xs" onClick={() => tombolSalin(folderUrl)}>
            <Copy className="h-3.5 w-3.5" /> Salin tautan
          </button>
          <button type="button" className="btn-ghost text-xs" onClick={() => setBerbagi((v) => !v)}>
            <Share2 className="h-3.5 w-3.5" /> Bagikan
          </button>
        </div>
      </div>

      <div className="grid gap-2 sm:grid-cols-3">
        {sub.map((s) => (
          <div key={s.key} className="rounded-lg border border-ink-200 bg-white px-3 py-2">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-500">{s.nama}</p>
            <p className="mt-0.5 text-xs text-ink-700">
              {dokumen.filter((d) => d.subfolder === s.key).length || s.jumlah} dokumen
            </p>
            <p className="mt-1 text-[10px] leading-tight text-ink-400">{s.keterangan}</p>
          </div>
        ))}
      </div>

      {berbagi && (
        <form action={tugas} className="grid gap-2 rounded-lg border border-sky-200 bg-sky-50 p-3 sm:grid-cols-3">
          <input type="hidden" name="kegiatan_id" value={kegiatanId} />
          <p className="text-xs text-sky-900 sm:col-span-3">
            Catat siapa yang diberi akses ke folder <span className="font-medium">{kegiatanNama}</span>. Tautan
            Drive-nya tetap satu (di atas) — penginput tanpa akun membuka folder dan mengisi spreadsheet di sana.
          </p>
          <label className="block">
            <span className="label">Nama penginput *</span>
            <input className="input h-9 text-sm" name="assignee_name" required placeholder="mis. Sdr. Andi" />
          </label>
          <label className="block">
            <span className="label">Nomor HP / WA</span>
            <input className="input h-9 text-sm" name="assignee_phone" placeholder="08…" />
          </label>
          <label className="block">
            <span className="label">Yang diisi</span>
            <select className="input h-9 text-sm" name="jenis" defaultValue="peserta">
              <option value="peserta">Data peserta</option>
              <option value="nilai">Nilai &amp; transkip</option>
              <option value="laporan">Laporan</option>
            </select>
          </label>
          <div className="flex items-center gap-3 sm:col-span-3">
            <button type="submit" className="btn-primary text-sm" disabled={tugasPending}>
              {tugasPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Share2 className="h-4 w-4" />}
              {tugasPending ? "Menyimpan…" : "Catat akses penginput"}
            </button>
            <Pesan state={tugasState} />
          </div>
        </form>
      )}

      <div className="rounded-lg border border-violet-200 bg-violet-50 p-3">
        <p className="flex items-center gap-1.5 text-xs font-semibold text-violet-900">
          <DownloadCloud className="h-3.5 w-3.5" /> Tarik data dari Drive
        </p>
        <p className="mt-0.5 text-[11px] leading-snug text-violet-800">
          Penginput mengisi tabel peserta langsung di spreadsheet Drive, lalu sistem membaca berkasnya di sini.
          Baris dicocokkan lewat NIK (atau nama bila NIK kosong) — yang sudah ada diperbarui, yang baru
          ditambahkan sebagai pendaftar.
        </p>
        <form action={tarik} className="mt-2 flex flex-wrap items-end gap-2">
          <input type="hidden" name="kegiatan_id" value={kegiatanId} />
          <label className="min-w-56 flex-1">
            <span className="label">Berkas di folder kegiatan</span>
            <select
              className="input h-9 text-sm"
              name="file_id"
              value={filePilih}
              onChange={(e) => setFilePilih(e.target.value)}
            >
              <option value="">— pilih spreadsheet —</option>
              {dokumen
                // Semua berkas yang mungkin berisi tabel peserta: yang ditandai
                // `tabel_peserta`, dan berkas spreadsheet bernama umum.
                .filter(
                  (d) =>
                    d.kunci === "tabel_peserta" ||
                    /xlsx|xls|csv|spreadsheet|peserta|rekap|nilai/i.test(d.nama)
                )
                .map((d) => (
                  <option key={d.kunci} value={d.file_id ?? ""}>
                    {d.nama} · {d.subfolder}
                  </option>
                ))}
            </select>
          </label>
          <button type="submit" className="btn-secondary text-sm" disabled={tarikPending || !filePilih}>
            {tarikPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <DownloadCloud className="h-4 w-4" />}
            {tarikPending ? "Membaca…" : "Tarik peserta"}
          </button>
          <Pesan state={tarikState} />
        </form>
        <p className="mt-1 text-[10px] text-violet-700">
          Kredensial Drive belum dipasang? Tetap bisa: bagikan folder dengan “siapa pun yang memiliki
          tautan”, lalu sistem membaca spreadsheet pilihan di atas lewat ekspor publik.
        </p>

        <form action={cermin} className="mt-2 flex flex-wrap items-center gap-2 border-t border-violet-200 pt-2">
          <input type="hidden" name="kegiatan_id" value={kegiatanId} />
          <button type="submit" className="btn-ghost text-xs" disabled={cerminPending}>
            {cerminPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <UploadCloud className="h-3.5 w-3.5" />}
            {cerminPending ? "Menulis…" : "Cermin peserta ke Drive (CSV)"}
          </button>
          <Pesan state={cerminState} />
        </form>
      </div>

      {dokumen.length > 0 && (
        <details className="rounded-lg border border-ink-200 bg-white">
          <summary className="cursor-pointer px-3 py-2 text-xs font-medium text-ink-600">
            Daftar {dokumen.length} dokumen tersalin
          </summary>
          <ul className="divide-y divide-ink-100">
            {dokumen.map((d) => (
              <li key={d.kunci} className="flex flex-wrap items-center gap-2 px-3 py-1.5 text-xs">
                <span className="font-mono text-[10px] uppercase text-ink-400">{d.subfolder}</span>
                <span className="text-ink-800">{d.nama}</span>
                {d.web_view_link && (
                  <a
                    href={d.web_view_link}
                    target="_blank"
                    rel="noreferrer"
                    className="ml-auto text-sky-700 hover:underline"
                  >
                    buka
                  </a>
                )}
              </li>
            ))}
          </ul>
        </details>
      )}

      {admin && (
        <form action={lepas} className="flex items-center gap-3">
          <input type="hidden" name="kegiatan_id" value={kegiatanId} />
          <button type="submit" className="btn-ghost text-xs text-red-600" disabled={lepasPending}>
            {lepasPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Unlink className="h-3.5 w-3.5" />}
            Lepas tautan (Drive tidak dihapus)
          </button>
          <Pesan state={lepasState ?? tugasState} />
        </form>
      )}
    </div>
  );
}
