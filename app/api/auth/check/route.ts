import { NextResponse } from 'next/server';

export async function GET(request: Request) {
  try {
    const authToken = request.headers.get('cookie')?.split(';').find(c => c.trim().startsWith('auth-token='));
    
    if (authToken && authToken.split('=')[1] === 'authenticated') {
      return NextResponse.json({ authenticated: true });
    } else {
      return NextResponse.json(
        { authenticated: false }, 
        { status: 401 }
      );
    }
  } catch (error) {
    console.error('Auth check error:', error);
    return NextResponse.json(
      { error: 'An error occurred during auth check' }, 
      { status: 500 }
    );
  }
}