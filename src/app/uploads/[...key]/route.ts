import { getMedia } from '@/modules/media';
import { errorResponse } from '@/shared/http';

export const dynamic = 'force-dynamic';

/** Sirve las imagenes del almacenamiento local (dev). */
export async function GET(_req: Request, ctx: { params: Promise<{ key: string[] }> }) {
  const { key } = await ctx.params;
  const r = await getMedia().readLocalImage.execute(key.join('/'));
  if (!r.ok) return errorResponse(r.error);
  return new Response(Buffer.from(r.value.bytes), {
    headers: { 'Content-Type': r.value.contentType, 'Cache-Control': 'public, max-age=31536000, immutable' },
  });
}
