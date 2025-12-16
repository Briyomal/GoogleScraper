import { NextResponse } from 'next/server';

export async function POST(request: Request) {
  try {
    const { password } = await request.json();
    
    // Get the admin password from environment variables
    const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;
    
    if (!ADMIN_PASSWORD) {
      return NextResponse.json(
        { error: 'Authentication not configured properly' }, 
        { status: 500 }
      );
    }
    
    // Check if password matches
    if (password === ADMIN_PASSWORD) {
      // Create response with auth cookie
      const response = NextResponse.json({ success: true });
      response.cookies.set('auth-token', 'authenticated', {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        maxAge: 60 * 60 * 24, // 24 hours
        path: '/',
      });
      
      return response;
    } else {
      return NextResponse.json(
        { error: 'Invalid password' }, 
        { status: 401 }
      );
    }
  } catch (error) {
    console.error('Login error:', error);
    return NextResponse.json(
      { error: 'An error occurred during login' }, 
      { status: 500 }
    );
  }
}