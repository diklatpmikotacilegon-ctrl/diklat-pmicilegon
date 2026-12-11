"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Send, Trash2 } from "lucide-react";
import { approveReport, deleteReport, submitReport } from "@/app/actions/diklat";
import type { ActionState } from "@/app/actions/diklat";

type Action = (prev: ActionState, fd: FormData) => Promise<ActionState>;

type Props = {
  reportId: string;
  status: string;
  canApprove: boolean;
};

/**
 * Tombol alur status laporan: draft → diajukan → disahkan.
 * Kesalahan ditampilkan di samping tombol, bukan ditelan diam-diam seperti
 * pada versi awal yang hanya mengubah optimistis tanpa umpan balik.
 */
export function ReportActions({ reportId, status, canApprove }: Props) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const router = useRouter();

  function run(action: Action, confirmText?: string) {
    if (confirmText && !confirm(confirmText)) return;
    setError(null);
    setNotice(null);

    const fd = new FormData();
    fd.set("id", reportId);

    start(async () => {
      try {
        const res = await action(null, fd);
        if (res && res.ok === false) {
          setError(res.message ?? "Gagal memproses laporan.");
          return;
        }
        if (res?.message) setNotice(res.message);
        router.refresh();
      } catch {
        setError("Gagal memproses laporan. Coba lagi.");
      }
    });
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex flex-wrap items-center justify-end gap-1">
        {status === "draft" && (
          <>
            <button
              type="button"
              disabled={pending}
              onClick={() => run(submitReport)}
              className="btn-ghost !px-2 !py-1 text-xs"
              title="Ajukan untuk disahkan"
            >
              <Send className="h-3.5 w-3.5" /> Ajukan
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={() => run(deleteReport, "Hapus draft laporan ini?")}
              className="btn-ghost !px-2 !py-1 text-xs text-red-600 hover:bg-red-50"
              title="Hapus draft"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </>
        )}

        {status === "submitted" &&
          (canApprove ? (
            <button
              type="button"
              disabled={pending}
              onClick={() => run(approveReport, "Sahkan laporan ini?")}
              className="btn-ghost !px-2 !py-1 text-xs text-emerald-700 hover:bg-emerald-50"
              title="Sahkan laporan"
            >
              <CheckCircle2 className="h-3.5 w-3.5" /> Sahkan
            </button>
          ) : (
            <span className="text-[10px] text-ink-400">menunggu pengesahan</span>
          ))}
      </div>

      {error && (
        <p role="alert" className="max-w-[16rem] text-right text-[10px] leading-tight text-red-600">
          {error}
        </p>
      )}
      {notice && (
        <p className="max-w-[16rem] text-right text-[10px] leading-tight text-emerald-700">{notice}</p>
      )}
    </div>
  );
}
