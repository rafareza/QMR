import { NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';

type LogRow = {
  id: string;
  id_aplikasi: number | null;
  metode: string;
  endpoint: string;
  kode_status: number;
  ip: string;
  waktu: string;
  nama_aplikasi: string | null;
};

export async function GET() {
  const user = await getCurrentUser();
  if (!user || user.peran !== 'super_admin') {
    return NextResponse.json(
      { success: false, error: { code: 'forbidden', message: 'Akses ditolak.' } },
      { status: 403 }
    );
  }

  const { rows } = await query<LogRow>(
    `SELECT
       la.id,
       la.id_aplikasi,
       la.metode,
       la.endpoint,
       la.kode_status,
       la.ip,
       la.waktu,
       ak.nama_aplikasi
     FROM log_akses_api la
     LEFT JOIN aplikasi_klien ak ON ak.id = la.id_aplikasi
     ORDER BY la.waktu DESC
     LIMIT 100`
  );

  return NextResponse.json({ success: true, data: rows });
}
