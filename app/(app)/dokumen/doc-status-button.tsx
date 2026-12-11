"use client";

import { useState, useTransition } from "react";
import { Check, MoreHorizontal } from "lucide-react";
import { setComplianceStatus } from "@/app/actions/diklat";

const NEXT: Record<string, { to: "uploaded" | "verified"; label: string }> = {
  missing: { to: "uploaded", label: "Tandai diunggah" },
  uploaded: { to: "verified", label: "Verifikasi" },
  rejected: { to: "uploaded", label: "Unggah ulang" },
};

export function DocStatusButton({
  kegiatanId,
  code,
  status,
}: {
  kegiatanId: string;
  code: string;
  status: string;
}) {
  const [pending, start] = useTransition();
  const [open, setOpen] = useState(false);
  const next = NEXT[status];

  if (!next) return null;

  return (
    <div className="relative">
      <button
        disabled={pending}
        onClick={() => {
          const fd = new FormData();
          fd.set("kegiatan_id", kegiatanId);
          fd.set("checklist_code", code);
          fd.set("status", next.to);
          start(async () => {
            await setComplianceStatus(null, fd);
          });
        }}
        className="btn-ghost !px-2 !py-1 text-xs"
        title={next.label}
      >
        <Check className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
