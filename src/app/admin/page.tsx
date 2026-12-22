import Link from 'next/link';
import { query } from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';

export const instant = false;

export default async function AdminDashboardPage() {
  const user = await getCurrentUser();

  const [sopCountRes, divisiCountRes, userCountRes, appCountRes, logsRes] =
    await Promise.all([
      query<{ count: string }>(
        `SELECT COUNT(*) FROM sop WHERE status = 'aktif' AND dihapus_pada IS NULL`
      ),
      query<{ count: string }>(`SELECT COUNT(*) FROM divisi`),
      query<{ count: string }>(
        `SELECT COUNT(*) FROM pengguna WHERE status = 'aktif'`
      ),
      query<{ total_aplikasi: string; total_aplikasi_aktif_key: string }>(
        `SELECT
           COUNT(*) FILTER (
             WHERE EXISTS (
               SELECT 1 FROM api_key k WHERE k.id_aplikasi = a.id
             )
           ) AS total_aplikasi,
           COUNT(*) FILTER (
             WHERE EXISTS (
               SELECT 1
               FROM api_key k
               WHERE k.id_aplikasi = a.id
                 AND k.dicabut_pada IS NULL
                 AND (k.kedaluwarsa_pada IS NULL OR k.kedaluwarsa_pada >= CURRENT_DATE)
             )
           ) AS total_aplikasi_aktif_key
         FROM aplikasi_klien a
         WHERE a.status = 'aktif'`
      ),
      query<{
        id: number;
        waktu: Date;
        aksi: string;
        keterangan: string;
        pelaku_nama: string | null;
      }>(
        `SELECT 
           la.id, 
           la.waktu, 
           la.aksi, 
           la.keterangan, 
           p.nama AS pelaku_nama
         FROM log_aktivitas la
         LEFT JOIN pengguna p ON la.id_pengguna = p.id
         ORDER BY la.waktu DESC
         LIMIT 6`
      ),
    ]);

  const totalSop = parseInt(sopCountRes.rows[0]?.count || '0', 10);
  const totalDivisi = parseInt(divisiCountRes.rows[0]?.count || '0', 10);
  const totalPengguna = parseInt(userCountRes.rows[0]?.count || '0', 10);
  const totalAplikasi = parseInt(appCountRes.rows[0]?.total_aplikasi || '0', 10);
  const totalAplikasiAktifKey = parseInt(
    appCountRes.rows[0]?.total_aplikasi_aktif_key || '0',
    10
  );

  return (
    <div className="space-y-8">
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center space-x-2 text-xs font-semibold uppercase tracking-wider text-blue-600 bg-blue-50 px-2.5 py-1 rounded-full mb-2">
              <span>● Sistem Aktif</span>
              <span>•</span>
              <span>PostgreSQL (qmr_db)</span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Selamat Datang, {user?.nama}
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Portal kendali dokumen SOP, otorisasi pengguna divisi, dan integrasi API QMR.
            </p>
          </div>

          <div className="flex items-center space-x-3">
            <Link
              href="/admin/sop"
              className="inline-flex items-center justify-center rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-slate-800 transition-colors"
            >
              + Kelola Dokumen SOP
            </Link>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">
              Dokumen SOP Aktif
            </span>
            <span className="rounded-md bg-blue-50 p-2 text-blue-600 font-bold text-xs">
              SOP
            </span>
          </div>
          <div className="mt-3 flex items-baseline justify-between">
            <div className="text-3xl font-extrabold text-slate-900">{totalSop}</div>
            <Link
              href="/admin/sop"
              className="text-xs font-medium text-blue-600 hover:underline"
            >
              Kelola SOP →
            </Link>
          </div>
          <p className="mt-2 text-xs text-slate-500">
            {user?.peran === 'admin_divisi'
              ? `Divisi ${user.nama_divisi || 'Anda'}`
              : `Tergolong dalam ${totalDivisi} divisi kerja`}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">
              Divisi Terdaftar
            </span>
            <span className="rounded-md bg-emerald-50 p-2 text-emerald-600 font-bold text-xs">
              DIV
            </span>
          </div>
          <div className="mt-3 flex items-baseline justify-between">
            <div className="text-3xl font-extrabold text-slate-900">{totalDivisi}</div>
            <Link
              href="/admin/divisi"
              className="text-xs font-medium text-emerald-600 hover:underline"
            >
              Kelola Divisi →
            </Link>
          </div>
          <p className="mt-2 text-xs text-slate-500">Termasuk BU, Keuangan, SDM, dll.</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">
              Pengguna Aktif
            </span>
            <span className="rounded-md bg-purple-50 p-2 text-purple-600 font-bold text-xs">
              USR
            </span>
          </div>
          <div className="mt-3 flex items-baseline justify-between">
            <div className="text-3xl font-extrabold text-slate-900">
              {totalPengguna}
            </div>
          </div>
          <p className="mt-2 text-xs text-slate-500">Super Admin, Admin Divisi, & User</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">
              Aplikasi Klien API
            </span>
            <span className="rounded-md bg-amber-50 p-2 text-amber-600 font-bold text-xs">
              API
            </span>
          </div>
          <div className="mt-3 flex items-baseline justify-between">
            <div className="text-3xl font-extrabold text-slate-900">
              {totalAplikasi}
            </div>
            <span className="text-xs text-amber-600 font-medium">Terkontrol Key</span>
          </div>
          <p className="mt-2 text-xs text-slate-500">
            {totalAplikasi > 0
              ? `${totalAplikasiAktifKey} aplikasi dengan key aktif`
              : 'Belum ada aplikasi klien terdaftar'}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-1 space-y-4">
          <h2 className="text-lg font-bold text-slate-900">Aksi Cepat</h2>

          <Link
            href="/admin/sop"
            className="block rounded-xl border border-blue-200 bg-blue-50/40 p-4 shadow-xs hover:border-blue-400 hover:shadow-md transition-all group"
          >
            <div className="flex items-start justify-between">
              <div>
                <h3 className="font-semibold text-slate-900 group-hover:text-blue-700 transition-colors">
                  Kelola Dokumen SOP
                </h3>
                <p className="text-xs text-slate-600 mt-1">
                  {user?.peran === 'admin_divisi'
                    ? `Tambah, perbarui, dan kelola SOP pada Divisi ${user.nama_divisi || 'Anda'}.`
                    : 'Tambah, perbarui versi, unggah PDF, dan hapus dokumen SOP seluruh divisi.'}
                </p>
              </div>
              <span className="text-blue-500 group-hover:text-blue-700 transition-colors">
                →
              </span>
            </div>
          </Link>

          {user?.peran === 'super_admin' && (
            <Link
              href="/admin/divisi"
              className="block rounded-xl border border-slate-200 bg-white p-4 shadow-xs hover:border-slate-400 hover:shadow-md transition-all group"
            >
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="font-semibold text-slate-900 group-hover:text-emerald-600 transition-colors">
                    Kelola Divisi Organisasi
                  </h3>
                  <p className="text-xs text-slate-500 mt-1">
                    Tambah unit divisi baru atau hapus divisi yang sudah tidak menampung dokumen SOP.
                  </p>
                </div>
                <span className="text-slate-400 group-hover:text-emerald-600 transition-colors">
                  →
                </span>
              </div>
            </Link>
          )}

          {user?.peran === 'super_admin' && (
            <Link
              href="/admin/pengguna"
              className="block rounded-xl border border-slate-200 bg-white p-4 shadow-xs hover:border-slate-400 hover:shadow-md transition-all group"
            >
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="font-semibold text-slate-900 group-hover:text-blue-600 transition-colors">
                    Kelola Pengguna
                  </h3>
                  <p className="text-xs text-slate-500 mt-1">
                    Tambah akun User, Admin Divisi, reset kata sandi, dan atur status akun.
                  </p>
                </div>
                <span className="text-slate-400 group-hover:text-blue-600 transition-colors">
                  →
                </span>
              </div>
            </Link>
          )}

          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
            <h3 className="font-semibold text-slate-900">Informasi Super Admin Aktif</h3>
            <div className="mt-3 space-y-2 text-xs text-slate-600">
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-500">Username:</span>
                <span className="font-mono font-bold text-slate-900">{user?.username}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-500">Peran:</span>
                <span className="font-semibold text-blue-700 capitalize">
                  {user?.peran}
                </span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-slate-500">Wewenang:</span>
                <span className="text-emerald-700 font-medium">Akses Penuh Seluruh Sistem</span>
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-slate-900">Log Aktivitas Terbaru</h2>
            <span className="text-xs text-slate-500">Audit Trail qmr_db</span>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase tracking-wider font-semibold">
                  <tr>
                    <th className="px-4 py-3">Waktu</th>
                    <th className="px-4 py-3">Pelaku</th>
                    <th className="px-4 py-3">Aksi</th>
                    <th className="px-4 py-3">Keterangan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {logsRes.rows.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50/60 transition-colors">
                      <td className="px-4 py-3 text-slate-500 font-mono whitespace-nowrap">
                        {new Date(log.waktu).toLocaleString('id-ID', {
                          dateStyle: 'short',
                          timeStyle: 'short',
                        })}
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-900 whitespace-nowrap">
                        {log.pelaku_nama || 'Sistem'}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-800 capitalize">
                          {log.aksi.replace('_', ' ')}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-600 line-clamp-1">
                        {log.keterangan}
                      </td>
                    </tr>
                  ))}
                  {logsRes.rows.length === 0 && (
                    <tr>
                      <td colSpan={4} className="px-4 py-6 text-center text-slate-400">
                        Belum ada catatan aktivitas.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}