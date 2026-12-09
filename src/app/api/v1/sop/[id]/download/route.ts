import { NextRequest } from 'next/server';
import { query } from '@/lib/db';
import {
  apiError,
  apiOptions,
  withApiAuth,
} from '@/lib/apiAuth';
import { readSopFile, sanitizeSopFileName } from '@/lib/sopStorage';

interface DownloadRow {
  id_divisi: number;
  path_file: string;
  kode_sop: string;
  nama_sop: string;
  checksum_sha256: string | null;
}

export function OPTIONS(request: NextRequest) {
  return apiOptions(request);
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  return withApiAuth(request, { permission: 'sop:unduh' }, async (client) => {
    const { id } = await params;
    const sopId = Number.parseInt(id, 10);

    if (!Number.isFinite(sopId) || sopId < 1) {
      return apiError(
        request,
        400,
        'invalid_id',
        'ID SOP harus berupa angka positif.'
      );
    }

    const res = await query<DownloadRow>(
      `SELECT id_divisi, path_file, kode_sop, nama_sop, checksum_sha256
       FROM sop
       WHERE id = $1
         AND status = 'aktif'
         AND dihapus_pada IS NULL`,
      [sopId]
    );

    if (res.rows.length === 0) {
      return apiError(
        request,
        404,
        'sop_not_found',
        'SOP tidak ditemukan.'
      );
    }

    const sop = res.rows[0];

    if (!client.allDivisions && !client.divisionIds.includes(sop.id_divisi)) {
      return apiError(
        request,
        404,
        'sop_not_found',
        'SOP tidak ditemukan.'
      );
    }

    const fileBuffer = await readSopFile(sop.path_file);

    if (!fileBuffer) {
      console.error(
        'File SOP tidak ditemukan di direktori privat:',
        sop.path_file
      );
      return apiError(
        request,
        404,
        'file_not_found',
        'File fisik dokumen tidak ditemukan di server.'
      );
    }

    const inline =
      request.nextUrl.searchParams.get('inline') === 'true';
    const fileName = sanitizeSopFileName(
      `${sop.kode_sop}_${sop.nama_sop}`
    );

    const headers = new Headers({
      'Content-Type': 'application/pdf',
      'Content-Length': String(fileBuffer.length),
      'Content-Disposition': `${inline ? 'inline' : 'attachment'}; filename="${fileName}"`,
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    });

    if (sop.checksum_sha256) {
      headers.set('X-Checksum-SHA256', sop.checksum_sha256);
      headers.set('ETag', `"${sop.checksum_sha256}"`);
    }

    return new Response(new Uint8Array(fileBuffer), {
      status: 200,
      headers,
    });
  });
}
