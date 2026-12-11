"use client";

import { reviewSubmission } from "@/app/actions/diklat";
import { ActionForm, SubmitBtn } from "@/components/ui/action-form";
import { Send } from "lucide-react";

export function ReviewForm({ id }: { id: string }) {
  return (
    <ActionForm action={reviewSubmission} className="mt-3 rounded-lg border border-ink-100 bg-ink-50/50 p-3">
      <input type="hidden" name="id" value={id} />
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
        <div className="flex-1">
          <label className="label !mb-1 text-xs" htmlFor={`notes-${id}`}>Catatan verifikasi</label>
          <input
            id={`notes-${id}`}
            name="review_notes"
            className="input !py-1.5 text-xs"
            placeholder="Contoh: lengkapi biodata fasilitator"
          />
        </div>
        <div className="flex gap-2">
          <select name="status" className="input !py-1.5 text-xs">
            <option value="approved">Setujui</option>
            <option value="revision">Minta revisi</option>
            <option value="rejected">Tolak</option>
          </select>
          <SubmitBtn className="btn-primary !py-1.5 text-xs" icon={<Send className="h-3.5 w-3.5" />}>
            Kirim
          </SubmitBtn>
        </div>
      </div>
    </ActionForm>
  );
}
