import { NextRequest } from 'next/server';
import { query } from '@/lib/db';
import {
  apiError,
  apiJson,
  apiOptions,
  withApiAuth,
} from '@/lib/apiAuth';

interface DivisionRow {
  id: number;
  nama_divisi: string;
  jumlah_sop: number;
}

export function OPTIONS(request: NextRequest) {
  return apiOptions(request);
}

export async function GET(request: NextRequest) {
  return withApiAuth(request, { permission: 'sop:baca' }, async (client) => {
    if (!client.allDivisions && client.divisionIds.length === 0) {
      return apiError(
        request,
        403,
        'division_not_assigned',
        'Aplikasi belum diberi akses ke divisi mana pun.'
      );
    }

    const params: unknown[] = [];
    let divisionFilter = '';

    if (!client.allDivisions) {
      params.push(client.divisionIds);
      divisionFilter = `WHERE d.id = ANY($1::int[])`;
    }

    const res = await query<DivisionRow>(
      `SELECT
         d.id,
         d.nama_divisi,
         COUNT(s.id)::int AS jumlah_sop
       FROM divisi d
       LEFT JOIN sop s
         ON s.id_divisi = d.id
        AND s.status = 'aktif'
        AND s.dihapus_pada IS NULL
       ${divisionFilter}
       GROUP BY d.id, d.nama_divisi
       ORDER BY d.nama_divisi ASC`,
      params
    );

    return apiJson(request, {
      success: true,
      data: res.rows,
    });
  });
}
