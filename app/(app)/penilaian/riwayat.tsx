"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import type { ActionState } from "@/app/actions/diklat";
import { hapusEvaluasi, hapusKap, hapusSikap, hapusSimulasi, hapusTes } from "@/app/actions/penilaian";

export type BarisRiwayat = {
  id: string;
  jenis: "kap" | "pretest" | "posttest" | "harian" | "simulasi" | "sikap" | "evaluasi";
  peserta: string;
  tanggal: string | null;
  ringkas: string;
};

const HAPUS: Record<BarisRiwayat["jenis"], typeof hapusKap> = {
  kap: hapusKap,
  pretest: hapusTes,
  posttest: hapusTes,
  harian: hapusTes,
  simulasi: hapusSimulasi,
  sikap: hapusSikap,
  evaluasi: hapusEvaluasi,
};

export function Riwayat({ rows, kegiatanId }: { rows: BarisRiwayat[]; kegiatanId: string }) {
  const [pending, mulai] = useTransition();
  const [pesan, setPesan] = useState<string | null>(null);
  const router = useRouter();

  function hapus(b: BarisRiwayat) {
    mulai(async () => {
      const fd = new FormData();
      fd.set("id", b.id);
      fd.set("kegiatan_id", kegiatanId);
      const hasil = (await HAPUS[b.jenis](null, fd)) as ActionState;
      setPesan(hasil?.message ?? null);
      router.refresh();
    });
  }

  if (rows.length === 0) {
    return <p className="px-4 py-6 text-sm text-ink-500">Belum ada nilai yang tercatat untuk kegiatan ini.</p>;
  }

  return (
    <div>
      {pesan && <p className="px-4 py-2 text-xs text-ink-600">{pesan}</p>}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[680px]">
          <thead className="border-b border-ink-100 bg-ink-50">
            <tr>
              <th className="th">Peserta</th>
              <th className="th">Jenis</th>
              <th className="th">Tanggal</th>
              <th className="th">Nilai</th>
              <th className="th w-20 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-ink-100">
            {rows.map((b) => (
              <tr key={`${b.jenis}-${b.id}`} className="hover:bg-ink-50/60">
                <td className="td font-medium text-ink-900">{b.peserta}</td>
                <td className="td text-xs uppercase tracking-wide text-ink-500">{b.jenis}</td>
                <td className="td text-xs text-ink-500">{b.tanggal ?? "—"}</td>
                <td className="td text-sm tabular-nums">{b.ringkas}</td>
                <td className="td text-right">
                  <button
                    type="button"
                    className="btn-ghost text-xs text-red-600"
                    onClick={() => hapus(b)}
                    disabled={pending}
                    aria-label={`Hapus nilai ${b.jenis} ${b.peserta}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Hapus
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
