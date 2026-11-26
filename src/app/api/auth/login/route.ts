import { NextResponse } from 'next/server';
import { getUsers, loginSchema, toAuthDto } from '@/modules/users';
import { handle, parseBody } from '@/shared/http';
import { setRefreshCookie } from '../../_lib/auth';

export const dynamic = 'force-dynamic';

export function POST(req: Request) {
  return handle(async () => {
    const body = await parseBody(req, loginSchema);
    const r = await getUsers().login.execute(body);
    if (!r.ok) throw r.error;
    return setRefreshCookie(NextResponse.json(toAuthDto(r.value)), r.value.refreshToken, r.value.refreshExpiresAt);
  });
}
