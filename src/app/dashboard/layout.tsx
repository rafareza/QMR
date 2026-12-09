import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';

/**
 * Guard untuk seluruh halaman di bawah /dashboard.
 *
 * Pemeriksaan sesi dilakukan di dalam <Suspense> agar halaman tetap bisa
 * menghasilkan static shell. Tanpa boundary ini, pembacaan sesi (cookies +
 * database) memblokir prerender dan memicu error "Blocking Route" pada
 * Cache Components.
 */
export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={<DashboardAuthFallback />}>
      <AuthenticatedDashboard>{children}</AuthenticatedDashboard>
    </Suspense>
  );
}

async function AuthenticatedDashboard({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();

  if (!user) {
    redirect('/login');
  }

  return <>{children}</>;
}

function DashboardAuthFallback() {
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <div className="h-16 border-b border-slate-200 bg-white" />
      <main className="flex flex-1 flex-col items-center justify-center gap-3 text-slate-500">
        <span className="inline-block h-7 w-7 animate-spin rounded-full border-2 border-slate-300 border-t-slate-900" />
        <p className="text-sm font-medium">Memeriksa sesi login...</p>
      </main>
    </div>
  );
}
