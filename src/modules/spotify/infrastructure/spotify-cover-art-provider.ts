import type { AlbumCover, AlbumQuery, CoverArtProvider } from '../domain/cover-art';

interface SpotifyImage {
  url: string;
  width: number;
  height: number;
}
interface SpotifyAlbumItem {
  name: string;
  images: SpotifyImage[];
  artists: { name: string }[];
  external_urls?: { spotify?: string };
}
interface SpotifySearchResponse {
  albums?: { items: SpotifyAlbumItem[] };
}

/**
 * Trae el arte de tapa oficial con la API pública de Spotify (Client Credentials: no requiere
 * iniciar sesión de ningún usuario, solo las credenciales de la app). El token se cachea en
 * memoria hasta que expira. Requiere SPOTIFY_CLIENT_ID y SPOTIFY_CLIENT_SECRET en el backend.
 */
export class SpotifyCoverArtProvider implements CoverArtProvider {
  private token: { value: string; expiresAt: number } | undefined;
  /** Cachea resultados (incluidos los "no encontrado") para no golpear la API en cada carga de la página. */
  private readonly cache = new Map<string, AlbumCover>();
  private readonly cacheTtlMs = 24 * 60 * 60 * 1000;
  private readonly cacheStampedAt = new Map<string, number>();

  constructor(
    private readonly clientId: string,
    private readonly clientSecret: string,
    private readonly fetchFn: typeof fetch = fetch,
  ) {}

  async findCovers(albums: AlbumQuery[]): Promise<AlbumCover[]> {
    if (!this.clientId || !this.clientSecret) {
      return albums.map((a) => ({ ...a, imageUrl: null, spotifyUrl: null }));
    }
    const results: AlbumCover[] = [];
    for (const album of albums) {
      const key = `${album.title.toLowerCase()}::${album.artist.toLowerCase()}`;
      const stamped = this.cacheStampedAt.get(key) ?? 0;
      if (Date.now() - stamped < this.cacheTtlMs && this.cache.has(key)) {
        results.push(this.cache.get(key)!);
        continue;
      }
      const cover = await this.lookup(album).catch(() => ({ ...album, imageUrl: null, spotifyUrl: null }));
      this.cache.set(key, cover);
      this.cacheStampedAt.set(key, Date.now());
      results.push(cover);
    }
    return results;
  }

  private async lookup(album: AlbumQuery): Promise<AlbumCover> {
    const token = await this.getToken();
    const q = encodeURIComponent(`album:${album.title} artist:${album.artist}`);
    const res = await this.fetchFn(`https://api.spotify.com/v1/search?type=album&limit=1&q=${q}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) throw new Error(`Spotify search respondio ${res.status}`);
    const body = (await res.json()) as SpotifySearchResponse;
    const item = body.albums?.items[0];
    const image = item?.images?.[0]?.url ?? null;
    return { title: album.title, artist: album.artist, imageUrl: image, spotifyUrl: item?.external_urls?.spotify ?? null };
  }

  private async getToken(): Promise<string> {
    if (this.token && this.token.expiresAt > Date.now() + 5000) return this.token.value;
    const basic = Buffer.from(`${this.clientId}:${this.clientSecret}`).toString('base64');
    const res = await this.fetchFn('https://accounts.spotify.com/api/token', {
      method: 'POST',
      headers: { Authorization: `Basic ${basic}`, 'Content-Type': 'application/x-www-form-urlencoded' },
      body: 'grant_type=client_credentials',
    });
    if (!res.ok) throw new Error(`Spotify token respondio ${res.status}`);
    const body = (await res.json()) as { access_token: string; expires_in: number };
    this.token = { value: body.access_token, expiresAt: Date.now() + body.expires_in * 1000 };
    return this.token.value;
  }
}
