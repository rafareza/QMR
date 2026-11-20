import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import path from 'path';
import fs from 'fs/promises';
import { query } from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';

const RETENTION_DAYS = 30;

async function purgeExpiredSops(userId: number) {
  const purgeDate = new Date();
  purgeDate.setDate(purgeDate.getDate() - RETENTION_DAYS);

  const expired = await query<{
    id: number;
    kode_sop: string;
    nama_sop: string;
    path_file: string;
  }>(
    `SELECT id, kode_sop, nama_sop, path_file FROM sop
     WHERE dihapus_pada IS NOT NULL AND dihapus_pada < $1`,
    [purgeDate]
  );

  for (const sop of expired.rows) {
    try {
      const filePath = path.join(process.cwd(), 'public', sop.path_file);
      await fs.unlink(filePath);
    } catch {
      // File fisik mungkin sudah tidak ada; tetap hapus record DB.
    }

    // Catat log SEBELUM record dihapus (menghindari pelanggaran foreign key)
    await query(
      `INSERT INTO log_aktivitas (id_pengguna, id_sop, aksi, keterangan)
       VALUES ($1, $2, 'hapus', $3)`,
      [
        userId,
        sop.id,
        `Sistem menghapus permanen SOP setelah melewati masa retensi ${RETENTION_DAYS} hari: ${sop.kode_sop} - ${sop.nama_sop}`,
      ]
    );

    await query('DELETE FROM sop WHERE id = $1', [sop.id]);
  }

  return expired.rows.length;
}

export async function GET(request: NextRequest) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const filterDivisi = searchParams.get('id_divisi');
    const includeDeleted = searchParams.get('include_deleted') === 'true';

    // Terapkan masa retensi 30 hari: SOP yang sudah lewat batas dihapus permanen.
    if (currentUser.peran === 'super_admin') {
      await purgeExpiredSops(currentUser.id);
    }

    let sql = `
      SELECT 
        s.id,
        s.id_divisi,
        d.nama_divisi,
        s.kode_sop,
        s.nama_sop,
        s.deskripsi,
        s.tahun_terbit,
        s.versi,
        s.tanggal_berlaku,
        s.penanggung_jawab,
        s.status,
        s.path_file,
        s.ukuran_file,
        s.checksum_sha256,
        s.versi_data,
        s.dibuat_pada,
        s.diperbarui_pada,
        s.dihapus_pada
      FROM sop s
      JOIN divisi d ON s.id_divisi = d.id
      WHERE 1=1
    `;

    const params: unknown[] = [];

    // Filter soft delete: jika bukan super admin atau tidak diminta, jangan tampilkan yang terhapus
    if (!includeDeleted) {
      sql += ` AND s.dihapus_pada IS NULL`;
    }

    // PEMBATASAN OTORISASI:
    // Admin Divisi HANYA boleh melihat SOP divisinya sendiri (PRD US-13 & FR-19)
    if (currentUser.peran === 'admin_divisi') {
      params.push(currentUser.id_divisi);
      sql += ` AND s.id_divisi = $${params.length}`;
    } else if (currentUser.peran === 'super_admin') {
      // Super Admin dapat memfilter per divisi jika parameter dikirim
      if (filterDivisi && filterDivisi !== 'semua') {
        params.push(parseInt(filterDivisi, 10));
        sql += ` AND s.id_divisi = $${params.length}`;
      }
    } else {
      return NextResponse.json({ error: 'Akses ditolak.' }, { status: 403 });
    }

    sql += ` ORDER BY s.diperbarui_pada DESC, s.id DESC`;

    const res = await query(sql, params);
    return NextResponse.json({
      sop: res.rows,
      userRole: currentUser.peran,
      userDivisiId: currentUser.id_divisi,
      userDivisiName: currentUser.nama_divisi,
      retentionDays: RETENTION_DAYS,
    });
  } catch (error) {
    console.error('Error fetching SOPs:', error);
    return NextResponse.json(
      { error: 'Gagal memuat data SOP' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser || (currentUser.peran !== 'super_admin' && currentUser.peran !== 'admin_divisi')) {
      return NextResponse.json(
        { error: 'Akses ditolak. Hanya Super Admin dan Admin Divisi yang berwenang menambah SOP.' },
        { status: 403 }
      );
    }

    const formData = await request.formData();
    const kode_sop = (formData.get('kode_sop') as string)?.trim();
    const nama_sop = (formData.get('nama_sop') as string)?.trim();
    const raw_id_divisi = formData.get('id_divisi') as string;
    const deskripsi = (formData.get('deskripsi') as string)?.trim() || null;
    const tahun_terbit = parseInt(formData.get('tahun_terbit') as string, 10);
    const versi = (formData.get('versi') as string)?.trim() || '1.0';
    const tanggal_berlaku = (formData.get('tanggal_berlaku') as string)?.trim() || null;
    const penanggung_jawab = (formData.get('penanggung_jawab') as string)?.trim() || null;
    const status = (formData.get('status') as string)?.trim() || 'aktif';
    const file = formData.get('file') as File | null;

    // Validasi input wajib
    if (!kode_sop || !nama_sop || isNaN(tahun_terbit)) {
      return NextResponse.json(
        { error: 'Kode SOP, Nama SOP, dan Tahun Terbit wajib diisi.' },
        { status: 400 }
      );
    }

    // PEMBATASAN OTORISASI DIVISI:
    // Jika Admin Divisi, id_divisi WAJIB divisinya sendiri (US-09, FR-19).
    // Abaikan input divisi dari client jika admin divisi mencoba manipulasi form!
    let id_divisi: number;
    if (currentUser.peran === 'admin_divisi') {
      if (!currentUser.id_divisi) {
        return NextResponse.json(
          { error: 'Akun Admin Divisi Anda belum memiliki penetapan divisi.' },
          { status: 400 }
        );
      }
      id_divisi = currentUser.id_divisi;
    } else {
      // Super Admin wajib memilih divisi
      id_divisi = parseInt(raw_id_divisi, 10);
      if (isNaN(id_divisi)) {
        return NextResponse.json(
          { error: 'Divisi wajib dipilih untuk Super Admin.' },
          { status: 400 }
        );
      }
    }

    // Periksa keunikan kode_sop
    const existingCode = await query(
      `SELECT id FROM sop WHERE LOWER(kode_sop) = LOWER($1)`,
      [kode_sop]
    );
    if (existingCode.rows.length > 0) {
      return NextResponse.json(
        { error: `Kode SOP "${kode_sop}" sudah digunakan. Gunakan kode unik lain.` },
        { status: 409 }
      );
    }

    // Pengolahan File PDF (FR-16)
    let path_file = `/uploads/sop/${kode_sop.toLowerCase().replace(/[^a-z0-9_-]/g, '_')}.pdf`;
    let ukuran_file: number | null = null;
    let checksum_sha256: string | null = null;

    if (file && file.size > 0) {
      // Validasi PDF
      if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') {
        return NextResponse.json(
          { error: 'File SOP wajib berformat PDF.' },
          { status: 400 }
        );
      }

      // Validasi ukuran file (maks 20MB per PRD Bagian 6)
      if (file.size > 20 * 1024 * 1024) {
        return NextResponse.json(
          { error: 'Ukuran file PDF melebihi batas maksimal 20 MB.' },
          { status: 400 }
        );
      }

      const bytes = await file.arrayBuffer();
      const buffer = Buffer.from(bytes);

      ukuran_file = buffer.length;
      checksum_sha256 = crypto.createHash('sha256').update(buffer).digest('hex');

      // Simpan file ke direktori public/uploads/sop
      const sanitizedFileName = `${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
      const uploadDir = path.join(process.cwd(), 'public', 'uploads', 'sop');
      await fs.mkdir(uploadDir, { recursive: true });
      await fs.writeFile(path.join(uploadDir, sanitizedFileName), buffer);

      path_file = `/uploads/sop/${sanitizedFileName}`;
    }

    // Insert ke tabel sop
    const insertRes = await query(
      `INSERT INTO sop (
        id_divisi, kode_sop, nama_sop, deskripsi, tahun_terbit, versi,
        tanggal_berlaku, penanggung_jawab, status, path_file, ukuran_file, checksum_sha256
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
      RETURNING *`,
      [
        id_divisi,
        kode_sop,
        nama_sop,
        deskripsi,
        tahun_terbit,
        versi,
        tanggal_berlaku,
        penanggung_jawab,
        status,
        path_file,
        ukuran_file,
        checksum_sha256,
      ]
    );

    const newSop = insertRes.rows[0];

    // Catat log aktivitas
    await query(
      `INSERT INTO log_aktivitas (id_pengguna, id_sop, aksi, keterangan)
       VALUES ($1, $2, 'tambah', $3)`,
      [
        currentUser.id,
        newSop.id,
        `${currentUser.peran === 'super_admin' ? 'Super Admin' : 'Admin Divisi'} menambahkan dokumen SOP: ${kode_sop} - ${nama_sop} (versi ${versi})`,
      ]
    );

    return NextResponse.json(
      { success: true, sop: newSop },
      { status: 201 }
    );
  } catch (error) {
    console.error('Error creating SOP:', error);
    return NextResponse.json(
      { error: 'Gagal menambahkan dokumen SOP' },
      { status: 500 }
    );
  }
}