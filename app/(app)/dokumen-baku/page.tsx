import { ExternalLink, FolderOpen, Table2 } from "lucide-react";
import { requireStaff } from "@/lib/auth";
import { PageHeader, SectionCard } from "@/components/ui/page";
import { DOKUMEN_BAKU, DRIVE_INDUK, SUBFOLDER, hitungPerSubfolder } from "@/lib/drive/baku";
import { driveEmail, driveSiap } from "@/lib/drive/google";

export const metadata = { title: "Dokumen Baku" };

/**
 * Daftar dokumen baku yang dipakai setiap kegiatan.
 *
 * Halaman ini menjawab "format baku itu seperti apa": panitia bisa membuka
 * dokumen aslinya di Drive, membandingkannya dengan lembar isian sistem, lalu
 * memastikan kegiatan baru tidak memakai template yang salah.
 */
export default async function DokumenBakuPage() {
  await requireStaff();
  const sub = hitungPerSubfolder();

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Pengaturan"
        title="Dokumen Baku Kegiatan"
        description="Setiap kegiatan baru memakai dokumen yang sama persis dengan folder DATA di Drive PMI Kota Cilegon. Folder kegiatan disalin dari daftar ini."
      >
        <a
          href={`https://drive.google.com/drive/folders/${DRIVE_INDUK.data}`}
          target="_blank"
          rel="noreferrer"
          className="btn-secondary text-sm"
        >
          <FolderOpen className="h-4 w-4" /> Buka folder DATA
        </a>
      </PageHeader>

      <div className="rounded-xl border border-ink-200 bg-white p-4 text-sm">
        <p className="font-medium text-ink-900">
          {DOKUMEN_BAKU.length} dokumen baku dalam {SUBFOLDER.length} subfolder
        </p>
        <p className="mt-1 text-xs text-ink-500">
          {driveSiap()
            ? `Pembuatan otomatis aktif. Folder induk DATA harus dibagikan ke ${driveEmail() ?? "service account"} sebagai Editor.`
            : "Pembuatan otomatis belum aktif (kredensial Google Drive belum dipasang). Gunakan “Tempel tautan” di halaman kegiatan — salin folder contoh lalu ganti namanya."}
        </p>
        <div className="mt-3 grid gap-2 sm:grid-cols-3">
          {sub.map((s) => (
            <div key={s.key} className="rounded-lg bg-ink-50 px-3 py-2">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-500">{s.nama}</p>
              <p className="text-xs text-ink-700">{s.jumlah} dokumen</p>
            </div>
          ))}
        </div>
      </div>

      {SUBFOLDER.map((s) => (
        <SectionCard key={s.key} title={s.nama} description={s.keterangan} bodyClassName="p-0">
          <ul className="divide-y divide-ink-100">
            {DOKUMEN_BAKU.filter((d) => d.subfolder === s.key).map((d) => (
              <li key={d.key} className="flex flex-wrap items-center gap-2 px-4 py-2.5">
                <span className="text-sm text-ink-900">{d.nama}</span>
                {d.formatKerja && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-sky-100 px-1.5 py-0.5 text-[10px] font-medium text-sky-800">
                    <Table2 className="h-2.5 w-2.5" /> format lembar isian
                  </span>
                )}
                <span className="text-xs text-ink-400">{d.keterangan}</span>
                {d.fileId && (
                  <a
                    href={`https://drive.google.com/file/d/${d.fileId}/view`}
                    target="_blank"
                    rel="noreferrer"
                    className="ml-auto inline-flex items-center gap-1 text-xs text-sky-700 hover:underline"
                  >
                    buka <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </li>
            ))}
          </ul>
        </SectionCard>
      ))}
    </div>
  );
}
