"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { updateProfileRole } from "@/app/actions/diklat";
import { ROLE_LABEL } from "@/lib/constants";
import type { UserRole } from "@/lib/supabase/types";

export function RoleSelect({
  id,
  role,
  unitId,
  units,
}: {
  id: string;
  role: UserRole;
  unitId?: string | null;
  units: { id: string; name: string }[];
}) {
  const [value, setValue] = useState<UserRole>(role);
  const [unit, setUnit] = useState<string>(unitId ?? "");
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  function simpan(nextRole: UserRole, nextUnit: string) {
    const previous = value;
    const previousUnit = unit;
    setValue(nextRole);
    setUnit(nextUnit);
    setError(null);

    const fd = new FormData();
    fd.set("id", id);
    fd.set("role", nextRole);
    if (nextUnit) fd.set("unit_id", nextUnit);

    start(async () => {
      try {
        const res = await updateProfileRole(null, fd);
        if (res && res.ok === false) {
          setValue(previous);
          setUnit(previousUnit);
          setError(res.message ?? "Gagal mengubah peran.");
        } else {
          router.refresh();
        }
      } catch {
        setValue(previous);
        setUnit(previousUnit);
        setError("Gagal mengubah peran. Coba lagi.");
      }
    });
  }

  return (
    <div className="flex flex-col gap-1">
      <select
        value={value}
        disabled={pending}
        aria-invalid={Boolean(error)}
        aria-label="Ubah peran pengguna"
        onChange={(e) => {
          const next = e.target.value as UserRole;
          // Peran operator wajib punya unit. Bila belum ada unit terpilih,
          // tahan dulu: peran baru dikirim setelah unit dipilih agar tidak
          // tercipta akun operator "tanpa unit" yang tidak bisa apa-apa.
          if (next === "operator" && !unit) {
            setValue(next);
            setError("Pilih unit penyelenggara untuk peran operator.");
            return;
          }
          simpan(next, unit);
        }}
        className={`input !py-1.5 text-xs ${error ? "border-red-400" : ""}`}
      >
        {(Object.keys(ROLE_LABEL) as UserRole[]).map((r) => (
          <option key={r} value={r}>{ROLE_LABEL[r]}</option>
        ))}
      </select>

      {value === "operator" && (
        <select
          value={unit}
          disabled={pending}
          aria-label="Unit penyelenggara operator"
          onChange={(e) => simpan("operator", e.target.value)}
          className="input !py-1 text-[11px]"
        >
          <option value="">— pilih unit —</option>
          {units.map((u) => (
            <option key={u.id} value={u.id}>{u.name}</option>
          ))}
        </select>
      )}

      {error && (
        <p role="alert" className="max-w-[14rem] text-[10px] leading-tight text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}
