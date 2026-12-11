import { ShieldCheck } from "lucide-react";
import { getSession } from "@/lib/auth";
import { PageHeader, SectionCard } from "@/components/ui/page";
import { ROLE_LABEL } from "@/lib/constants";
import { FormProfil, FormSandi } from "./form-profil";

export const metadata = { title: "Profil Saya" };

export default async function ProfilPage() {
  const { supabase, profile, user } = await getSession();

  // Organisasi/unit hanya untuk ditampilkan; perubahannya hak admin.
  const [{ data: org }, { data: unit }] = await Promise.all([
    profile.organization_id
      ? supabase.from("organizations").select("name").eq("id", profile.organization_id).maybeSingle()
      : Promise.resolve({ data: null }),
    profile.unit_id
      ? supabase.from("units").select("name").eq("id", profile.unit_id).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);

  const labelPeran = ROLE_LABEL[profile.role];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Akun"
        title="Profil Saya"
        description="Perbarui data diri dan kata sandi. Peran, organisasi, dan unit hanya dapat diubah admin lewat menu Pengguna."
      />

      <SectionCard title="Data diri" description="Nama ini tampil pada sertifikat, laporan, dan riwayat penilaian.">
        <FormProfil
          awal={{
            full_name: profile.full_name,
            phone: profile.phone,
            avatar_url: profile.avatar_url,
            email: user.email ?? profile.email,
          }}
        />
      </SectionCard>

      <SectionCard
        title="Peran & penempatan"
        description="Ditetapkan panitia. Hubungi admin bila ada kekeliruan."
        bodyClassName="p-0"
      >
        <dl className="divide-y divide-ink-100">
          {[
            ["Peran", labelPeran],
            ["Organisasi", org?.name ?? "—"],
            ["Unit / Satuan", unit?.name ?? "—"],
            ["Status akun", profile.is_active ? "Aktif" : "Nonaktif"],
            [
              "Terdaftar sejak",
              new Date(profile.created_at).toLocaleDateString("id-ID", {
                day: "2-digit",
                month: "long",
                year: "numeric",
                timeZone: "Asia/Jakarta",
              }),
            ],
          ].map(([k, v]) => (
            <div key={k} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-sm">
              <dt className="text-ink-500">{k}</dt>
              <dd className="font-medium text-ink-900">{v}</dd>
            </div>
          ))}
        </dl>
      </SectionCard>

      <SectionCard
        title="Kata sandi"
        description="Minimal 8 karakter. Setelah diganti, sesi lain perlu masuk ulang."
        action={
          <span className="inline-flex items-center gap-1 text-[11px] text-ink-400">
            <ShieldCheck className="h-3.5 w-3.5" /> Sandi lama diminta sebagai pengaman
          </span>
        }
      >
        <FormSandi />
      </SectionCard>
    </div>
  );
}
