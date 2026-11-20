import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import path from 'path';
import fs from 'fs/promises';
import { query } from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser || (currentUser.peran !== 'super_admin' && currentUser.peran !== 'admin_divisi')) {
      return NextResponse.json(
        { error: 'Akses ditolak. Anda tidak memiliki izin mengelola SOP.' },
        { status: 403 }
      );
    }

    const { id } = await params;
    const sopId = parseInt(id, 10);
    if (isNaN(sopId)) {
      return NextResponse.json({ error: 'ID SOP tidak valid.' }, { status: 400 });
    }

    // Ambil data SOP saat ini
    const currentRes = await query<{
      id: number;
      id_divisi: number;
      kode_sop: string;
      nama_sop: string;
      versi: string;
      path_file: string;
      ukuran_file: number | null;
      checksum_sha256: string | null;
    }>('SELECT * FROM sop WHERE id = $1', [sopId]);

    if (currentRes.rows.length === 0) {
      return NextResponse.json({ error: 'Dokumen SOP tidak ditemukan.' }, { status: 404 });
    }

    const existingSop = currentRes.rows[0];

    // PEMBATASAN OTORISASI DIVISI (PRD US-13 & FR-19):
    // Admin Divisi HANYA boleh mengubah SOP milik divisinya sendiri!
    if (currentUser.peran === 'admin_divisi') {
      if (existingSop.id_divisi !== currentUser.id_divisi) {
        return NextResponse.json(
          { error: 'Akses ditolak. Anda tidak berwenang mengubah dokumen SOP divisi lain.' },
          { status: 403 }
        );
      }
    }

    const formData = await request.formData();
    const action = formData.get('action') as string | null;

    // Tindakan Restore (Pemulihan Soft Delete - PRD FR-20)
    if (action === 'restore') {
      if (currentUser.peran !== 'super_admin') {
        return NextResponse.json(
          { error: 'Hanya Super Admin yang dapat memulihkan dokumen SOP yang terhapus.' },
          { status: 403 }
        );
      }

      await query(
        `UPDATE sop SET dihapus_pada = NULL, status = 'aktif' WHERE id = $1`,
        [sopId]
      );

      await query(
        `INSERT INTO log_aktivitas (id_pengguna, id_sop, aksi, keterangan)
         VALUES ($1, $2, 'ubah', $3)`,
        [currentUser.id, sopId, `Super Admin memulihkan SOP terhapus: ${existingSop.kode_sop}`]
      );

      return NextResponse.json({ success: true, message: 'Dokumen SOP berhasil dipulihkan.' });
    }

    const kode_sop = (formData.get('kode_sop') as string)?.trim();
    const nama_sop = (formData.get('nama_sop') as string)?.trim();
    const raw_id_divisi = formData.get('id_divisi') as string | null;
    const deskripsi = (formData.get('deskripsi') as string)?.trim() || null;
    const tahun_terbit = parseInt(formData.get('tahun_terbit') as string, 10);
    const versi = (formData.get('versi') as string)?.trim() || existingSop.versi;
    const tanggal_berlaku = (formData.get('tanggal_berlaku') as string)?.trim() || null;
    const penanggung_jawab = (formData.get('penanggung_jawab') as string)?.trim() || null;
    const status = (formData.get('status') as string)?.trim() || 'aktif';
    const file = formData.get('file') as File | null;

    if (!kode_sop || !nama_sop || isNaN(tahun_terbit)) {
      return NextResponse.json(
        { error: 'Kode SOP, Nama SOP, dan Tahun Terbit wajib diisi.' },
        { status: 400 }
      );
    }

    // Tentukan id_divisi baru:
    // Admin Divisi TIDAK boleh memindahkan divisi SOP (FR-19).
    // Hanya Super Admin yang boleh mengubah id_divisi.
    let new_id_divisi = existingSop.id_divisi;
    if (currentUser.peran === 'super_admin' && raw_id_divisi) {
      const parsedDiv = parseInt(raw_id_divisi, 10);
      if (!isNaN(parsedDiv)) {
        new_id_divisi = parsedDiv;
      }
    }

    // Periksa keunikan kode_sop terhadap SOP lain
    const duplicateCheck = await query(
      `SELECT id FROM sop WHERE LOWER(kode_sop) = LOWER($1) AND id != $2`,
      [kode_sop, sopId]
    );
    if (duplicateCheck.rows.length > 0) {
      return NextResponse.json(
        { error: `Kode SOP "${kode_sop}" sudah digunakan oleh dokumen lain.` },
        { status: 409 }
      );
    }

    // Penanganan Penggantian File PDF jika ada file baru diunggah
    let path_file = existingSop.path_file;
    let ukuran_file = existingSop.ukuran_file;
    let checksum_sha256 = existingSop.checksum_sha256;

    if (file && file.size > 0) {
      if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') {
        return NextResponse.json(
          { error: 'File SOP harus berformat PDF.' },
          { status: 400 }
        );
      }

      if (file.size > 20 * 1024 * 1024) {
        return NextResponse.json(
          { error: 'Ukuran file PDF melebihi batas 20 MB.' },
          { status: 400 }
        );
      }

      const bytes = await file.arrayBuffer();
      const buffer = Buffer.from(bytes);

      ukuran_file = buffer.length;
      checksum_sha256 = crypto.createHash('sha256').update(buffer).digest('hex');

      const sanitizedFileName = `${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
      const uploadDir = path.join(process.cwd(), 'public', 'uploads', 'sop');
      await fs.mkdir(uploadDir, { recursive: true });
      await fs.writeFile(path.join(uploadDir, sanitizedFileName), buffer);

      path_file = `/uploads/sop/${sanitizedFileName}`;
    }

    // Update dokumen SOP
    const updateRes = await query(
      `UPDATE sop SET
        kode_sop = $1,
        nama_sop = $2,
        id_divisi = $3,
        deskripsi = $4,
        tahun_terbit = $5,
        versi = $6,
        tanggal_berlaku = $7,
        penanggung_jawab = $8,
        status = $9,
        path_file = $10,
        ukuran_file = $11,
        checksum_sha256 = $12
       WHERE id = $13
       RETURNING *`,
      [
        kode_sop,
        nama_sop,
        new_id_divisi,
        deskripsi,
        tahun_terbit,
        versi,
        tanggal_berlaku,
        penanggung_jawab,
        status,
        path_file,
        ukuran_file,
        checksum_sha256,
        sopId,
      ]
    );

    const updatedSop = updateRes.rows[0];

    // Catat log aktivitas perubahan
    await query(
      `INSERT INTO log_aktivitas (id_pengguna, id_sop, aksi, keterangan)
       VALUES ($1, $2, 'ubah', $3)`,
      [
        currentUser.id,
        sopId,
        `${currentUser.peran === 'super_admin' ? 'Super Admin' : 'Admin Divisi'} memperbarui dokumen SOP ${kode_sop} (versi ${versi})`,
      ]
    );

    return NextResponse.json({
      success: true,
      sop: updatedSop,
      message: 'Dokumen SOP berhasil diperbarui.',
    });
  } catch (error) {
    console.error('Error updating SOP:', error);
    return NextResponse.json(
      { error: 'Gagal memperbarui dokumen SOP.' },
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
    if (!currentUser || (currentUser.peran !== 'super_admin' && currentUser.peran !== 'admin_divisi')) {
      return NextResponse.json(
        { error: 'Akses ditolak. Anda tidak berwenang menghapus dokumen SOP.' },
        { status: 403 }
      );
    }

    const { id } = await params;
    const sopId = parseInt(id, 10);
    const permanent = request.nextUrl.searchParams.get('permanent') === 'true';

    if (isNaN(sopId)) {
      return NextResponse.json({ error: 'ID SOP tidak valid.' }, { status: 400 });
    }

    const checkRes = await query<{
      id: number;
      id_divisi: number;
      kode_sop: string;
      nama_sop: string;
      path_file: string;
    }>('SELECT id, id_divisi, kode_sop, nama_sop, path_file FROM sop WHERE id = $1', [sopId]);

    if (checkRes.rows.length === 0) {
      return NextResponse.json({ error: 'Dokumen SOP tidak ditemukan.' }, { status: 404 });
    }

    const sopToDelete = checkRes.rows[0];

    // PEMBATASAN OTORISASI DIVISI (PRD US-13 & FR-19):
    // Admin Divisi HANYA boleh menghapus SOP divisinya sendiri!
    if (currentUser.peran === 'admin_divisi') {
      if (sopToDelete.id_divisi !== currentUser.id_divisi) {
        return NextResponse.json(
          { error: 'Akses ditolak. Anda tidak berwenang menghapus dokumen SOP divisi lain.' },
          { status: 403 }
        );
      }
    }

    // Permanen Delete
    if (permanent) {
        if (currentUser.peran !== 'super_admin') {
            return NextResponse.json({ error: 'Hanya Super Admin yang dapat menghapus permanen.' }, { status: 403 });
        }

        // Hapus file fisik
        try {
            const filePath = path.join(process.cwd(), 'public', sopToDelete.path_file);
            await fs.unlink(filePath);
        } catch (err) {
            console.warn('File fisik tidak ditemukan, lanjut menghapus record DB.');
        }

        // Catat log aktivitas SEBELUM record dihapus (menghindari pelanggaran foreign key)
        await query(
            `INSERT INTO log_aktivitas (id_pengguna, id_sop, aksi, keterangan)
             VALUES ($1, $2, 'hapus', $3)`,
            [currentUser.id, sopId, `Super Admin menghapus PERMANEN SOP: ${sopToDelete.kode_sop}`]
        );

        await query('DELETE FROM sop WHERE id = $1', [sopId]);

        return NextResponse.json({ success: true, message: 'Dokumen SOP dihapus permanen.' });
    }

    // Soft delete sesuai PRD FR-18: set dihapus_pada = CURRENT_TIMESTAMP
    await query(
      `UPDATE sop 
       SET dihapus_pada = CURRENT_TIMESTAMP, status = 'nonaktif' 
       WHERE id = $1`,
      [sopId]
    );

    // Catat log aktivitas
    await query(
      `INSERT INTO log_aktivitas (id_pengguna, id_sop, aksi, keterangan)
       VALUES ($1, $2, 'hapus', $3)`,
      [
        currentUser.id,
        sopId,
        `${currentUser.peran === 'super_admin' ? 'Super Admin' : 'Admin Divisi'} menghapus (soft delete) SOP: ${sopToDelete.kode_sop} - ${sopToDelete.nama_sop}`,
      ]
    );

    return NextResponse.json({
      success: true,
      message: `Dokumen SOP "${sopToDelete.kode_sop}" berhasil dihapus (soft delete).`,
    });
  } catch (error) {
    console.error('Error deleting SOP:', error);
    return NextResponse.json(
      { error: 'Gagal menghapus dokumen SOP.' },
      { status: 500 }
    );
  }
}

