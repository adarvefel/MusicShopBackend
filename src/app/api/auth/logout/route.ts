import { getUsers } from '@/modules/users';
import { handle, noContent } from '@/shared/http';
import { clearRefreshCookie, REFRESH_COOKIE } from '../../_lib/auth';

export const dynamic = 'force-dynamic';

export function POST(req: Request) {
  return handle(async () => {
    const cookie = req.headers.get('cookie')?.match(new RegExp(`(?:^|;\\s*)${REFRESH_COOKIE}=([^;]+)`))?.[1];
    await getUsers().logout.execute(cookie ? decodeURIComponent(cookie) : undefined);
    return clearRefreshCookie(noContent());
  });
}
