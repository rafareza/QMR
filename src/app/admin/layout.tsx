import { redirect } from 'next/navigation';
import Link from 'next/link';
import { getCurrentUser } from '@/lib/auth';
import { Bp3ipLogo } from '@/components/Bp3ipLogo';
import { LogoutButton } from '@/components/LogoutButton';

export const instant = false;

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();

  if (!user) {
    redirect('/login');
  }

  // Hanya Super Admin & Admin Divisi yang dapat mengakses portal admin
  if (user.peran !== 'super_admin' && user.peran !== 'admin_divisi') {
    redirect('/dashboard');
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-40 w-full border-b border-slate-200 bg-white shadow-xs">
        <div className="flex h-16 items-center justify-between px-6 max-w-7xl mx-auto w-full">
          <div className="flex items-center space-x-6">
            <Link href="/admin" className="flex items-center space-x-2.5">
              <Bp3ipLogo size={44} />
              <span className="font-semibold text-slate-700 text-sm hidden sm:inline">
                Portal Administrasi
              </span>
            </Link>

            <nav className="hidden md:flex items-center space-x-1 text-sm font-medium">
              <Link
                href="/dashboard"
                className="px-3 py-2 rounded-md text-slate-700 hover:text-slate-900 hover:bg-slate-100 transition-colors"
              >
                Beranda
              </Link>
              <Link
                href="/admin"
                className="px-3 py-2 rounded-md text-slate-700 hover:text-slate-900 hover:bg-slate-100 transition-colors"
              >
                Dashboard
              </Link>
              <Link
                href="/admin/sop"
                className="px-3 py-2 rounded-md text-slate-700 hover:text-slate-900 hover:bg-slate-100 transition-colors"
              >
                Kelola SOP
              </Link>
              {user.peran === 'super_admin' && (
                <>
                  <Link
                    href="/admin/divisi"
                    className="px-3 py-2 rounded-md text-slate-700 hover:text-slate-900 hover:bg-slate-100 transition-colors"
                  >
                    Kelola Divisi
                  </Link>
                  <Link
                    href="/admin/pengguna"
                    className="px-3 py-2 rounded-md text-slate-700 hover:text-slate-900 hover:bg-slate-100 transition-colors"
                  >
                    Kelola Pengguna
                  </Link>
                  <Link
                    href="/admin/api-key"
                    className="px-3 py-2 rounded-md text-slate-700 hover:text-slate-900 hover:bg-slate-100 transition-colors"
                  >
                    Manajemen API Key
                  </Link>
                  <Link
                    href="/admin/log-akses-api"
                    className="px-3 py-2 rounded-md text-slate-700 hover:text-slate-900 hover:bg-slate-100 transition-colors"
                  >
                    Log Akses API
                  </Link>
                </>
              )}
            </nav>
          </div>

          <div className="flex items-center space-x-4">
            <div className="text-right hidden sm:block">
              <div className="text-sm font-semibold text-slate-900">{user.nama}</div>
              <div className="text-xs text-slate-500 flex items-center justify-end space-x-1">
                <span className="inline-block w-2 h-2 rounded-full bg-emerald-500"></span>
                <span className="capitalize">
                  {user.peran === 'super_admin'
                    ? 'Super Admin'
                    : `Admin ${user.nama_divisi || 'Divisi'}`}
                </span>
              </div>
            </div>
          </div>

          <LogoutButton />
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl mx-auto w-full p-4 sm:p-6 lg:p-8">
        {children}
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white py-4 text-center text-xs text-slate-500">
        QMR System &copy; 2026. Standar Manajemen Mutu & Operasional.
      </footer>
    </div>
  );
}