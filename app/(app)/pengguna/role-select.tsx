"use client";

import { useTransition } from "react";
import { updateProfileRole } from "@/app/actions/diklat";
import { ROLE_LABEL } from "@/lib/constants";
import type { UserRole } from "@/lib/supabase/types";

export function RoleSelect({ id, role }: { id: string; role: UserRole }) {
  const [pending, start] = useTransition();

  return (
    <select
      defaultValue={role}
      disabled={pending}
      onChange={(e) => {
        const fd = new FormData();
        fd.set("id", id);
        fd.set("role", e.target.value);
        start(async () => {
          await updateProfileRole(null, fd);
        });
      }}
      className="input !py-1.5 text-xs"
    >
      {(Object.keys(ROLE_LABEL) as UserRole[]).map((r) => (
        <option key={r} value={r}>{ROLE_LABEL[r]}</option>
      ))}
    </select>
  );
}
