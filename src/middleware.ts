import { NextResponse, type NextRequest } from 'next/server';

// CORS para el frontend Angular (con credenciales para la cookie del refresh token).
// Edge runtime: no importar modulos de Node aqui.
const ORIGIN = process.env.CORS_ORIGIN ?? 'http://localhost:4200';

export function middleware(req: NextRequest) {
  const res =
    req.method === 'OPTIONS' ? new NextResponse(null, { status: 204 }) : NextResponse.next();
  res.headers.set('Access-Control-Allow-Origin', ORIGIN);
  res.headers.set('Access-Control-Allow-Credentials', 'true');
  res.headers.set('Vary', 'Origin');
  res.headers.set('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
  res.headers.set('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.headers.set('Access-Control-Max-Age', '86400');
  return res;
}

export const config = { matcher: '/api/:path*' };
