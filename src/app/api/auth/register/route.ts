import { NextResponse } from 'next/server';
import { getUsers, registerSchema, toAuthDto } from '@/modules/users';
import { handle, parseBody } from '@/shared/http';
import { setRefreshCookie } from '../../_lib/auth';

export const dynamic = 'force-dynamic';

export function POST(req: Request) {
  return handle(async () => {
    const body = await parseBody(req, registerSchema);
    const r = await getUsers().register.execute(body);
    if (!r.ok) throw r.error;
    return setRefreshCookie(NextResponse.json(toAuthDto(r.value), { status: 201 }), r.value.refreshToken, r.value.refreshExpiresAt);
  });
}
