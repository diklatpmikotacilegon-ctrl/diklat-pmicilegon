"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { Loader2 } from "lucide-react";
import type { ActionState } from "@/app/actions/diklat";

export type ActionFn = (prev: ActionState, fd: FormData) => Promise<ActionState>;

/** Tombol submit yang otomatis menampilkan status pending. */
export function SubmitBtn({
  children,
  className = "btn-primary",
  icon,
}: {
  children: React.ReactNode;
  className?: string;
  icon?: React.ReactNode;
}) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={className} disabled={pending}>
      {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : icon}
      {children}
    </button>
  );
}

export function ActionForm({
  action,
  children,
  className,
}: {
  action: ActionFn;
  children: React.ReactNode;
  className?: string;
}) {
  const [state, formAction] = useActionState<ActionState, FormData>(action, null);

  return (
    <form action={formAction} className={className}>
      {state?.message && (
        <p
          className={`mb-3 rounded-lg px-3 py-2 text-xs ${
            state.ok ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"
          }`}
        >
          {state.message}
        </p>
      )}
      {children}
    </form>
  );
}
