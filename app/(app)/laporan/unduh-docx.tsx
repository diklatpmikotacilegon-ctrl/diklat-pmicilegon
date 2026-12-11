"use client";

import { FileDown } from "lucide-react";

/** Tombol unduh dokumen Word untuk satu laporan. */
export function UnduhDocxButton({ reportId }: { reportId: string }) {
  return (
    <a
      href={`/api/laporan/${reportId}/docx`}
      className="btn-secondary text-xs"
      title="Unduh laporan sebagai dokumen Word (.docx)"
      download
    >
      <FileDown className="h-3.5 w-3.5" />
      Unduh Word
    </a>
  );
}
