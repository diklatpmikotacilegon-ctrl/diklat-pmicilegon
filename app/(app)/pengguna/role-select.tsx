"use client";

import { useState, useTransition } from "react";
import { updateProfileRole } from "@/app/actions/diklat";
import { ROLE_LABEL } from "@/lib/constants";
import type { UserRole } from "@/lib/supabase/types";

export function RoleSelect({ id, role }: { id: string; role: UserRole }) {
  const [value, setValue] = useState<UserRole>(role);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="flex flex-col gap-1">
      <select
        value={value}
        disabled={pending}
        aria-invalid={Boolean(error)}
        aria-label="Ubah peran pengguna"
        onChange={(e) => {
          const next = e.target.value as UserRole;
          const previous = value;
          setValue(next);
          setError(null);

          const fd = new FormData();
          fd.set("id", id);
          fd.set("role", next);

          start(async () => {
            try {
              const res = await updateProfileRole(null, fd);
              if (res && res.ok === false) {
                setValue(previous);
                setError(res.message ?? "Gagal mengubah peran.");
              }
            } catch {
              setValue(previous);
              setError("Gagal mengubah peran. Coba lagi.");
            }
          });
        }}
        className={`input !py-1.5 text-xs ${error ? "border-red-400" : ""}`}
      >
        {(Object.keys(ROLE_LABEL) as UserRole[]).map((r) => (
          <option key={r} value={r}>{ROLE_LABEL[r]}</option>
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
