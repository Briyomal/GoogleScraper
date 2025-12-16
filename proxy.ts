import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

// Define which paths should be protected
const protectedPaths = [
  '/',
  '/api/search'
];

// Define which paths should be excluded from protection (like login page)
const publicPaths = [
  '/login',
  '/api/auth/login',
  '/api/auth/check',
  '/api/auth/logout'
];

export default function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  
  // Check if the path should be protected
  const isProtectedPath = protectedPaths.some(path => pathname.startsWith(path));
  const isPublicPath = publicPaths.some(path => pathname.startsWith(path));
  
  // If it's a public path, allow access
  if (isPublicPath) {
    return NextResponse.next();
  }
  
  // If it's not a protected path, allow access
  if (!isProtectedPath) {
    return NextResponse.next();
  }
  
  // For protected paths, check authentication
  const authToken = request.cookies.get('auth-token');
  
  // If user is authenticated, allow access
  if (authToken && authToken.value === 'authenticated') {
    return NextResponse.next();
  }
  
  // If user is not authenticated, redirect to login
  const loginUrl = new URL('/login', request.url);
  return NextResponse.redirect(loginUrl);
}

// Configure which paths the proxy should run on
export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - api (API routes)
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     */
    '/((?!_next/static|_next/image|favicon.ico).*)',
  ],
};