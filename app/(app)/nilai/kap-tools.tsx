"use client";

import { useState } from "react";
import { Calculator, Plus, Save, X } from "lucide-react";
import { computeScores, saveKap } from "@/app/actions/diklat";
import { ActionForm, SubmitBtn } from "@/components/ui/action-form";

export function ComputeButton({ kegiatanId }: { kegiatanId: string }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  return (
    <div className="flex flex-col items-end gap-1">
      <button
        className="btn-primary"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setMsg(null);
          const fd = new FormData();
          fd.set("kegiatan_id", kegiatanId);
          try {
            const res = await computeScores(null, fd);
            setMsg({ ok: Boolean(res?.ok), text: res?.message ?? "Selesai." });
          } catch {
            setMsg({ ok: false, text: "Gagal menghitung nilai. Coba lagi." });
          } finally {
            setBusy(false);
          }
        }}
      >
        <Calculator className="h-4 w-4" />
        {busy ? "Menghitung…" : "Hitung nilai akhir"}
      </button>
      {msg && (
        <p
          role={msg.ok ? undefined : "alert"}
          className={`max-w-xs text-right text-[11px] ${msg.ok ? "text-emerald-700" : "text-red-600"}`}
        >
          {msg.text}
        </p>
      )}
    </div>
  );
}

export function KapEntryDialog({
  kegiatanId,
  participants,
}: {
  kegiatanId: string;
  participants: { id: string; full_name: string }[];
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button onClick={() => setOpen(true)} className="btn-secondary">
        <Plus className="h-4 w-4" /> Input nilai KAP
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-ink-950/50 p-4 sm:p-8">
          <div className="w-full max-w-lg rounded-xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-ink-100 px-5 py-4">
              <div>
                <h2 className="font-semibold text-ink-950">Input nilai KAP harian</h2>
                <p className="text-xs text-ink-500">Skala 0–100 untuk tiap aspek.</p>
              </div>
              <button onClick={() => setOpen(false)} className="rounded-lg p-1.5 text-ink-400 hover:bg-ink-100" aria-label="Tutup">
                <X className="h-4 w-4" />
              </button>
            </div>

            <ActionForm action={saveKap} className="p-5">
              <input type="hidden" name="kegiatan_id" value={kegiatanId} />
              <div className="space-y-4">
                <div>
                  <label className="label" htmlFor="registration_id">Peserta</label>
                  <select id="registration_id" name="registration_id" required className="input">
                    {participants.map((p) => (
                      <option key={p.id} value={p.id}>{p.full_name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label" htmlFor="date">Tanggal</label>
                  <input id="date" name="date" type="date" required className="input" defaultValue={new Date().toISOString().slice(0, 10)} />
                </div>
                <div className="grid grid-cols-3 gap-3">
                  {["pengetahuan", "sikap", "keterampilan"].map((a) => (
                    <div key={a}>
                      <label className="label capitalize" htmlFor={a}>{a}</label>
                      <input id={a} name={a} type="number" min={0} max={100} step="0.01" className="input" placeholder="0–100" />
                    </div>
                  ))}
                </div>
              </div>
              <div className="mt-5 flex justify-end gap-2">
                <button type="button" onClick={() => setOpen(false)} className="btn-secondary">Batal</button>
                <SubmitBtn icon={<Save className="h-4 w-4" />}>Simpan nilai</SubmitBtn>
              </div>
            </ActionForm>
          </div>
        </div>
      )}
    </>
  );
}
