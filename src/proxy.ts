import { NextResponse, type NextRequest } from 'next/server';
import { SESSION_COOKIE_NAME, getIdleTimeoutSeconds } from '@/lib/sessionConfig';

/**
 * - Blokir akses langsung ke file SOP (`/uploads/sop/*`). File hanya boleh
 *   diakses melalui API yang memeriksa sesi.
 * - Tolak akses awal ke `/dashboard` dan seluruh sub-route-nya jika cookie
 *   sesi belum ada. Pemeriksaan sesi yang sebenarnya tetap dilakukan lagi di
 *   `src/app/dashboard/layout.tsx`, `getCurrentUser()`, dan Route Handler.
 * - Perpanjang cookie sesi selama masih ada aktivitas (idle timeout FR-03).
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname.startsWith('/uploads/sop/')) {
    return new NextResponse('Not Found', {
      status: 404,
      headers: {
        'Cache-Control': 'no-store',
        'Content-Type': 'text/plain; charset=utf-8',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  }

  if (pathname === '/dashboard' || pathname.startsWith('/dashboard/')) {
    const hasSessionCookie = Boolean(
      request.cookies.get(SESSION_COOKIE_NAME)?.value
    );

    if (!hasSessionCookie) {
      return NextResponse.redirect(new URL('/login', request.url));
    }
  }

  const response = NextResponse.next();
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;

  // Catatan: proxy berjalan sebelum Route Handler, jadi status 401 dari
  // handler tidak bisa dibaca di sini. Cookie yang tertinggal setelah sesi
  // dihapus tetap tidak berbahaya karena `getCurrentUser()` memvalidasi token
  // ke database dan akan menolaknya.

  // Jangan menimpa cookie yang baru dibuat/dihapus oleh endpoint auth.
  const isAuthCookieRoute =
    pathname === '/api/auth/login' || pathname === '/api/auth/logout';

  if (token && !isAuthCookieRoute) {
    response.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: getIdleTimeoutSeconds(),
    });
  }

  return response;
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)',
  ],
};
