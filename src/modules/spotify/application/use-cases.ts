import type { AlbumCover, AlbumQuery, CoverArtProvider } from '../domain/cover-art';

export class GetAlbumCovers {
  constructor(private readonly provider: CoverArtProvider) {}
  execute(albums: AlbumQuery[]): Promise<AlbumCover[]> {
    return this.provider.findCovers(albums);
  }
}
