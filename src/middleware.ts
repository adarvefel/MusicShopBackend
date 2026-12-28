import { NextResponse, type NextRequest } from 'next/server';

// CORS para el frontend Angular (con credenciales para la cookie del refresh token).
// Edge runtime: no importar modulos de Node aqui.
const ORIGIN = process.env.CORS_ORIGIN ?? 'http://localhost:4200';
// Solo en desarrollo: tambien se aceptan 127.0.0.1 y IPs de red local (192.168.x, 10.x, 172.16-31.x) en el puerto 4200,
// para probar desde el celular. En produccion solo vale CORS_ORIGIN.
const DEV_LAN = /^http:\/\/(localhost|127\.0\.0\.1|192\.168\.\d{1,3}\.\d{1,3}|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3}):4200$/;

function allowedOrigin(origin: string | null): string {
  if (origin && origin === ORIGIN) return origin;
  if (origin && process.env.NODE_ENV !== 'production' && DEV_LAN.test(origin)) return origin;
  return ORIGIN;
}

// Rate limit en memoria (ventana fija por IP). Vale para una sola instancia; con varias usar Redis/Upstash.
// General: RATE_LIMIT_MAX por minuto. Login/registro/refresh: RATE_LIMIT_AUTH_MAX por minuto.
const WINDOW_MS = 60_000;
const GENERAL_MAX = Number(process.env.RATE_LIMIT_MAX ?? 120);
const AUTH_MAX = Number(process.env.RATE_LIMIT_AUTH_MAX ?? 10);
const AUTH_PATHS = ['/api/auth/login', '/api/auth/register', '/api/auth/refresh'];
const TRUST_PROXY = process.env.TRUST_PROXY === 'true';
const hits = new Map<string, { count: number; reset: number }>();

/**
 * Next 15 no expone la IP del socket. Solo se confia en X-Forwarded-For si hay un proxy propio delante
 * (TRUST_PROXY=true): se toma la ULTIMA entrada, la que anade el proxy, no la que manda el cliente.
 * Sin proxy todas las peticiones comparten cubeta (aceptable en desarrollo, no en produccion).
 */
function clientIp(req: NextRequest): string {
  if (!TRUST_PROXY) return 'direct';
  const forwarded = req.headers.get('x-forwarded-for')?.split(',').map((s) => s.trim()).filter(Boolean);
  return forwarded?.at(-1) ?? req.headers.get('x-real-ip') ?? 'unknown';
}

/** Devuelve segundos de espera si se excede el limite; null si pasa. */
function limited(key: string, max: number): number | null {
  const now = Date.now();
  if (hits.size > 10_000) for (const [k, v] of hits) if (v.reset <= now) hits.delete(k);
  const h = hits.get(key);
  if (!h || h.reset <= now) {
    hits.set(key, { count: 1, reset: now + WINDOW_MS });
    return null;
  }
  h.count += 1;
  return h.count > max ? Math.ceil((h.reset - now) / 1000) : null;
}

function rateLimitWait(req: NextRequest): number | null {
  const ip = clientIp(req);
  const isAuth = req.method === 'POST' && AUTH_PATHS.includes(req.nextUrl.pathname);
  return (isAuth ? limited(`auth:${ip}`, AUTH_MAX) : null) ?? limited(`all:${ip}`, GENERAL_MAX);
}

/** Cabeceras de seguridad. La API solo devuelve JSON/imagenes, asi que la CSP puede ser estricta; /api/docs (HTML) queda fuera. */
function securityHeaders(res: NextResponse, pathname: string) {
  res.headers.set('X-Content-Type-Options', 'nosniff');
  res.headers.set('X-Frame-Options', 'DENY');
  res.headers.set('Referrer-Policy', 'no-referrer');
  res.headers.set('Cross-Origin-Resource-Policy', 'cross-origin'); // las imagenes de /uploads las pinta el front (otro origen)
  res.headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  if (!pathname.startsWith('/api/docs')) res.headers.set('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'");
  if (process.env.NODE_ENV === 'production') res.headers.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
}

export function middleware(req: NextRequest) {
  const wait = req.method === 'OPTIONS' ? null : rateLimitWait(req);
  const res =
    req.method === 'OPTIONS'
      ? new NextResponse(null, { status: 204 })
      : wait !== null
        ? NextResponse.json(
            { error: { code: 'RATE_LIMITED', message: 'Demasiadas solicitudes. Intenta de nuevo en un momento.' } },
            { status: 429, headers: { 'Retry-After': String(wait) } },
          )
        : NextResponse.next();
  securityHeaders(res, req.nextUrl.pathname);
  res.headers.set('Access-Control-Expose-Headers', 'Retry-After');
  res.headers.set('Access-Control-Allow-Origin', allowedOrigin(req.headers.get('origin')));
  res.headers.set('Access-Control-Allow-Credentials', 'true');
  res.headers.set('Vary', 'Origin');
  res.headers.set('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
  res.headers.set('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.headers.set('Access-Control-Max-Age', '86400');
  return res;
}

export const config = { matcher: '/api/:path*' };
