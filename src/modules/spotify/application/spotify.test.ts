import { describe, expect, it, vi } from 'vitest';
import { SpotifyCoverArtProvider } from '../infrastructure/spotify-cover-art-provider';

const tokenResponse = () => new Response(JSON.stringify({ access_token: 'tok', expires_in: 3600 }), { status: 200 });
const searchResponse = (url: string | null) =>
  new Response(
    JSON.stringify({ albums: { items: url ? [{ name: 'A', images: [{ url, width: 640, height: 640 }], artists: [{ name: 'B' }], external_urls: { spotify: 'https://open.spotify.com/album/1' } }] : [] } }),
    { status: 200 },
  );

describe('SpotifyCoverArtProvider', () => {
  it('sin credenciales devuelve imageUrl null sin llamar a la red', async () => {
    const f = vi.fn();
    const r = await new SpotifyCoverArtProvider('', '', f as unknown as typeof fetch).findCovers([{ title: 'Abbey Road', artist: 'The Beatles' }]);
    expect(r).toEqual([{ title: 'Abbey Road', artist: 'The Beatles', imageUrl: null, spotifyUrl: null }]);
    expect(f).not.toHaveBeenCalled();
  });

  it('pide token una vez y busca cada álbum', async () => {
    const f = vi.fn().mockResolvedValueOnce(tokenResponse()).mockResolvedValueOnce(searchResponse('https://img/1.jpg')).mockResolvedValueOnce(searchResponse('https://img/2.jpg'));
    const provider = new SpotifyCoverArtProvider('id', 'secret', f as unknown as typeof fetch);
    const r = await provider.findCovers([
      { title: 'Abbey Road', artist: 'The Beatles' },
      { title: 'Rumours', artist: 'Fleetwood Mac' },
    ]);
    expect(r.map((c) => c.imageUrl)).toEqual(['https://img/1.jpg', 'https://img/2.jpg']);
    expect(f).toHaveBeenCalledTimes(3); // 1 token + 2 busquedas
  });

  it('sin resultados en Spotify devuelve imageUrl null', async () => {
    const f = vi.fn().mockResolvedValueOnce(tokenResponse()).mockResolvedValueOnce(searchResponse(null));
    const r = await new SpotifyCoverArtProvider('id', 'secret', f as unknown as typeof fetch).findCovers([{ title: 'X', artist: 'Y' }]);
    expect(r[0].imageUrl).toBeNull();
  });

  it('si la busqueda falla, no lanza: devuelve null para ese álbum', async () => {
    const f = vi.fn().mockResolvedValueOnce(tokenResponse()).mockResolvedValueOnce(new Response('err', { status: 500 }));
    const r = await new SpotifyCoverArtProvider('id', 'secret', f as unknown as typeof fetch).findCovers([{ title: 'X', artist: 'Y' }]);
    expect(r[0]).toEqual({ title: 'X', artist: 'Y', imageUrl: null, spotifyUrl: null });
  });
});
