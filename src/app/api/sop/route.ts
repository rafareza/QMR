import { NextResponse } from "next/server";
import { query } from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';

export async function GET() {
  try {
    // Daftar SOP hanya boleh dibaca oleh pengguna yang sudah login (FR-01).
    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const result = await query<{
      id: number;
      kode: string;
      judul: string;
      divisi: string | null;
      deskripsi: string | null;
      tahun_terbit: number;
      versi: string;
      status: string;
      ukuran_file: number | null;
      path_file: string;
    }>(
      `SELECT 
        s.id,
        s.kode_sop AS kode,
        s.nama_sop AS judul,
        COALESCE(d.nama_divisi, 'Umum') AS divisi,
        s.deskripsi,
        s.tahun_terbit,
        s.versi,
        s.status,
        s.ukuran_file,
        s.path_file
      FROM sop s
      LEFT JOIN divisi d ON s.id_divisi = d.id
      WHERE s.status = 'aktif' AND s.dihapus_pada IS NULL
      ORDER BY s.id DESC`
    );

    const sopList = result.rows.map(row => ({
      id: row.id,
      kode: row.kode || '',
      judul: row.judul || '',
      divisi: row.divisi || 'Umum',
      deskripsi: row.deskripsi || '',
      tahun_terbit: row.tahun_terbit || 2026,
      versi: row.versi || '1.0',
      status: row.status || 'aktif',
      ukuran_file: row.ukuran_file || 0,
      path_file: row.path_file || '',
    }));

    return NextResponse.json(
      {
        success: true,
        sop: sopList,
      },
      {
        status: 200,
        headers: {
          'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
          'Pragma': 'no-cache',
          'Expires': '0',
        },
      }
    );
  } catch (error) {
    console.error("Error fetching SOP:", error);
    return NextResponse.json(
      {
        success: false,
        error: "Gagal memuat data SOP",
        details: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    );
  }
}