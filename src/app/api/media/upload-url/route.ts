import { getMedia, uploadUrlSchema } from '@/modules/media';
import { handle, parseBody, respond } from '@/shared/http';
import { requireAdmin } from '../../_lib/auth';

export const dynamic = 'force-dynamic';

export function POST(req: Request) {
  return handle(async () => {
    await requireAdmin(req);
    const body = await parseBody(req, uploadUrlSchema);
    return respond(await getMedia().createUploadUrl.execute(body));
  });
}
