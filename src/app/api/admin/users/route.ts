import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { query } from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';

export async function GET() {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser || currentUser.peran !== 'super_admin') {
      return NextResponse.json(
        { error: 'Akses ditolak. Hanya Super Admin yang berwenang.' },
        { status: 403 }
      );
    }

    const res = await query(
      `SELECT 
         p.id, 
         p.nama, 
         p.username, 
         p.peran, 
         p.id_divisi, 
         d.nama_divisi, 
         p.status, 
         p.wajib_ganti_sandi,
         p.percobaan_gagal,
         p.terkunci_sampai,
         p.terakhir_login,
         p.dibuat_pada
       FROM pengguna p
       LEFT JOIN divisi d ON p.id_divisi = d.id
       ORDER BY p.id ASC`
    );

    return NextResponse.json({ users: res.rows });
  } catch (error) {
    console.error('Error fetching users:', error);
    return NextResponse.json(
      { error: 'Gagal mengambil daftar pengguna' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser || currentUser.peran !== 'super_admin') {
      return NextResponse.json(
        { error: 'Akses ditolak. Hanya Super Admin yang berwenang.' },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { nama, username, password, peran, id_divisi } = body;

    if (!nama || !username || !password || !peran) {
      return NextResponse.json(
        { error: 'Nama, username, kata sandi, dan peran wajib diisi.' },
        { status: 400 }
      );
    }

    // Admin Divisi wajib memilih divisi
    if (peran === 'admin_divisi' && !id_divisi) {
      return NextResponse.json(
        { error: 'Admin Divisi wajib memiliki divisi tugas.' },
        { status: 400 }
      );
    }

    // Cek username unik
    const existing = await query(
      `SELECT id FROM pengguna WHERE LOWER(username) = LOWER($1)`,
      [username.trim()]
    );
    if (existing.rows.length > 0) {
      return NextResponse.json(
        { error: 'Username sudah digunakan oleh pengguna lain.' },
        { status: 409 }
      );
    }

    // Hash password
    const passwordHash = await bcrypt.hash(password, 10);

    const result = await query(
      `INSERT INTO pengguna (nama, username, password_hash, peran, id_divisi, dibuat_oleh, status, wajib_ganti_sandi)
       VALUES ($1, $2, $3, $4, $5, $6, 'aktif', TRUE)
       RETURNING id, nama, username, peran, id_divisi, status, wajib_ganti_sandi, dibuat_pada`,
      [
        nama.trim(),
        username.trim().toLowerCase(),
        passwordHash,
        peran,
        id_divisi || null,
        currentUser.id,
      ]
    );

    // Catat log aktivitas
    await query(
      `INSERT INTO log_aktivitas (id_pengguna, aksi, keterangan)
       VALUES ($1, 'buat_akun', $2)`,
      [
        currentUser.id,
        `Super Admin membuat akun baru: ${username} (${peran})`,
      ]
    );

    return NextResponse.json(
      { success: true, user: result.rows[0] },
      { status: 201 }
    );
  } catch (error) {
    console.error('Error creating user:', error);
    return NextResponse.json(
      { error: 'Gagal membuat akun baru' },
      { status: 500 }
    );
  }
}
