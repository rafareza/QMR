import { NextRequest } from 'next/server';
import { query } from '@/lib/db';
import {
  apiError,
  apiJson,
  apiOptions,
  withApiAuth,
} from '@/lib/apiAuth';
import {
  SOP_API_SELECT,
  getPublicOrigin,
  mapSopApiRow,
  type SopApiRow,
} from '@/lib/sopApi';

export function OPTIONS(request: NextRequest) {
  return apiOptions(request);
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  return withApiAuth(request, { permission: 'sop:baca' }, async (client) => {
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

    const res = await query<SopApiRow>(
      `SELECT ${SOP_API_SELECT}
       FROM sop s
       LEFT JOIN divisi d ON s.id_divisi = d.id
       WHERE s.id = $1
         AND s.status = 'aktif'
         AND s.dihapus_pada IS NULL`,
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

    const row = res.rows[0];

    // Jangan bocorkan keberadaan SOP di divisi yang tidak diizinkan.
    if (!client.allDivisions && !client.divisionIds.includes(row.id_divisi)) {
      return apiError(
        request,
        404,
        'sop_not_found',
        'SOP tidak ditemukan.'
      );
    }

    return apiJson(request, {
      success: true,
      data: mapSopApiRow(row, getPublicOrigin(request)),
    });
  });
}
