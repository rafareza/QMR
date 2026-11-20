import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const res = await query(
      `SELECT 
         d.id, 
         d.nama_divisi, 
         d.keterangan,
         COUNT(DISTINCT s.id) FILTER (WHERE s.dihapus_pada IS NULL) AS jumlah_sop,
         COUNT(DISTINCT p.id) FILTER (WHERE p.status = 'aktif') AS jumlah_pengguna
       FROM divisi d
       LEFT JOIN sop s ON d.id = s.id_divisi
       LEFT JOIN pengguna p ON d.id = p.id_divisi
       GROUP BY d.id, d.nama_divisi, d.keterangan
       ORDER BY d.id ASC`
    );

    return NextResponse.json({ divisions: res.rows });
  } catch (error) {
    console.error('Error fetching divisions:', error);
    return NextResponse.json(
      { error: 'Gagal mengambil data divisi' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser || currentUser.peran !== 'super_admin') {
      return NextResponse.json(
        { error: 'Akses ditolak. Hanya Super Admin yang berwenang mengelola divisi.' },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { nama_divisi, keterangan } = body;

    if (!nama_divisi || !nama_divisi.trim()) {
      return NextResponse.json(
        { error: 'Nama divisi wajib diisi.' },
        { status: 400 }
      );
    }

    // Cek apakah nama divisi sudah digunakan
    const existing = await query(
      `SELECT id FROM divisi WHERE LOWER(nama_divisi) = LOWER($1)`,
      [nama_divisi.trim()]
    );

    if (existing.rows.length > 0) {
      return NextResponse.json(
        { error: 'Divisi dengan nama tersebut sudah ada.' },
        { status: 409 }
      );
    }

    const insertRes = await query(
      `INSERT INTO divisi (nama_divisi, keterangan)
       VALUES ($1, $2)
       RETURNING id, nama_divisi, keterangan`,
      [nama_divisi.trim(), keterangan?.trim() || null]
    );

    // Catat log aktivitas
    await query(
      `INSERT INTO log_aktivitas (id_pengguna, aksi, keterangan)
       VALUES ($1, 'tambah', $2)`,
      [
        currentUser.id,
        `Super Admin menambahkan divisi baru: ${nama_divisi.trim()}`,
      ]
    );

    return NextResponse.json(
      { success: true, division: insertRes.rows[0] },
      { status: 201 }
    );
  } catch (error) {
    console.error('Error creating division:', error);
    return NextResponse.json(
      { error: 'Gagal menambahkan divisi baru' },
      { status: 500 }
    );
  }
}
