"use client";

import { useState, useTransition } from "react";
import { Check } from "lucide-react";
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
  const [error, setError] = useState<string | null>(null);
  const next = NEXT[status];

  if (!next) return null;

  return (
    <div className="relative">
      <button
        disabled={pending}
        onClick={() => {
          setError(null);
          const fd = new FormData();
          fd.set("kegiatan_id", kegiatanId);
          fd.set("checklist_code", code);
          fd.set("status", next.to);
          start(async () => {
            try {
              const res = await setComplianceStatus(null, fd);
              if (res && res.ok === false) setError(res.message ?? "Gagal memperbarui status.");
            } catch {
              setError("Gagal memperbarui status.");
            }
          });
        }}
        className="btn-ghost !px-2 !py-1 text-xs"
        title={next.label}
      >
        <Check className="h-3.5 w-3.5" />
      </button>
      {error && (
        <p role="alert" className="absolute right-0 top-full mt-1 w-40 text-right text-[10px] leading-tight text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}
