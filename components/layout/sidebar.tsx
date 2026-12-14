"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  Award,
  BarChart3,
  BookOpen,
  ClipboardCheck,
  ClipboardList,
  FileCheck2,
  FileStack,
  FileText,
  FolderCheck,
  GraduationCap,
  BellRing,
  LayoutDashboard,
  Menu,
  Settings,
  Users,
  UserRound,
  UserSquare2,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { BRAND } from "@/lib/constants";
import { Logo } from "@/components/brand/logo";
import type { UserRole } from "@/lib/supabase/types";

type NavItem = { href: string; label: string; icon: typeof LayoutDashboard; roles: UserRole[] };

const ALL: UserRole[] = [
  "super_admin",
  "admin",
  "provinsi",
  "pusat",
  "pelatih",
  "operator",
  "peserta",
];

/**
 * Peran "staf" harus SAMA PERSIS dengan `STAFF_ROLES` di `lib/auth.ts`.
 *
 * Sebelumnya daftar ini hanya berisi super_admin/admin/pelatih, padahal
 * `requireStaff()` juga mengizinkan provinsi dan pusat. Akibatnya pengguna
 * provinsi/pusat berhak membuka halaman Peserta, Nilai, Dokumen, Evaluasi,
 * dan Laporan, tetapi menunya tidak pernah muncul — mereka hanya melihat
 * sebagian aplikasi.
 */
const STAFF: UserRole[] = ["super_admin", "admin", "provinsi", "pusat", "pelatih"];
const ADMIN: UserRole[] = ["super_admin", "admin"];
/**
 * Menu untuk operator unit. Operator sengaja TIDAK memakai `STAFF`: ia hanya
 * melihat kegiatan unitnya sendiri, sehingga menu lintas kegiatan seperti
 * "Peserta & Seleksi" dan "Rekap KAP" akan menampilkan data yang sebenarnya
 * tidak boleh ia lihat (dan RLS akan mengosongkannya — pengalaman yang
 * membingungkan). Menu di bawah ini semuanya sudah disaring per kegiatan.
 */
const OPERATOR: UserRole[] = ["super_admin", "admin", "provinsi", "pusat", "pelatih", "operator"];
const VERIF: UserRole[] = ["super_admin", "admin", "provinsi", "pusat"];

const NAV: { title: string; items: NavItem[] }[] = [
  {
    title: "Ringkasan",
    items: [
      { href: "/dashboard", label: "Dasbor", icon: LayoutDashboard, roles: ALL },
      { href: "/notifikasi", label: "Notifikasi", icon: BellRing, roles: ALL },
    ],
  },
  {
    title: "Operasional Diklat",
    items: [
      { href: "/kegiatan", label: "Kegiatan Diklat", icon: GraduationCap, roles: OPERATOR },
      { href: "/peserta", label: "Peserta & Seleksi", icon: Users, roles: STAFF },
      { href: "/kurikulum", label: "Kurikulum", icon: BookOpen, roles: ALL },
      { href: "/pelatih", label: "Pelatih", icon: UserSquare2, roles: STAFF },
    ],
  },
  {
    title: "Penilaian",
    items: [
      { href: "/penilaian", label: "Input Nilai", icon: ClipboardList, roles: STAFF },
      { href: "/nilai", label: "Rekap KAP & Nilai", icon: BarChart3, roles: STAFF },
      { href: "/evaluasi", label: "Evaluasi Diklat", icon: ClipboardCheck, roles: STAFF },
      { href: "/nilai-saya", label: "Nilai Saya", icon: BarChart3, roles: ["peserta"] },
    ],
  },
  {
    title: "Sertifikasi & Dokumen",
    items: [
      { href: "/sertifikat", label: "Sertifikat & Register", icon: Award, roles: VERIF },
      { href: "/dokumen", label: "Kelengkapan Dokumen", icon: FolderCheck, roles: STAFF },
      { href: "/verifikasi", label: "Verifikasi Provinsi/Pusat", icon: FileCheck2, roles: VERIF },
      { href: "/sertifikat-saya", label: "Sertifikat Saya", icon: Award, roles: ["peserta"] },
    ],
  },
  {
    title: "Pelaporan",
    items: [{ href: "/laporan", label: "Laporan Diklat", icon: FileText, roles: STAFF }],
  },
  {
    title: "Pengaturan",
    items: [
      { href: "/pengguna", label: "Pengguna & Peran", icon: Settings, roles: ADMIN },
      { href: "/dokumen-baku", label: "Dokumen Baku", icon: FileStack, roles: STAFF },
      { href: "/profil", label: "Profil Saya", icon: UserRound, roles: ALL },
    ],
  },
];

export function Sidebar({
  role,
  fullName,
  unitName,
  unreadCount = 0,
}: {
  role: UserRole;
  fullName: string;
  unitName: string | null;
  unreadCount?: number;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  const content = (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center gap-2.5 border-b border-ink-800/60 px-4">
        <Logo size={32} />
        <div className="leading-tight">
          <p className="text-sm font-bold text-white">SIMDIKLAT</p>
          <p className="text-[11px] text-ink-400">PMI Kota Cilegon</p>
        </div>
      </div>

      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
        {NAV.map((group) => {
          const items = group.items.filter((i) => i.roles.includes(role));
          if (!items.length) return null;
          return (
            <div key={group.title}>
              <p className="mb-1.5 px-2 text-[10px] font-semibold uppercase tracking-widest text-ink-500">
                {group.title}
              </p>
              <ul className="space-y-0.5">
                {items.map((item) => {
                  const active =
                    pathname === item.href || pathname.startsWith(item.href + "/");
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        onClick={() => setOpen(false)}
                        className={cn(
                          "flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm transition",
                          active
                            ? "bg-pmi-600 font-medium text-white"
                            : "text-ink-300 hover:bg-ink-800 hover:text-white"
                        )}
                      >
                        <item.icon className="h-4 w-4 shrink-0" />
                        <span className="flex-1">{item.label}</span>
                        {item.href === "/notifikasi" && unreadCount > 0 && (
                          <span className="grid h-5 min-w-5 place-items-center rounded-full bg-pmi-500 px-1 text-[10px] font-bold text-white">
                            {unreadCount > 9 ? "9+" : unreadCount}
                          </span>
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </nav>

      <div className="border-t border-ink-800/60 p-3">
        <div className="rounded-lg bg-ink-800 p-3">
          <p className="truncate text-sm font-medium text-white">{fullName}</p>
          <p className="truncate text-[11px] text-ink-400">{unitName ?? "PMI Kota Cilegon"}</p>
        </div>
        <p className="mt-3 px-1 text-[10px] text-ink-500">
          SIMDIKLAT v1.1 · {BRAND.merah.toUpperCase()}
        </p>
      </div>
    </div>
  );

  return (
    <>
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 bg-ink-950 lg:block">
        {content}
      </aside>

      <div className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-ink-200 bg-white px-4 lg:hidden">
        <button
          onClick={() => setOpen(true)}
          className="rounded-lg p-1.5 text-ink-600 hover:bg-ink-100"
          aria-label="Buka menu"
        >
          <Menu className="h-5 w-5" />
        </button>
        <Logo size={28} />
        <span className="text-sm font-bold text-ink-950">SIMDIKLAT</span>
      </div>

      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-ink-950/60" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 bg-ink-950">
            <button
              onClick={() => setOpen(false)}
              className="absolute right-3 top-4 z-10 rounded p-1 text-ink-400 hover:text-white"
              aria-label="Tutup menu"
            >
              <X className="h-5 w-5" />
            </button>
            {content}
          </aside>
        </div>
      )}
    </>
  );
}
