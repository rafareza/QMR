import { NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';

type ApiKeyRow = {
  id: number;
  id_aplikasi: number;
  prefix: string;
  kedaluwarsa_pada: string | null;
  dicabut_pada: string | null;
  dibuat_pada: string;
  nama_aplikasi: string;
  status_aplikasi: string;
};

export async function GET() {
  const user = await getCurrentUser();
  if (!user || user.peran !== 'super_admin') {
    return NextResponse.json(
      { success: false, error: { code: 'forbidden', message: 'Akses ditolak.' } },
      { status: 403 }
    );
  }

  const { rows } = await query<ApiKeyRow>(
    `SELECT
       ak.id,
       ak.id_aplikasi,
       ak.prefix,
       ak.kedaluwarsa_pada,
       ak.dicabut_pada,
       ak.dibuat_pada,
       a.nama_aplikasi,
       a.status AS status_aplikasi
     FROM api_key ak
     JOIN aplikasi_klien a ON a.id = ak.id_aplikasi
     ORDER BY ak.dibuat_pada DESC`
  );

  return NextResponse.json({ success: true, data: rows });
}
