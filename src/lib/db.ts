import { Pool } from 'pg';
import type { QueryResult, QueryResultRow } from 'pg';

const globalForPg = globalThis as unknown as {
  pgPool: Pool | undefined;
};

export const pool =
  globalForPg.pgPool ??
  new Pool({
    connectionString:
      process.env.DATABASE_URL ||
      'postgresql://postgres:rafareza07@localhost:5432/qmr_db',
  });

if (process.env.NODE_ENV !== 'production') {
  globalForPg.pgPool = pool;
}

export async function query<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params?: unknown[]
): Promise<QueryResult<T>> {
  return pool.query<T>(text, params);
}

// Database Entities based on Rancangan_Basis_Data_dan_Antarmuka_QMR v1.2
export interface Divisi {
  id: number;
  nama_divisi: string;
  keterangan: string | null;
}

export type PeranPengguna = 'user' | 'admin_divisi' | 'super_admin';
export type StatusAkun = 'aktif' | 'nonaktif';

export interface Pengguna {
  id: number;
  nama: string;
  username: string;
  password_hash: string;
  peran: PeranPengguna;
  id_divisi: number | null;
  dibuat_oleh: number | null;
  status: StatusAkun;
  wajib_ganti_sandi: boolean;
  percobaan_gagal: number;
  terkunci_sampai: Date | null;
  terakhir_login: Date | null;
  dibuat_pada: Date;
}

export type StatusSOP = 'aktif' | 'nonaktif';

export interface SOP {
  id: number;
  id_divisi: number;
  kode_sop: string;
  nama_sop: string;
  deskripsi: string | null;
  tahun_terbit: number;
  versi: string;
  tanggal_berlaku: string | null;
  penanggung_jawab: string | null;
  status: StatusSOP;
  path_file: string;
  ukuran_file: number | null;
  checksum_sha256: string | null;
  versi_data: number;
  dibuat_pada: Date;
  diperbarui_pada: Date;
  dihapus_pada: Date | null;
}

export type StatusAplikasi = 'aktif' | 'nonaktif';

export interface AplikasiKlien {
  id: number;
  nama_aplikasi: string;
  kontak_nama: string | null;
  kontak_email: string | null;
  izin: string;
  semua_divisi: boolean;
  batas_baca_per_menit: number;
  batas_tulis_per_menit: number;
  ip_diizinkan: string | null;
  status: StatusAplikasi;
  dibuat_oleh: number;
  dibuat_pada: Date;
}

export interface ApiKey {
  id: number;
  id_aplikasi: number;
  prefix: string;
  key_hash: string;
  kedaluwarsa_pada: string | null;
  dicabut_pada: Date | null;
  terakhir_dipakai: Date | null;
  dibuat_pada: Date;
}

export interface AplikasiDivisi {
  id_aplikasi: number;
  id_divisi: number;
}

export type AksiLog =
  | 'tambah'
  | 'ubah'
  | 'hapus'
  | 'buat_akun'
  | 'ubah_akun'
  | 'reset_sandi'
  | 'nonaktif_akun'
  | 'buat_api_key'
  | 'cabut_api_key';

export interface LogAktivitas {
  id: number;
  id_pengguna: number | null;
  id_aplikasi: number | null;
  id_sop: number | null;
  aksi: AksiLog;
  keterangan: string | null;
  waktu: Date;
}

export interface LogAksesApi {
  id: number;
  id_aplikasi: number | null;
  id_api_key: number | null;
  metode: string;
  endpoint: string;
  kode_status: number;
  ip: string;
  waktu: Date;
}

export interface Sesi {
  id: number;
  id_pengguna: number;
  token: string;
  ip_address: string | null;
  user_agent: string | null;
  dibuat_pada: Date;
  kedaluwarsa: Date;
  aktivitas_terakhir: Date;
}
