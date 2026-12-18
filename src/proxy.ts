import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

const SUPPORTED_COUNTRIES = ['id', 'sg', 'my'];

export function proxy(request: NextRequest) {
  const { pathname, searchParams } = request.nextUrl;

  // Skip internal Next.js paths, API routes, static image assets, and files with extensions
  if (
    pathname.startsWith('/_next') ||
    pathname.startsWith('/api') ||
    pathname.startsWith('/images') ||
    pathname === '/favicon.ico' ||
    pathname === '/icon' ||
    pathname.startsWith('/icon/') ||
    pathname === '/apple-icon' ||
    /\.[a-zA-Z0-9]+$/.test(pathname)
  ) {
    return NextResponse.next();
  }

  // Keep unified Admin Panel at /admin
  if (pathname === '/admin' || pathname.startsWith('/admin/')) {
    return NextResponse.next();
  }

  // Root redirect (with legacy ?page=admin support)
  if (pathname === '/') {
    if (searchParams.get('page') === 'admin') {
      return NextResponse.redirect(new URL('/admin', request.url));
    }
    const targetUrl = new URL(`/id${request.nextUrl.search}`, request.url);
    return NextResponse.redirect(targetUrl);
  }

  // Canonical prefix is /id; redirect legacy /sg or /my URLs smoothly to /id
  const segments = pathname.split('/').filter(Boolean);
  const firstSegment = segments[0]?.toLowerCase();
  if (firstSegment === 'id') {
    return NextResponse.next();
  }
  if (firstSegment && SUPPORTED_COUNTRIES.includes(firstSegment)) {
    const rest = segments.slice(1).join('/');
    const normalizedUrl = new URL(`/id${rest ? `/${rest}` : ''}${request.nextUrl.search}`, request.url);
    return NextResponse.redirect(normalizedUrl);
  }

  // Redirect legacy unprefixed paths (/archive, /user, /live, /events/...) to default /id
  const prefixedUrl = new URL(`/id${pathname}${request.nextUrl.search}`, request.url);
  return NextResponse.redirect(prefixedUrl);
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
