"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { CheckCheck } from "lucide-react";
import { markAllNotificationsRead } from "@/app/actions/notifications";

export function MarkAllReadButton() {
  const [pending, start] = useTransition();
  const router = useRouter();

  return (
    <button
      className="btn-secondary"
      disabled={pending}
      onClick={() =>
        start(async () => {
          await markAllNotificationsRead();
          router.refresh();
        })
      }
    >
      <CheckCheck className="h-4 w-4" />
      {pending ? "Memproses…" : "Tandai semua dibaca"}
    </button>
  );
}
