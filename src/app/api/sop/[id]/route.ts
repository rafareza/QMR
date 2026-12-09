import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    // Detail SOP juga wajib melewati pemeriksaan sesi (FR-01).
    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const sopId = parseInt(id, 10);

    if (isNaN(sopId)) {
      return NextResponse.json({ error: 'ID SOP tidak valid.' }, { status: 400 });
    }

    const res = await query<{
      id: number;
      kode_sop: string;
      nama_sop: string;
      deskripsi: string | null;
      tahun_terbit: number;
      versi: string;
      tanggal_berlaku: string | null;
      penanggung_jawab: string | null;
      status: string;
      path_file: string;
      ukuran_file: number | null;
      diperbarui_pada: string;
      nama_divisi: string;
    }>(
      `SELECT 
        s.id,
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
        s.diperbarui_pada,
        COALESCE(d.nama_divisi, 'Umum') AS nama_divisi
      FROM sop s
      LEFT JOIN divisi d ON s.id_divisi = d.id
      WHERE s.id = $1 AND s.dihapus_pada IS NULL`,
      [sopId]
    );

    if (res.rows.length === 0) {
      return NextResponse.json({ error: 'SOP tidak ditemukan.' }, { status: 404 });
    }

    return NextResponse.json(
      { success: true, sop: res.rows[0] },
      {
        status: 200,
        headers: {
          'Cache-Control': 'private, no-store',
          'X-Content-Type-Options': 'nosniff',
        },
      }
    );
  } catch (error) {
    console.error('Error fetching SOP detail:', error);
    return NextResponse.json({ error: 'Gagal memuat detail SOP.' }, { status: 500 });
  }
}