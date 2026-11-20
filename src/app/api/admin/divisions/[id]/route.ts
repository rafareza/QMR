import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser || currentUser.peran !== 'super_admin') {
      return NextResponse.json(
        { error: 'Akses ditolak. Hanya Super Admin yang berwenang mengubah divisi.' },
        { status: 403 }
      );
    }

    const { id } = await params;
    const divisionId = parseInt(id, 10);
    if (isNaN(divisionId)) {
      return NextResponse.json({ error: 'ID divisi tidak valid' }, { status: 400 });
    }

    const body = await request.json();
    const { nama_divisi, keterangan } = body;

    if (!nama_divisi || !nama_divisi.trim()) {
      return NextResponse.json(
        { error: 'Nama divisi tidak boleh kosong.' },
        { status: 400 }
      );
    }

    // Pastikan tidak menduplikasi nama divisi lain
    const duplicateCheck = await query(
      `SELECT id FROM divisi WHERE LOWER(nama_divisi) = LOWER($1) AND id != $2`,
      [nama_divisi.trim(), divisionId]
    );

    if (duplicateCheck.rows.length > 0) {
      return NextResponse.json(
        { error: 'Nama divisi tersebut sudah digunakan oleh divisi lain.' },
        { status: 409 }
      );
    }

    const updateRes = await query(
      `UPDATE divisi
       SET nama_divisi = $1, keterangan = $2
       WHERE id = $3
       RETURNING id, nama_divisi, keterangan`,
      [nama_divisi.trim(), keterangan?.trim() || null, divisionId]
    );

    if (updateRes.rows.length === 0) {
      return NextResponse.json({ error: 'Divisi tidak ditemukan.' }, { status: 404 });
    }

    // Catat log aktivitas
    await query(
      `INSERT INTO log_aktivitas (id_pengguna, aksi, keterangan)
       VALUES ($1, 'ubah', $2)`,
      [
        currentUser.id,
        `Super Admin memperbarui data divisi ID ${divisionId}: ${nama_divisi.trim()}`,
      ]
    );

    return NextResponse.json({
      success: true,
      division: updateRes.rows[0],
    });
  } catch (error) {
    console.error('Error updating division:', error);
    return NextResponse.json(
      { error: 'Gagal memperbarui divisi' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser || currentUser.peran !== 'super_admin') {
      return NextResponse.json(
        { error: 'Akses ditolak. Hanya Super Admin yang berwenang menghapus divisi.' },
        { status: 403 }
      );
    }

    const { id } = await params;
    const divisionId = parseInt(id, 10);
    if (isNaN(divisionId)) {
      return NextResponse.json({ error: 'ID divisi tidak valid' }, { status: 400 });
    }

    // Ambil data divisi sebelum dihapus
    const divRes = await query<{ id: number; nama_divisi: string }>(
      `SELECT id, nama_divisi FROM divisi WHERE id = $1`,
      [divisionId]
    );

    if (divRes.rows.length === 0) {
      return NextResponse.json({ error: 'Divisi tidak ditemukan.' }, { status: 404 });
    }

    const divisionName = divRes.rows[0].nama_divisi;

    // ATURAN BISNIS FR-21: Divisi yang masih memiliki SOP tidak dapat dihapus
    const sopCountRes = await query<{ count: string }>(
      `SELECT COUNT(*) FROM sop WHERE id_divisi = $1`,
      [divisionId]
    );
    const sopCount = parseInt(sopCountRes.rows[0]?.count || '0', 10);

    if (sopCount > 0) {
      return NextResponse.json(
        {
          error: `Divisi "${divisionName}" tidak dapat dihapus karena masih memiliki ${sopCount} dokumen SOP. Silakan pindahkan atau kelola SOP tersebut terlebih dahulu.`,
        },
        { status: 400 }
      );
    }

    // Hapus divisi
    await query(`DELETE FROM divisi WHERE id = $1`, [divisionId]);

    // Catat log aktivitas
    await query(
      `INSERT INTO log_aktivitas (id_pengguna, aksi, keterangan)
       VALUES ($1, 'hapus', $2)`,
      [
        currentUser.id,
        `Super Admin menghapus divisi: ${divisionName} (ID: ${divisionId})`,
      ]
    );

    return NextResponse.json({
      success: true,
      message: `Divisi "${divisionName}" berhasil dihapus.`,
    });
  } catch (error) {
    console.error('Error deleting division:', error);
    return NextResponse.json(
      { error: 'Gagal menghapus divisi.' },
      { status: 500 }
    );
  }
}

