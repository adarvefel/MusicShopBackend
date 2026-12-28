import { getMedia } from '@/modules/media';
import { handle, noContent } from '@/shared/http';

export const dynamic = 'force-dynamic';

/** Receptor de subidas del almacenamiento LOCAL (dev). Autoriza la firma de la URL, no el Bearer. */
export function PUT(req: Request, ctx: { params: Promise<{ key: string[] }> }) {
  return handle(async () => {
    const { key } = await ctx.params;
    const url = new URL(req.url);
    const result = await getMedia().saveLocalUpload.execute({
      key: key.join('/'),
      exp: Number(url.searchParams.get('exp')),
      sig: url.searchParams.get('sig') ?? '',
      contentType: (req.headers.get('content-type') ?? '').split(';')[0].trim(),
      bytes: new Uint8Array(await req.arrayBuffer()),
    });
    if (!result.ok) throw result.error;
    return noContent();
  });
}
