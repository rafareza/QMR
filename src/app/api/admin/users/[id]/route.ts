import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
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
        { error: 'Akses ditolak. Hanya Super Admin yang berwenang.' },
        { status: 403 }
      );
    }

    const { id } = await params;
    const targetUserId = parseInt(id, 10);
    if (isNaN(targetUserId)) {
      return NextResponse.json({ error: 'ID tidak valid' }, { status: 400 });
    }

    const body = await request.json();
    const { action, status, newPassword } = body;

    if (action === 'toggle_status') {
      if (!['aktif', 'nonaktif'].includes(status)) {
        return NextResponse.json(
          { error: 'Status harus aktif atau nonaktif' },
          { status: 400 }
        );
      }

      await query(`UPDATE pengguna SET status = $1 WHERE id = $2`, [
        status,
        targetUserId,
      ]);

      await query(
        `INSERT INTO log_aktivitas (id_pengguna, aksi, keterangan)
         VALUES ($1, 'nonaktif_akun', $2)`,
        [
          currentUser.id,
          `Super Admin mengubah status user ID ${targetUserId} menjadi ${status}`,
        ]
      );

      return NextResponse.json({
        success: true,
        message: `Status pengguna berhasil diubah ke ${status}.`,
      });
    }

    if (action === 'reset_password') {
      if (!newPassword || newPassword.length < 6) {
        return NextResponse.json(
          { error: 'Kata sandi baru minimal 6 karakter' },
          { status: 400 }
        );
      }

      const hash = await bcrypt.hash(newPassword, 10);
      await query(
        `UPDATE pengguna 
         SET password_hash = $1, wajib_ganti_sandi = TRUE, percobaan_gagal = 0, terkunci_sampai = NULL 
         WHERE id = $2`,
        [hash, targetUserId]
      );

      await query(
        `INSERT INTO log_aktivitas (id_pengguna, aksi, keterangan)
         VALUES ($1, 'reset_sandi', $2)`,
        [currentUser.id, `Super Admin mereset kata sandi user ID ${targetUserId}`]
      );

      return NextResponse.json({
        success: true,
        message: 'Kata sandi berhasil direset.',
      });
    }

    return NextResponse.json({ error: 'Aksi tidak dikenal' }, { status: 400 });
  } catch (error) {
    console.error('Error updating user:', error);
    return NextResponse.json(
      { error: 'Gagal memperbarui data pengguna' },
      { status: 500 }
    );
  }
}
