import { NextRequest, NextResponse } from 'next/server';
import { logoutUser } from '@/lib/auth';

export async function POST(request: NextRequest) {
  try {
    await logoutUser();

    const accept = request.headers.get('accept') || '';
    const contentType = request.headers.get('content-type') || '';

    // Jika request dari AJAX/Fetch JSON murni
    if (accept.includes('application/json') && contentType.includes('application/json')) {
      return NextResponse.json({ success: true, message: 'Berhasil keluar.' });
    }

    // Default: redirect ke halaman beranda (home)
    return NextResponse.redirect(new URL('/', request.url), 303);
  } catch (error) {
    console.error('Logout error:', error);
    return NextResponse.redirect(new URL('/', request.url), 303);
  }
}
