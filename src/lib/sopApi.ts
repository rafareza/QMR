import type { NextRequest } from 'next/server';

export interface SopApiRow {
  id: number;
  id_divisi: number;
  nama_divisi: string | null;
  kode_sop: string;
  nama_sop: string;
  deskripsi: string | null;
  tahun_terbit: number;
  versi: string;
  tanggal_berlaku: string | null;
  penanggung_jawab: string | null;
  status: string;
  ukuran_file: number | null;
  checksum_sha256: string | null;
  versi_data: number;
  diperbarui_pada: string | Date;
}

/** Kolom SELECT yang sama untuk daftar dan detail API publik. */
export const SOP_API_SELECT = `
  s.id,
  s.id_divisi,
  COALESCE(d.nama_divisi, 'Umum') AS nama_divisi,
  s.kode_sop,
  s.nama_sop,
  s.deskripsi,
  s.tahun_terbit,
  s.versi,
  s.tanggal_berlaku,
  s.penanggung_jawab,
  s.status,
  s.ukuran_file,
  s.checksum_sha256,
  s.versi_data,
  s.diperbarui_pada
`;

/** Origin publik, termasuk saat aplikasi berada di belakang reverse proxy. */
export function getPublicOrigin(request: NextRequest): string {
  const forwardedHost = request.headers.get('x-forwarded-host');
  const forwardedProto = request.headers.get('x-forwarded-proto');

  if (forwardedHost) {
    const host = forwardedHost.split(',')[0]?.trim();
    const proto = forwardedProto?.split(',')[0]?.trim() || 'https';
    if (host) return `${proto}://${host}`;
  }

  return request.nextUrl.origin;
}

export function mapSopApiRow(row: SopApiRow, origin: string) {
  return {
    id: row.id,
    kode: row.kode_sop,
    judul: row.nama_sop,
    divisi: {
      id: row.id_divisi,
      nama: row.nama_divisi ?? 'Umum',
    },
    deskripsi: row.deskripsi ?? '',
    tahun_terbit: row.tahun_terbit,
    versi: row.versi,
    tanggal_berlaku: row.tanggal_berlaku,
    penanggung_jawab: row.penanggung_jawab,
    status: row.status,
    ukuran_file: row.ukuran_file ?? 0,
    checksum_sha256: row.checksum_sha256,
    versi_data: row.versi_data,
    diperbarui_pada: row.diperbarui_pada,
    download_url: `${origin}/api/v1/sop/${row.id}/download`,
  };
}
