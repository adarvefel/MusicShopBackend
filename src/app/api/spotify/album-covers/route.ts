import { NextResponse } from 'next/server';
import { albumCoversSchema, getSpotifyModule } from '@/modules/spotify';
import { handle, parseBody } from '@/shared/http';

export const dynamic = 'force-dynamic';

/** Público (sin login): solo expone arte de tapa oficial para decorar el inicio, nada sensible. */
export function POST(req: Request) {
  return handle(async () => {
    const body = await parseBody(req, albumCoversSchema);
    const covers = await getSpotifyModule().getAlbumCovers.execute(body.albums);
    return NextResponse.json({ covers });
  });
}
