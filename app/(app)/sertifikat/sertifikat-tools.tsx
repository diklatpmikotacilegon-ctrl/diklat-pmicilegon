"use client";

import { useState } from "react";
import { Award, Send } from "lucide-react";
import { issueCertificates, submitRegister } from "@/app/actions/diklat";
import { ActionForm, SubmitBtn } from "@/components/ui/action-form";

export function IssueButton({ kegiatanId, disabled }: { kegiatanId: string; disabled?: boolean }) {
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  return (
    <div className="flex flex-col items-end gap-1">
      <button
        className="btn-primary"
        disabled={disabled}
        onClick={async () => {
          const fd = new FormData();
          fd.set("kegiatan_id", kegiatanId);
          const res = await issueCertificates(null, fd);
          setMsg({ ok: Boolean(res?.ok), text: res?.message ?? "" });
        }}
        title={disabled ? "Lengkapi dokumen terlebih dahulu" : undefined}
      >
        <Award className="h-4 w-4" /> Terbitkan sertifikat
      </button>
      {msg && (
        <p className={`max-w-xs text-right text-[11px] ${msg.ok ? "text-emerald-700" : "text-red-600"}`}>
          {msg.text}
        </p>
      )}
    </div>
  );
}

export function SubmitRegisterForm({
  kegiatanId,
  missingDocs,
}: {
  kegiatanId: string;
  missingDocs: number;
}) {
  return (
    <ActionForm action={submitRegister}>
      <input type="hidden" name="kegiatan_id" value={kegiatanId} />
      <div>
        <label className="label" htmlFor="submitted_to">Diajukan kepada</label>
        <select id="submitted_to" name="submitted_to" className="input">
          <option value="provinsi">PMI Provinsi Banten</option>
          <option value="pusat">Badiklat PMI Pusat</option>
        </select>
      </div>
      <p className={`mt-3 text-xs ${missingDocs ? "text-pmi-600" : "text-emerald-700"}`}>
        {missingDocs
          ? `${missingDocs} dokumen belum diunggah. Pengajuan akan ditolak sistem.`
          : "Seluruh dokumen wajib sudah tersedia. Siap diajukan."}
      </p>
      <SubmitBtn className="btn-primary mt-4 w-full" icon={<Send className="h-4 w-4" />}>
        Ajukan register
      </SubmitBtn>
    </ActionForm>
  );
}
