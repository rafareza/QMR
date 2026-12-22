This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Penyimpanan File SOP

File PDF SOP **tidak disimpan di `public/`**. Semua file berada di:

```text
private/uploads/sop/
```

Akses file hanya bisa dilakukan oleh pengguna yang sudah login melalui:

- `GET /api/sop/[id]/download` — unduh file (atau `?inline=true` untuk pratinjau PDF di browser)
- `GET /api/sop/[id]/preview/meta` — metadata pratinjau
- `GET /api/sop/[id]/preview/page/[page]` — gambar halaman pratinjau

Akses langsung ke `/uploads/sop/*` diblokir dengan 404, termasuk file lama yang
mungkin masih tersisa di `public/`.

Jika sebelumnya sudah ada file di `public/uploads/sop/`, pindahkan sekaligus
perbarui path di database dengan:

```bash
npm run migrate:sop-files
```

Jalankan perintah tersebut sekali setelah memperbarui aplikasi.

## Sesi Login dan Idle Timeout

Sesi web berlaku maksimal **24 jam sejak login** (batas absolut). Selain itu,
sesi akan berakhir setelah **30 menit tidak aktif** (FR-03). Nilai idle bisa
diubah lewat environment variable `SESSION_IDLE_MINUTES` (1–480 menit).

- `getCurrentUser()` menolak dan menghapus sesi yang sudah melewati batas
  absolut maupun idle, lalu memperbarui `aktivitas_terakhir` pada setiap
  permintaan yang berhasil tervalidasi.
- Cookie `qmr_session` diperpanjang oleh proxy selama masih ada aktivitas;
  database tetap menjadi sumber kebenaran, sehingga cookie yang tertinggal
  tidak bisa dipakai kembali.
- Gunakan `npm run db:backup` sebelum mengubah pengaturan sesi jika ingin
  menyimpan catatan sesi lama.

## API Publik untuk Website Lain

Website lain dapat membaca SOP lewat `/api/v1` memakai **API key**. API key
bukan cookie login, jadi tidak perlu halaman login QMR. Key utuh hanya
ditampilkan sekali saat dibuat; database hanya menyimpan hash SHA-256.

### 1. Buat aplikasi dan API key

```bash
npm run api-key:create -- --nama "Website Lain"
```

Opsi yang berguna:

```bash
# Batasi ke divisi tertentu (id divisi bisa dilihat di menu Divisi)
npm run api-key:create -- --nama "Website Divisi" --divisi 1,2

# Key untuk aplikasi yang sudah terdaftar (rotasi key)
npm run api-key:create -- --id-aplikasi 2 --hari 90

# Tanpa batas waktu (kurang disarankan)
npm run api-key:create -- --nama "Website Lain" --tanpa-kedaluwarsa
```

Default: semua divisi, izin `sop:baca,sop:unduh`, berlaku 365 hari.
Simpan key hasil keluaran di environment variable server website lain.
Jangan menaruh key di JavaScript frontend yang bisa dibaca pengunjung.
Key contoh di `database/schema.sql` sudah dicabut; buat key baru lewat perintah
di atas.

### 2. Lihat, cabut, dan hapus key

```bash
npm run api-key:list
npm run api-key:revoke -- --id 3
npm run api-key:revoke -- --prefix qmr_live_abc
npm run api-key:delete -- --id 3
npm run api-key:delete -- --prefix qmr_live_abc
```

Key yang dicabut langsung ditolak pada permintaan berikutnya. Menghapus key terakhir milik sebuah aplikasi juga otomatis menghapus aplikasi klien tersebut.

### 3. Panggil API

```bash
curl -H "Authorization: Bearer qmr_live_..." \
  "http://localhost:3000/api/v1/sop?page=1&limit=20"
```

Header `X-API-Key: qmr_live_...` juga didukung. Endpoint yang tersedia:

| Method | Endpoint | Keterangan |
|---|---|---|
| GET | `/api/v1/divisi` | Daftar divisi yang boleh diakses + jumlah SOP |
| GET | `/api/v1/sop` | Daftar SOP aktif dengan filter dan pagination |
| GET | `/api/v1/sop/:id` | Detail satu SOP, termasuk checksum |
| GET | `/api/v1/sop/:id/download` | Unduh PDF; tambah `?inline=true` untuk pratinjau |

Filter daftar SOP:

- `page` dan `limit` (default `20`, maksimal `100`)
- `q` — cari kode, judul, penanggung jawab, atau deskripsi
- `id_divisi` — filter divisi
- `tahun_terbit` — filter tahun
- `diperbarui_sejak` — hanya SOP yang berubah setelah tanggal ISO 8601,
  misalnya `2026-12-01T00:00:00Z`

Contoh respons daftar:

```json
{
  "success": true,
  "data": [
    {
      "id": 1,
      "kode": "SOP-BU-001",
      "judul": "Perizinan Mitra Usaha",
      "divisi": { "id": 1, "nama": "Bidang Usaha" },
      "versi": "1.0",
      "tahun_terbit": 2026,
      "checksum_sha256": "…",
      "diperbarui_pada": "2026-12-01T07:00:00.000Z",
      "download_url": "http://localhost:3000/api/v1/sop/1/download"
    }
  ],
  "meta": { "page": 1, "limit": 20, "total": 1, "totalPages": 1 }
}
```

Endpoint unduh mengirim header `X-Checksum-SHA256`. Bandingkan dengan
`checksum_sha256` di detail untuk memastikan file utuh.

### 4. CORS

Untuk dipanggil dari browser website lain, atur origin yang diizinkan:

```bash
API_ALLOWED_ORIGINS=https://website-lain.example.com
```

Default `*` (semua origin). API key tetap wajib, tetapi key di browser bisa
dilihat pengunjung. Pemakaian yang disarankan: panggil API dari server website
lain, lalu teruskan datanya ke browser.

### 5. Batas dan keamanan

- Setiap aplikasi punya `batas_baca_per_menit` (default 60). Lewat batas
  menghasilkan `429` dan header `Retry-After`.
- `ip_diizinkan` dapat membatasi key ke alamat IP tertentu (dipisah koma).
- Aplikasi tanpa `semua_divisi` hanya melihat divisi di `aplikasi_divisi`.
- Semua permintaan tercatat di `log_akses_api` (aplikasi, key, method,
  endpoint, status, IP, waktu).
- API ini masih **baca saja**. Belum ada POST/PATCH/DELETE.
- Gunakan HTTPS saat produksi agar API key tidak dikirim dalam teks biasa.

## Validasi Unggah PDF

Saat menambah atau mengganti SOP, server memvalidasi berkas (FR-16):

- ekstensi harus `.pdf`, **dan** MIME type harus `application/pdf`;
- isi berkas diperiksa lewat tanda tangan PDF (`%PDF-`), sehingga berkas palsu
  yang hanya diganti ekstensi/MIME ditolak;
- ukuran maksimal 20 MB;
- nama file disanitasi (path traversal, karakter kontrol, dan karakter non-ASCII
  dibuang) sebelum disimpan di `private/uploads/sop/`.

Validasi berada di `src/lib/sopUpload.ts` dan dipakai oleh endpoint
`POST /api/admin/sop` serta `PATCH /api/admin/sop/[id]`.

## Pagination Kelola SOP

`GET /api/admin/sop` memproses filter di server sebelum `LIMIT`/`OFFSET`:

- `page` — halaman 1-based (default `1`)
- `limit` — jumlah baris per halaman (default `10`, maksimal `100`)
- `q` — pencarian pada kode, judul, penanggung jawab, dan deskripsi
- `status` — `aktif`, `nonaktif`, atau `terhapus`
- `id_divisi` — filter divisi untuk Super Admin
- `include_deleted` — sertakan SOP yang di-soft-delete

Respons menyertakan `total`, `page`, `limit`, dan `totalPages`. Halaman yang
melebihi jumlah halaman otomatis dikembalikan ke halaman terakhir.

## Backup Database

Backup memakai `pg_dump` (format custom, terkompresi) dan menghasilkan file
checksum SHA-256. Skrip membaca koneksi dari `DATABASE_URL` di `.env.local`,
mencari `pg_dump` di `PATH` atau di instalasi PostgreSQL lokal, lalu menyimpan
backup ke `backups/db/` (diabaikan Git).

```bash
npm run db:backup
```

Contoh keluaran:

```text
Backup database berhasil.
  File     : backups/db/qmr_db_20261130-144552.dump
  Ukuran   : 48.06 KB
  SHA-256  : d7429315ea9c4482a7593a3656dd5a1d0bc4f4ee09202eb04ed71af05a91814a
  Checksum : backups/db/qmr_db_20261130-144552.dump.sha256
  Retensi  : 14 hari
```

Konfigurasi opsional di `.env.local`:

```dotenv
# PG_DUMP_PATH=C:\Program Files\PostgreSQL\18\bin\pg_dump.exe
# BACKUP_DIR=./backups/db
# BACKUP_RETENTION_DAYS=14
```

`BACKUP_RETENTION_DAYS` menghapus dump lama otomatis (default 14 hari, backup
terbaru selalu dipertahankan). Set ke `0` untuk menonaktifkan penghapusan.

### Menjadwalkan backup otomatis

**Linux / macOS (cron, setiap jam 02.00):**

```cron
0 2 * * * cd /path/ke/qmr && npm run db:backup >> /var/log/qmr-backup.log 2>&1
```

**Windows Task Scheduler (harian 02.00):**

- **Program/script:** `C:\Program Files\nodejs\node.exe`
- **Add arguments:** `scripts\backup-db.mjs`
- **Start in:** `C:\Users\User\Documents\QMR`

Alternatif: jalankan `scripts\backup-db.cmd` sebagai *script*, dengan folder
kerja root proyek.

Pastikan folder backup berada di luar `public/` dan disalin ke lokasi lain
(misalnya storage terpisah) agar tidak ikut hilang jika server rusak. Isi backup
mengandung data sensitif.

### Memulihkan backup

Skrip restore **menimpa seluruh isi database tujuan** (`--clean --if-exists`)
dalam satu transaksi. Selalu uji ke database terpisah lebih dulu.

```bash
# 1. Verifikasi file & checksum tanpa mengubah database
npm run db:restore -- backups/db/qmr_db_20261130-144552.dump --dry-run

# 2. Restore ke database lain untuk uji coba
npm run db:restore -- backups/db/qmr_db_20261130-144552.dump --dbname=qmr_restore_test --yes

# 3. Restore ke database produksi (setelah uji coba berhasil)
npm run db:restore -- backups/db/qmr_db_20261130-144552.dump --yes
```

`pg_restore` dicari otomatis; bisa ditentukan lewat `PG_RESTORE_PATH` di
`.env.local`. Versi `pg_dump`/`pg_restore` harus minimal sama dengan versi
server PostgreSQL.

> **Catatan:** backup ini hanya mencakup database. File PDF SOP di
> `private/uploads/sop/` perlu dicadangkan terpisah, misalnya:
>
> ```bash
> mkdir -p backups/files
> tar -czf backups/files/sop_$(date +%Y%m%d).tar.gz private/uploads/sop
> ```
>
> Atau di Windows (PowerShell):
>
> ```powershell
> New-Item -ItemType Directory -Force -Path backups\files | Out-Null
> Compress-Archive -Path private\uploads\sop\* -DestinationPath backups\files\sop_20261130.zip -Force
> ```

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
