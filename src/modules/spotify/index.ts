// API publica del modulo spotify (arte de tapa de álbumes) + composition root.
import { getConfig } from '@/shared/config';
import { GetAlbumCovers } from './application/use-cases';
import { SpotifyCoverArtProvider } from './infrastructure/spotify-cover-art-provider';

export type { AlbumCover, AlbumQuery } from './domain/cover-art';
export { albumCoversSchema } from './presentation/schemas';

let cached: ReturnType<typeof build> | undefined;

function build() {
  const cfg = getConfig().spotify;
  return { getAlbumCovers: new GetAlbumCovers(new SpotifyCoverArtProvider(cfg.clientId, cfg.clientSecret)) };
}

export function getSpotifyModule() {
  return (cached ??= build());
}
