import { cookies } from 'next/headers';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { query } from './db';
import type { Pengguna, PeranPengguna } from './db';
import {
  SESSION_COOKIE_NAME,
  getIdleTimeoutMinutes,
  getIdleTimeoutSeconds,
} from './sessionConfig';

/** Batas absolut sesi, terlepas dari aktivitas. */
const SESSION_DURATION_HOURS = 24;

export interface AuthUser {
  id: number;
  nama: string;
  username: string;
  peran: PeranPengguna;
  id_divisi: number | null;
  nama_divisi?: string | null;
  wajib_ganti_sandi: boolean;
}

export interface LoginResult {
  success: boolean;
  error?: string;
  user?: AuthUser;
}

/**
 * Otentikasi username dan password terhadap basis data qmr_db
 */
export async function authenticateUser(
  username: string,
  passwordPlain: string,
  ipAddress = '127.0.0.1',
  userAgent = ''
): Promise<LoginResult> {
  const cleanUsername = username.trim().toLowerCase();

  // 1. Cari pengguna berdasarkan username
  const res = await query<Pengguna>(
    `SELECT * FROM pengguna WHERE LOWER(username) = $1 LIMIT 1`,
    [cleanUsername]
  );

  if (res.rows.length === 0) {
    return { success: false, error: 'Username atau kata sandi salah.' };
  }

  const user = res.rows[0];

  // 2. Cek apakah akun dinonaktifkan
  if (user.status === 'nonaktif') {
    return {
      success: false,
      error: 'Akun Anda telah dinonaktifkan. Silakan hubungi admin.',
    };
  }

  // 3. Cek apakah akun sedang terkunci sementara
  if (user.terkunci_sampai && new Date(user.terkunci_sampai) > new Date()) {
    const sisaMenit = Math.ceil(
      (new Date(user.terkunci_sampai).getTime() - Date.now()) / (60 * 1000)
    );
    return {
      success: false,
      error: `Akun terkunci sementara karena beberapa kali gagal login. Silakan coba lagi dalam ${sisaMenit} menit.`,
    };
  }

  // 4. Periksa kecocokan kata sandi dengan bcrypt
  const isMatch = await bcrypt.compare(passwordPlain, user.password_hash);

  if (!isMatch) {
    // Tambah jumlah percobaan gagal
    const newGagal = (user.percobaan_gagal || 0) + 1;

    if (newGagal >= 5) {
      // Kunci selama 15 menit jika 5x gagal berturut-turut (PRD FR-04)
      await query(
        `UPDATE pengguna 
         SET percobaan_gagal = $1, terkunci_sampai = CURRENT_TIMESTAMP + INTERVAL '15 minutes'
         WHERE id = $2`,
        [newGagal, user.id]
      );
      return {
        success: false,
        error:
          'Terlalu banyak percobaan gagal. Akun dikunci sementara selama 15 menit.',
      };
    } else {
      await query(
        `UPDATE pengguna SET percobaan_gagal = $1 WHERE id = $2`,
        [newGagal, user.id]
      );
      return { success: false, error: 'Username atau kata sandi salah.' };
    }
  }

  // 5. Password benar: reset percobaan gagal & perbarui waktu login
  await query(
    `UPDATE pengguna 
     SET percobaan_gagal = 0, terkunci_sampai = NULL, terakhir_login = CURRENT_TIMESTAMP 
     WHERE id = $1`,
    [user.id]
  );

  // 6. Buat token sesi baru
  const token = crypto.randomBytes(32).toString('hex');
  const expiredAt = new Date(
    Date.now() + SESSION_DURATION_HOURS * 60 * 60 * 1000
  );

  await query(
    `INSERT INTO sesi (id_pengguna, token, ip_address, user_agent, kedaluwarsa)
     VALUES ($1, $2, $3, $4, $5)`,
    [user.id, token, ipAddress, userAgent, expiredAt]
  );

  // 7. Set cookie di browser
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    // Cookie mengikuti batas idle dan diperpanjang proxy saat ada aktivitas.
    // Masa berlaku absolut tetap dijaga oleh kolom `kedaluwarsa` di database.
    maxAge: getIdleTimeoutSeconds(),
  });

  // Catat ke log_aktivitas
  try {
    await query(
      `INSERT INTO log_aktivitas (id_pengguna, aksi, keterangan)
       VALUES ($1, 'ubah_akun', $2)`,
      [user.id, `Pengguna ${user.username} (${user.peran}) berhasil login`]
    );
  } catch (err) {
    console.error('Gagal mencatat log login:', err);
  }

  // Ambil nama divisi jika ada
  let namaDivisi: string | null = null;
  if (user.id_divisi) {
    const divRes = await query<{ nama_divisi: string }>(
      `SELECT nama_divisi FROM divisi WHERE id = $1`,
      [user.id_divisi]
    );
    if (divRes.rows.length > 0) {
      namaDivisi = divRes.rows[0].nama_divisi;
    }
  }

  return {
    success: true,
    user: {
      id: user.id,
      nama: user.nama,
      username: user.username,
      peran: user.peran,
      id_divisi: user.id_divisi,
      nama_divisi: namaDivisi,
      wajib_ganti_sandi: user.wajib_ganti_sandi,
    },
  };
}

/**
 * Dapatkan pengguna yang sedang login dari cookie sesi aktif
 */
export async function getCurrentUser(): Promise<AuthUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;

  if (!token) {
    return null;
  }

  const res = await query<
    Pengguna & {
      nama_divisi: string | null;
      sesi_id: number;
      kedaluwarsa: Date;
      aktivitas_terakhir: Date;
    }
  >(
    `SELECT p.*, d.nama_divisi, s.id as sesi_id, s.kedaluwarsa, s.aktivitas_terakhir
     FROM sesi s
     JOIN pengguna p ON s.id_pengguna = p.id
     LEFT JOIN divisi d ON p.id_divisi = d.id
     WHERE s.token = $1
     LIMIT 1`,
    [token]
  );

  if (res.rows.length === 0) {
    return null;
  }

  const row = res.rows[0];
  const now = Date.now();
  const absoluteExpired =
    !row.kedaluwarsa || new Date(row.kedaluwarsa).getTime() <= now;

  const lastActivity = new Date(row.aktivitas_terakhir).getTime();
  const idleLimitMs = getIdleTimeoutMinutes() * 60 * 1000;
  const idleExpired =
    !Number.isFinite(lastActivity) || now - lastActivity > idleLimitMs;

  if (row.status !== 'aktif' || absoluteExpired || idleExpired) {
    // Sesi tidak valid: hapus record agar tidak menumpuk dan tidak bisa dipakai lagi.
    await query('DELETE FROM sesi WHERE id = $1', [row.sesi_id]).catch(
      () => {}
    );
    return null;
  }

  // Setiap permintaan yang tervalidasi memperbarui aktivitas terakhir sesi.
  await query(
    `UPDATE sesi SET aktivitas_terakhir = CURRENT_TIMESTAMP WHERE id = $1`,
    [row.sesi_id]
  ).catch(() => {});

  return {
    id: row.id,
    nama: row.nama,
    username: row.username,
    peran: row.peran,
    id_divisi: row.id_divisi,
    nama_divisi: row.nama_divisi,
    wajib_ganti_sandi: row.wajib_ganti_sandi,
  };
}

/**
 * Logout dan hapus sesi pengguna
 */
export async function logoutUser(): Promise<void> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;

  if (token) {
    await query(`DELETE FROM sesi WHERE token = $1`, [token]);
    cookieStore.delete(SESSION_COOKIE_NAME);
  }
}

