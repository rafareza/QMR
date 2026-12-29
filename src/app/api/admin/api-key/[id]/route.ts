import { NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user || user.peran !== 'super_admin') {
    return NextResponse.json(
      { success: false, error: { code: 'forbidden', message: 'Akses ditolak.' } },
      { status: 403 }
    );
  }

  const { id } = await params;
  const keyId = parseInt(id, 10);
  if (!keyId || isNaN(keyId)) {
    return NextResponse.json(
      { success: false, error: { code: 'bad_request', message: 'ID key tidak valid.' } },
      { status: 400 }
    );
  }

  const result = await query(
    `UPDATE api_key
     SET dicabut_pada = COALESCE(dicabut_pada, CURRENT_TIMESTAMP)
     WHERE id = $1
     RETURNING id, prefix, dicabut_pada`,
    [keyId]
  );

  if (result.rowCount === 0) {
    return NextResponse.json(
      { success: false, error: { code: 'not_found', message: 'API key tidak ditemukan.' } },
      { status: 404 }
    );
  }

  return NextResponse.json({
    success: true,
    message: 'API key berhasil dicabut.',
    data: result.rows[0],
  });
}
