"use client";

import { useState, useTransition } from "react";
import { updateRegistrationStatus } from "@/app/actions/diklat";
import { REGISTRATION_STATUS } from "@/lib/constants";
import type { RegistrationStatus } from "@/lib/supabase/types";

export function StatusSelect({ id, status }: { id: string; status: string }) {
  const [value, setValue] = useState(status);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="flex flex-col gap-1">
      <select
        value={value}
        disabled={pending}
        aria-invalid={Boolean(error)}
        aria-label="Ubah status pendaftaran"
        onChange={(e) => {
          const next = e.target.value as RegistrationStatus;
          const previous = value;
          setValue(next);
          setError(null);

          const fd = new FormData();
          fd.set("id", id);
          fd.set("status", next);

          startTransition(async () => {
            try {
              const res = await updateRegistrationStatus(null, fd);
              if (res && res.ok === false) {
                // Kembalikan pilihan ke status sebelumnya agar tabel tidak
                // menampilkan status yang sebenarnya gagal disimpan.
                setValue(previous);
                setError(res.message ?? "Gagal mengubah status.");
              }
            } catch {
              setValue(previous);
              setError("Gagal mengubah status. Coba lagi.");
            }
          });
        }}
        className={`input !py-1.5 text-xs ${error ? "border-red-400" : ""}`}
      >
        {Object.entries(REGISTRATION_STATUS).map(([key, cfg]) => (
          <option key={key} value={key}>
            {cfg.label}
          </option>
        ))}
      </select>
      {error && (
        <p role="alert" className="max-w-[12rem] text-[10px] leading-tight text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}
