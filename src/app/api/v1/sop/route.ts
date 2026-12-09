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

export function OPTIONS(request: NextRequest) {
  return apiOptions(request);
}

export async function GET(request: NextRequest) {
  return withApiAuth(request, { permission: 'sop:baca' }, async (client) => {
    const { searchParams } = request.nextUrl;

    const page = parsePositiveInt(searchParams.get('page'), 1);
    const limit = parsePositiveInt(searchParams.get('limit'), 20, 100);
    const q = (searchParams.get('q') ?? '').trim();
    const divisionRaw = searchParams.get('id_divisi');
    const yearRaw = searchParams.get('tahun_terbit');
    const sinceRaw = searchParams.get('diperbarui_sejak');

    let divisionFilter: number | null = null;
    if (divisionRaw && divisionRaw !== 'semua') {
      const parsed = Number.parseInt(divisionRaw, 10);
      if (!Number.isFinite(parsed) || parsed < 1) {
        return apiError(
          request,
          400,
          'invalid_id_divisi',
          'Parameter id_divisi harus berupa angka positif.'
        );
      }
      divisionFilter = parsed;
    }

    let yearFilter: number | null = null;
    if (yearRaw) {
      const parsed = Number.parseInt(yearRaw, 10);
      if (!Number.isFinite(parsed) || parsed < 1900 || parsed > 2200) {
        return apiError(
          request,
          400,
          'invalid_tahun_terbit',
          'Parameter tahun_terbit tidak valid.'
        );
      }
      yearFilter = parsed;
    }

    let since: Date | null = null;
    if (sinceRaw) {
      const parsed = new Date(sinceRaw);
      if (Number.isNaN(parsed.getTime())) {
        return apiError(
          request,
          400,
          'invalid_diperbarui_sejak',
          'Parameter diperbarui_sejak harus berupa tanggal ISO 8601.'
        );
      }
      since = parsed;
    }

    if (
      !client.allDivisions &&
      divisionFilter !== null &&
      !client.divisionIds.includes(divisionFilter)
    ) {
      return apiError(
        request,
        403,
        'division_forbidden',
        'Aplikasi tidak memiliki akses ke divisi tersebut.'
      );
    }

    const where: string[] = [
      `s.status = 'aktif'`,
      `s.dihapus_pada IS NULL`,
    ];
    const params: unknown[] = [];
    const addParam = (value: unknown) => {
      params.push(value);
      return `$${params.length}`;
    };

    if (!client.allDivisions) {
      if (divisionFilter !== null) {
        where.push(`s.id_divisi = ${addParam(divisionFilter)}`);
      } else {
        where.push(`s.id_divisi = ANY(${addParam(client.divisionIds)}::int[])`);
      }
    } else if (divisionFilter !== null) {
      where.push(`s.id_divisi = ${addParam(divisionFilter)}`);
    }

    if (yearFilter !== null) {
      where.push(`s.tahun_terbit = ${addParam(yearFilter)}`);
    }

    if (q) {
      const pattern = `%${escapeLike(q)}%`;
      const placeholder = addParam(pattern);
      where.push(
        `(s.kode_sop ILIKE ${placeholder} ESCAPE '\\' OR ` +
          `s.nama_sop ILIKE ${placeholder} ESCAPE '\\' OR ` +
          `COALESCE(s.penanggung_jawab, '') ILIKE ${placeholder} ESCAPE '\\' OR ` +
          `COALESCE(s.deskripsi, '') ILIKE ${placeholder} ESCAPE '\\')`
      );
    }

    if (since) {
      where.push(`s.diperbarui_pada > ${addParam(since.toISOString())}`);
    }

    const fromSql = `
      FROM sop s
      LEFT JOIN divisi d ON s.id_divisi = d.id
      WHERE ${where.join(' AND ')}
    `;

    const countRes = await query<{ total: number }>(
      `SELECT COUNT(*)::int AS total ${fromSql}`,
      params
    );
    const total = countRes.rows[0]?.total ?? 0;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const currentPage = Math.min(page, totalPages);
    const offset = (currentPage - 1) * limit;

    const dataRes = await query<SopApiRow>(
      `SELECT ${SOP_API_SELECT}
       ${fromSql}
       ORDER BY s.diperbarui_pada DESC, s.id DESC
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, limit, offset]
    );

    const origin = getPublicOrigin(request);

    return apiJson(request, {
      success: true,
      data: dataRes.rows.map((row) => mapSopApiRow(row, origin)),
      meta: {
        page: currentPage,
        limit,
        total,
        totalPages,
      },
    });
  });
}
