import { NextResponse } from 'next/server';
import { getUsers, refreshBodySchema } from '@/modules/users';
import { handle, parseOptionalBody } from '@/shared/http';
import { clearRefreshCookie, REFRESH_COOKIE, setRefreshCookie } from '../../_lib/auth';

export const dynamic = 'force-dynamic';

export function POST(req: Request, ) {
  return handle(async () => {
    const body = await parseOptionalBody(req, refreshBodySchema);
    const cookie = req.headers.get('cookie')?.match(new RegExp(`(?:^|;\\s*)${REFRESH_COOKIE}=([^;]+)`))?.[1];
    const raw = cookie ? decodeURIComponent(cookie) : body.refreshToken;
    const r = await getUsers().refresh.execute(raw);
    if (!r.ok) return clearRefreshCookie(NextResponse.json({ error: { code: r.error.code, message: r.error.message } }, { status: r.error.status }));
    return setRefreshCookie(
      NextResponse.json({ accessToken: r.value.accessToken, refreshToken: r.value.refreshToken }),
      r.value.refreshToken,
      r.value.refreshExpiresAt,
    );
  });
}
