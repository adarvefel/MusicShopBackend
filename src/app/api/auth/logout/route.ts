import { getUsers, refreshBodySchema } from '@/modules/users';
import { handle, noContent, parseOptionalBody } from '@/shared/http';
import { clearRefreshCookie, REFRESH_COOKIE } from '../../_lib/auth';

export const dynamic = 'force-dynamic';

export function POST(req: Request) {
  return handle(async () => {
    const body = await parseOptionalBody(req, refreshBodySchema);
    const cookie = req.headers.get('cookie')?.match(new RegExp(`(?:^|;\\s*)${REFRESH_COOKIE}=([^;]+)`))?.[1];
    await getUsers().logout.execute(cookie ? decodeURIComponent(cookie) : body.refreshToken);
    return clearRefreshCookie(noContent());
  });
}
