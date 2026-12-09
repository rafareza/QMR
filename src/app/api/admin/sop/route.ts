import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';
import { deleteSopFile, saveSopFile } from '@/lib/sopStorage';
import { validateSopPdf } from '@/lib/sopUpload';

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
      await deleteSopFile(sop.path_file);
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

function parsePositiveInt(
  raw: string | null,
  fallback: number,
  max = Number.MAX_SAFE_INTEGER
): number {
  const parsed = Number.parseInt(raw ?? '', 10);
  if (!Number.isFinite(parsed) || parsed < 1) return fallback;
  return Math.min(parsed, max);
}

/** Escape karakter khusus LIKE agar input pengguna tidak jadi wildcard. */
function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, '\\$&');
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
    const status = searchParams.get('status') || 'semua';
    const search = (searchParams.get('q') || '').trim();
    const limit = parsePositiveInt(searchParams.get('limit'), 10, 100);
    const requestedPage = parsePositiveInt(searchParams.get('page'), 1);

    if (currentUser.peran !== 'super_admin' && currentUser.peran !== 'admin_divisi') {
      return NextResponse.json({ error: 'Akses ditolak.' }, { status: 403 });
    }
    if (status === 'terhapus' && currentUser.peran !== 'super_admin') {
      return NextResponse.json(
        { error: 'Akses ditolak. Hanya Super Admin yang dapat melihat SOP terhapus.' },
        { status: 403 }
      );
    }

    // Terapkan masa retensi 30 hari: SOP yang sudah lewat batas dihapus permanen.
    if (currentUser.peran === 'super_admin') {
      await purgeExpiredSops(currentUser.id);
    }

    const where: string[] = [];
    const params: unknown[] = [];
    const addParam = (value: unknown) => {
      params.push(value);
      return `$${params.length}`;
    };

    // Filter soft delete: jika bukan super admin atau tidak diminta, jangan tampilkan yang terhapus
    if (!includeDeleted) {
      where.push('s.dihapus_pada IS NULL');
    }

    if (status === 'aktif') {
      where.push(`s.status = 'aktif' AND s.dihapus_pada IS NULL`);
    } else if (status === 'nonaktif') {
      where.push(`s.status = 'nonaktif' AND s.dihapus_pada IS NULL`);
    } else if (status === 'terhapus') {
      where.push('s.dihapus_pada IS NOT NULL');
    }

    // PEMBATASAN OTORISASI:
    // Admin Divisi HANYA boleh melihat SOP divisinya sendiri (PRD US-13 & FR-19)
    if (currentUser.peran === 'admin_divisi') {
      where.push(`s.id_divisi = ${addParam(currentUser.id_divisi)}`);
    } else if (filterDivisi && filterDivisi !== 'semua') {
      const divisiId = Number.parseInt(filterDivisi, 10);
      if (Number.isFinite(divisiId)) {
        where.push(`s.id_divisi = ${addParam(divisiId)}`);
      }
    }

    if (search) {
      const pattern = `%${escapeLike(search)}%`;
      const p = addParam(pattern);
      where.push(
        `(s.kode_sop ILIKE ${p} ESCAPE '\\' OR s.nama_sop ILIKE ${p} ESCAPE '\\' OR ` +
          `COALESCE(s.penanggung_jawab, '') ILIKE ${p} ESCAPE '\\' OR ` +
          `COALESCE(s.deskripsi, '') ILIKE ${p} ESCAPE '\\')`
      );
    }

    const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
    const fromSql =
      `FROM sop s JOIN divisi d ON s.id_divisi = d.id ${whereSql}`;

    const countRes = await query<{ total: number }>(
      `SELECT COUNT(*)::int AS total ${fromSql}`,
      params
    );
    const total = countRes.rows[0]?.total ?? 0;
    const totalPages = Math.max(1, Math.ceil(total / limit));

    // Jika halaman terakhir menyusut setelah penghapusan, kembalikan ke halaman terakhir.
    const page = Math.min(requestedPage, totalPages);
    const offset = (page - 1) * limit;

    const dataParams = [...params, limit, offset];
    const res = await query(
      `SELECT 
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
       ${fromSql}
       ORDER BY s.diperbarui_pada DESC, s.id DESC
       LIMIT $${dataParams.length - 1} OFFSET $${dataParams.length}`,
      dataParams
    );

    return NextResponse.json({
      sop: res.rows,
      total,
      page,
      limit,
      totalPages,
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
    const rawFile = formData.get('file');
    const file = rawFile && typeof rawFile !== 'string' ? rawFile : null;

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
    let path_file = `uploads/sop/${kode_sop.toLowerCase().replace(/[^a-z0-9_-]/g, '_')}.pdf`;
    let ukuran_file: number | null = null;
    let checksum_sha256: string | null = null;

    if (file) {
      // Validasi server-side: ekstensi, MIME type, isi PDF, dan ukuran (FR-16).
      const validation = await validateSopPdf(file);
      if (!validation.ok) {
        return NextResponse.json(
          { error: validation.error },
          { status: 400 }
        );
      }

      // Simpan file ke direktori privat (di luar public/) agar tidak bisa
      // diakses langsung lewat URL. Semua akses wajib melewati API ber-auth.
      const savedFile = await saveSopFile(
        validation.value.safeFileName,
        validation.value.buffer
      );
      path_file = savedFile.pathFile;
      ukuran_file = savedFile.size;
      checksum_sha256 = savedFile.checksum;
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