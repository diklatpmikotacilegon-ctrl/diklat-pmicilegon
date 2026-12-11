"use client";

import { useState, useTransition } from "react";
import { updateRegistrationStatus } from "@/app/actions/diklat";
import { REGISTRATION_STATUS } from "@/lib/constants";

export function StatusSelect({ id, status }: { id: string; status: string }) {
  const [value, setValue] = useState(status);
  const [pending, startTransition] = useTransition();

  return (
    <select
      value={value}
      disabled={pending}
      onChange={(e) => {
        const next = e.target.value;
        setValue(next);
        const fd = new FormData();
        fd.set("id", id);
        fd.set("status", next);
        startTransition(async () => {
          await updateRegistrationStatus(null, fd);
        });
      }}
      className="input !py-1.5 text-xs"
    >
      {Object.entries(REGISTRATION_STATUS).map(([key, cfg]) => (
        <option key={key} value={key}>
          {cfg.label}
        </option>
      ))}
    </select>
  );
}
