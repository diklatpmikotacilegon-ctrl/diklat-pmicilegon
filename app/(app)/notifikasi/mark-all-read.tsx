"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCheck } from "lucide-react";
import { markAllNotificationsRead } from "@/app/actions/notifications";

export function MarkAllReadButton() {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  return (
    <div className="flex flex-col items-end gap-1">
      <button
        className="btn-secondary"
        disabled={pending}
        onClick={() => {
          setError(null);
          start(async () => {
            try {
              const res = await markAllNotificationsRead();
              if (!res.ok) {
                setError(res.message ?? "Gagal menandai notifikasi.");
                return;
              }
              router.refresh();
            } catch {
              setError("Gagal menandai notifikasi. Coba lagi.");
            }
          });
        }}
      >
        <CheckCheck className="h-4 w-4" />
        {pending ? "Memproses…" : "Tandai semua dibaca"}
      </button>
      {error && (
        <p role="alert" className="text-right text-[10px] text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}
