import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';
import { readSopFile } from '@/lib/sopStorage';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    // WAJIB login: file SOP tidak boleh dapat diunduh tanpa sesi yang valid.
    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const sopId = parseInt(id, 10);
    const inline = request.nextUrl.searchParams.get('inline') === 'true';

    if (isNaN(sopId)) {
      return NextResponse.json({ error: 'ID SOP tidak valid.' }, { status: 400 });
    }

    // Ambil path file dan nama asli dari database
    const res = await query<{ path_file: string; nama_sop: string; kode_sop: string }>(
      'SELECT path_file, nama_sop, kode_sop FROM sop WHERE id = $1 AND dihapus_pada IS NULL',
      [sopId]
    );

    if (res.rows.length === 0) {
      return NextResponse.json({ error: 'SOP tidak ditemukan atau sudah dihapus.' }, { status: 404 });
    }

    const sop = res.rows[0];
    const fileBuffer = await readSopFile(sop.path_file);

    if (!fileBuffer) {
      console.error('File SOP tidak ditemukan di direktori privat:', sop.path_file);
      return NextResponse.json({ error: 'File fisik dokumen tidak ditemukan di server.' }, { status: 404 });
    }

    const fileName = `${sop.kode_sop}_${sop.nama_sop.replace(/[^a-zA-Z0-9]/g, '_')}.pdf`;

    return new Response(new Uint8Array(fileBuffer), {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Length': String(fileBuffer.length),
        'Content-Disposition': `${inline ? 'inline' : 'attachment'}; filename="${fileName}"`,
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (error) {
    console.error('Error downloading SOP:', error);
    return NextResponse.json({ error: 'Gagal mengunduh dokumen.' }, { status: 500 });
  }
}
