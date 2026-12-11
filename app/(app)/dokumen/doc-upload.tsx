"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Download, Loader2, Trash2, Upload } from "lucide-react";
import {
  deleteComplianceFile,
  getDocumentDownloadUrl,
  uploadComplianceFile,
} from "@/app/actions/dokumen";

type DocMeta = {
  file_name: string | null;
  file_size: number | null;
  status: string;
};

function humanSize(bytes: number | null) {
  if (!bytes) return null;
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function DocUpload({
  kegiatanId,
  code,
  doc,
}: {
  kegiatanId: string;
  code: string;
  doc?: DocMeta;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const router = useRouter();

  const hasFile = Boolean(doc?.file_name) && doc?.status !== "missing";

  function submit(file: File) {
    const fd = new FormData();
    fd.set("kegiatan_id", kegiatanId);
    fd.set("checklist_code", code);
    fd.set("file", file);

    start(async () => {
      try {
        const res = await uploadComplianceFile(null, fd);
        setMsg({ ok: Boolean(res?.ok), text: res?.message ?? "" });
        if (res?.ok) router.refresh();
      } catch {
        setMsg({ ok: false, text: "Unggahan gagal. Periksa koneksi lalu coba lagi." });
      } finally {
        if (inputRef.current) inputRef.current.value = "";
      }
    });
  }

  function download() {
    start(async () => {
      try {
        const res = await getDocumentDownloadUrl(kegiatanId, code);
        if (res.ok && res.url) {
          window.open(res.url, "_blank", "noopener,noreferrer");
          setMsg(null);
        } else {
          setMsg({ ok: false, text: res.message ?? "Gagal membuka berkas." });
        }
      } catch {
        setMsg({ ok: false, text: "Gagal membuka berkas. Coba lagi." });
      }
    });
  }

  function remove() {
    if (!confirm("Hapus berkas ini? Status dokumen kembali ke belum ada.")) return;
    const fd = new FormData();
    fd.set("kegiatan_id", kegiatanId);
    fd.set("checklist_code", code);
    start(async () => {
      try {
        const res = await deleteComplianceFile(null, fd);
        setMsg({ ok: Boolean(res?.ok), text: res?.message ?? "" });
        if (res?.ok) router.refresh();
      } catch {
        setMsg({ ok: false, text: "Gagal menghapus berkas. Coba lagi." });
      }
    });
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex items-center gap-1">
        {hasFile && (
          <>
            <button
              onClick={download}
              disabled={pending}
              className="btn-ghost !px-2 !py-1 text-xs"
              title={`Unduh ${doc?.file_name ?? "berkas"}`}
            >
              <Download className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={remove}
              disabled={pending}
              className="btn-ghost !px-2 !py-1 text-xs text-red-600 hover:bg-red-50"
              title="Hapus berkas"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </>
        )}

        <button
          onClick={() => inputRef.current?.click()}
          disabled={pending}
          className="btn-ghost !px-2 !py-1 text-xs"
          title={hasFile ? "Ganti berkas" : "Unggah berkas"}
        >
          {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
        </button>

        <input
          ref={inputRef}
          type="file"
          className="hidden"
          accept=".pdf,.doc,.docx,.xls,.xlsx,.jpg,.jpeg,.png,.webp"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) submit(f);
          }}
        />
      </div>

      {hasFile && (
        <p className="max-w-[16rem] truncate text-[10px] text-ink-400" title={doc?.file_name ?? undefined}>
          {doc?.file_name} {humanSize(doc?.file_size ?? null) ? `· ${humanSize(doc?.file_size ?? null)}` : ""}
        </p>
      )}
      {msg && (
        <p className={`max-w-[16rem] text-right text-[10px] ${msg.ok ? "text-emerald-700" : "text-red-600"}`}>
          {msg.text}
        </p>
      )}
    </div>
  );
}
