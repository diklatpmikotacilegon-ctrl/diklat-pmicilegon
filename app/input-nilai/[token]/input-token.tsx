"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { KeyRound } from "lucide-react";

/**
 * Pengganti tautan: bila token di URL bermasalah, penginput bisa menempelkan
 * tautan/kode tugas yang dikirim panitia tanpa harus mengubah alamat peramban
 * secara manual.
 */
export function InputToken() {
  const [nilai, setNilai] = useState("");
  const router = useRouter();

  function buka(e: React.FormEvent) {
    e.preventDefault();
    const bersih = nilai.trim();
    if (!bersih) return;
    // Terima token mentah maupun URL penuh.
    const token = bersih.includes("/input-nilai/") ? bersih.split("/input-nilai/")[1].split(/[?#]/)[0] : bersih;
    router.push(`/input-nilai/${encodeURIComponent(token)}`);
  }

  return (
    <form onSubmit={buka} className="card card-pad space-y-3">
      <div className="flex items-center gap-2">
        <KeyRound className="h-4 w-4 text-ink-500" />
        <h2 className="text-sm font-semibold text-ink-900">Punya kode tugas lain?</h2>
      </div>
      <p className="text-xs text-ink-500">Tempelkan tautan atau kode dari panitia.</p>
      <div className="flex gap-2">
        <input
          className="input flex-1"
          value={nilai}
          onChange={(e) => setNilai(e.target.value)}
          placeholder="Tautan atau kode tugas"
          aria-label="Kode tugas"
        />
        <button type="submit" className="btn-secondary text-sm">
          Buka
        </button>
      </div>
    </form>
  );
}
