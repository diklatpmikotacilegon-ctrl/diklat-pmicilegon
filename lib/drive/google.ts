import "server-only";

/**
 * Klien Google Drive minimal untuk server (tanpa paket googleapis).
 *
 * Cara kerja: service account menandatangani JWT (RS256) dengan private key,
 * menukarnya ke access token OAuth2, lalu memanggil Drive REST v3. Ini cukup
 * untuk tugas kita — membuat folder, menyalin file, mengunduh isi spreadsheet,
 * dan mengatur izin — sehingga tidak perlu menambah dependensi besar.
 *
 * Konfigurasi (salah satu):
 *   GOOGLE_SERVICE_ACCOUNT_JSON = isi JSON service account (satu baris)
 *   GOOGLE_SERVICE_ACCOUNT_EMAIL + GOOGLE_PRIVATE_KEY = dipisah
 *
 * Folder tujuan WAJIB dibagikan ke email service account tersebut
 * (Editor) — tanpa itu Google menjawab 404 walau id-nya benar.
 *
 * Fungsi `driveSiap()` dipakai UI untuk memilih antara "buat folder otomatis"
 * dan "buat manual + tempel tautan", jadi aplikasi tetap berguna sebelum
 * kredensial dipasang.
 */

const SCOPE = "https://www.googleapis.com/auth/drive";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const API = "https://www.googleapis.com/drive/v3";
const UPLOAD = "https://www.googleapis.com/upload/drive/v3";

type Kredensial = { client_email: string; private_key: string };

function bacaKredensial(): Kredensial | null {
  const json = process.env.GOOGLE_SERVICE_ACCOUNT_JSON;
  if (json) {
    try {
      const isi = JSON.parse(json) as { client_email?: string; private_key?: string };
      if (isi.client_email && isi.private_key) {
        return { client_email: isi.client_email, private_key: isi.private_key };
      }
    } catch {
      return null;
    }
  }
  const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
  // Di dashboard hosting, baris baru sering tersimpan sebagai "\n" literal.
  const key = process.env.GOOGLE_PRIVATE_KEY?.replace(/\\n/g, "\n");
  if (email && key) return { client_email: email, private_key: key };
  return null;
}

/** Apakah kredensial Drive tersedia di server ini. */
export function driveSiap() {
  return bacaKredensial() !== null;
}

/** Email service account (untuk ditampilkan agar panitia membagikan folder). */
export function driveEmail() {
  return bacaKredensial()?.client_email ?? null;
}

function base64url(data: string | Buffer) {
  return Buffer.from(data).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/**
 * Tanda tangan JWT RS256. Memakai Web Crypto (tersedia di Node 18+ dan di
 * runtime Vercel) supaya tidak perlu dependensi tambahan.
 */
async function tandaTangan(payload: Record<string, unknown>, privateKeyPem: string) {
  const header = base64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const body = base64url(JSON.stringify(payload));
  const data = `${header}.${body}`;

  const pem = privateKeyPem
    .replace(/-----BEGIN PRIVATE KEY-----/, "")
    .replace(/-----END PRIVATE KEY-----/, "")
    .replace(/\s+/g, "");
  const der = Buffer.from(pem, "base64");

  const key = await crypto.subtle.importKey(
    "pkcs8",
    der,
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(data));
  return `${data}.${base64url(Buffer.from(sig))}`;
}

let cacheToken: { token: string; sampai: number } | null = null;

async function accessToken(): Promise<string> {
  if (cacheToken && cacheToken.sampai > Date.now() + 60_000) return cacheToken.token;

  const kred = bacaKredensial();
  if (!kred) throw new Error("GOOGLE_DRIVE_BELUM_DIKONFIGURASI");

  const sekarang = Math.floor(Date.now() / 1000);
  const assertion = await tandaTangan(
    {
      iss: kred.client_email,
      scope: SCOPE,
      aud: TOKEN_URL,
      exp: sekarang + 3600,
      iat: sekarang,
    },
    kred.private_key
  );

  const res = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion,
    }),
  });

  if (!res.ok) {
    const teks = await res.text();
    throw new Error(`Gagal mengambil token Google: ${res.status} ${teks.slice(0, 200)}`);
  }

  const data = (await res.json()) as { access_token: string; expires_in: number };
  cacheToken = { token: data.access_token, sampai: Date.now() + data.expires_in * 1000 };
  return data.access_token;
}

async function panggil<T>(
  path: string,
  init: RequestInit & { json?: unknown; base?: string } = {}
): Promise<T> {
  const { json, base = API, headers, ...rest } = init;
  const token = await accessToken();
  const res = await fetch(`${base}${path}`, {
    ...rest,
    headers: {
      authorization: `Bearer ${token}`,
      ...(json ? { "content-type": "application/json" } : {}),
      ...(headers ?? {}),
    },
    body: json ? JSON.stringify(json) : rest.body,
  });

  if (!res.ok) {
    const teks = await res.text();
    throw new Error(`Drive ${res.status}: ${teks.slice(0, 300)}`);
  }
  if (res.status === 204) return {} as T;
  return (await res.json()) as T;
}

export type DriveFile = {
  id: string;
  name: string;
  mimeType?: string;
  webViewLink?: string;
  parents?: string[];
  size?: string;
};

/** Buat folder; mengembalikan id folder baru. */
export async function buatFolder(nama: string, indukId: string) {
  return panggil<DriveFile>("/files?fields=id,name,webViewLink", {
    method: "POST",
    json: { name: nama, mimeType: "application/vnd.google-apps.folder", parents: [indukId] },
  });
}

/**
 * Salin file ke folder tujuan.
 *
 * Nama asli dipertahankan bila `nama` tidak diisi. Dokumen .docx/.xlsx disalin
 * apa adanya (bukan dikonversi) supaya format cetak baku tidak berubah waktu
 * dibuka panitia.
 */
export async function salinFile(fileId: string, indukId: string, nama?: string) {
  return panggil<DriveFile>(`/files/${fileId}/copy?fields=id,name,webViewLink`, {
    method: "POST",
    json: { ...(nama ? { name: nama } : {}), parents: [indukId] },
  });
}

/** Bagikan folder ke email tertentu (default: siapa pun yang punya tautan, baca). */
export async function bagikanFolder(
  fileId: string,
  opts: { email?: string; peran?: "reader" | "writer"; publik?: boolean } = {}
) {
  const { email, peran = "reader", publik = false } = opts;
  if (email) {
    return panggil(`/files/${fileId}/permissions?fields=id`, {
      method: "POST",
      json: { type: "user", role: peran, emailAddress: email },
    });
  }
  if (publik) {
    return panggil(`/files/${fileId}/permissions?fields=id`, {
      method: "POST",
      json: { type: "anyone", role: peran, allowFileDiscovery: false },
    });
  }
  return null;
}

/** Daftar isi satu folder (anak langsung saja). */
export async function daftarAnak(indukId: string) {
  const q = encodeURIComponent(`'${indukId}' in parents and trashed = false`);
  const res = await panggil<{ files: DriveFile[] }>(
    `/files?q=${q}&fields=files(id,name,mimeType,webViewLink)&pageSize=200&supportsAllDrives=true&includeItemsFromAllDrives=true`
  );
  return res.files ?? [];
}

/** Ambil metadata satu file (untuk memastikan id masih hidup). */
export async function infoFile(fileId: string) {
  return panggil<DriveFile>(`/files/${fileId}?fields=id,name,mimeType,webViewLink&supportsAllDrives=true`);
}

/**
 * Isi sebuah spreadsheet sebagai tabel teks.
 *
 * Menggunakan endpoint export CSV milik Drive (bukan Sheets API) agar:
 *  - tidak perlu scope Sheets terpisah;
 *  - file .xlsx lama (hasil unggahan) tetap terbaca;
 *  - hanya sheet pertama yang dibutuhkan untuk verifikasi cepat.
 * Untuk membaca sheet bernama tertentu, gunakan Sheets API lewat
 * `bacaRentang()` di bawah.
 */
export async function eksporCsv(fileId: string, mimeTarget = "text/csv") {
  const token = await accessToken();
  const res = await fetch(`${API}/files/${fileId}/export?mimeType=${encodeURIComponent(mimeTarget)}`, {
    headers: { authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    const teks = await res.text();
    throw new Error(`Gagal mengekspor ${fileId}: ${res.status} ${teks.slice(0, 200)}`);
  }
  return res.text();
}

/**
 * Ekspor spreadsheet lewat URL publik (TANPA kredensial).
 *
 * Google Sheets yang dibagikan "siapa pun yang memiliki tautan" bisa
 * diekspor sebagai CSV dari endpoint /export. Ini membuat fitur "tarik data"
 * tetap berguna sebelum service account dipasang — panitia cukup memastikan
 * folder kegiatan dibagikan dengan tautan.
 */
export async function eksporCsvPublik(fileId: string) {
  const url = `https://docs.google.com/spreadsheets/d/${fileId}/export?format=csv`;
  const res = await fetch(url, { redirect: "follow", cache: "no-store" });
  const teks = await res.text();
  if (!res.ok || /<html/i.test(teks.slice(0, 200))) {
    throw new Error(
      "Spreadsheet belum bisa dibaca publik. Bagikan folder kegiatan dengan “siapa pun yang memiliki tautan”, atau pasang kredensial Google Drive di server."
    );
  }
  return teks;
}

/** Unduh isi file biner/teks apa adanya (batas wajar 20 MB). */
export async function unduhFile(fileId: string) {
  const token = await accessToken();
  const res = await fetch(`${API}/files/${fileId}?alt=media&supportsAllDrives=true`, {
    headers: { authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    const teks = await res.text();
    throw new Error(`Gagal mengunduh ${fileId}: ${res.status} ${teks.slice(0, 200)}`);
  }
  const buffer = Buffer.from(await res.arrayBuffer());
  if (buffer.byteLength > 20 * 1024 * 1024) {
    throw new Error("File lebih dari 20 MB — unduh manual dari Drive.");
  }
  return buffer;
}

/**
 * Unggah teks (CSV) sebagai file baru, atau perbarui isi file yang sudah ada.
 *
 * Dipakai untuk "cermin" data sistem ke Drive: setiap kali nilai berubah,
 * spreadsheet kegiatan ditulis ulang sehingga panitia yang membuka Drive
 * selalu melihat angka terbaru.
 */
export async function tulisCsvKeDrive(opts: {
  fileId?: string | null;
  nama: string;
  indukId: string;
  csv: string;
}) {
  const { fileId, nama, indukId, csv } = opts;

  if (fileId) {
    return panggil<DriveFile>(`/files/${fileId}?uploadType=media&fields=id,name,webViewLink`, {
      method: "PATCH",
      base: UPLOAD,
      headers: { "content-type": "text/csv" },
      body: csv,
    });
  }

  // Unggahan multipart sederhana: metadata + isi CSV.
  const batas = "~~~simdiklat" + Math.random().toString(36).slice(2);
  const body =
    `--${batas}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n` +
    JSON.stringify({ name: nama, parents: [indukId], mimeType: "text/csv" }) +
    `\r\n--${batas}\r\nContent-Type: text/csv; charset=UTF-8\r\n\r\n` +
    csv +
    `\r\n--${batas}--`;

  return panggil<DriveFile>(`/files?uploadType=multipart&fields=id,name,webViewLink`, {
    method: "POST",
    base: UPLOAD,
    headers: { "content-type": `multipart/related; boundary=${batas}` },
    body,
  });
}

/** Uji koneksi: memastikan kredensial valid dan folder induk bisa diakses. */
export async function ujiDrive(indukId: string) {
  if (!driveSiap()) return { ok: false as const, pesan: "Kredensial Google Drive belum dipasang." };
  try {
    const f = await panggil<DriveFile>(`/files/${indukId}?fields=id,name&supportsAllDrives=true`);
    return { ok: true as const, pesan: `Terhubung ke folder “${f.name}”.` };
  } catch (e) {
    return { ok: false as const, pesan: e instanceof Error ? e.message : "Gagal menghubungi Drive." };
  }
}
