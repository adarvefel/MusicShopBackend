import type { NextResponse } from 'next/server';
import { getConfig } from '@/shared/config';
import { getUsers, type User } from '@/modules/users';
import { AppError } from '@/shared/errors';

export const REFRESH_COOKIE = 'refresh_token';

/** Devuelve el usuario autenticado o lanza AppError(UNAUTHORIZED). */
export async function requireUser(req: Request): Promise<User> {
  const r = await getUsers().authenticate.execute(req.headers.get('authorization'));
  if (!r.ok) throw r.error;
  return r.value;
}

/** Exige rol ADMIN (401 sin sesion, 403 si no es admin). */
export async function requireAdmin(req: Request): Promise<User> {
  const user = await requireUser(req);
  if (user.role !== 'ADMIN') throw new AppError('FORBIDDEN', 'Admin role required');
  return user;
}

export function setRefreshCookie(res: NextResponse, token: string, expires: Date): NextResponse {
  res.cookies.set(REFRESH_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: getConfig().isProd,
    path: '/api/auth',
    expires,
  });
  return res;
}

export function clearRefreshCookie(res: NextResponse): NextResponse {
  res.cookies.set(REFRESH_COOKIE, '', { httpOnly: true, sameSite: 'lax', secure: getConfig().isProd, path: '/api/auth', maxAge: 0 });
  return res;
}
