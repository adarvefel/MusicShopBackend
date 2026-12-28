export interface AlbumQuery {
  title: string;
  artist: string;
}

export interface AlbumCover {
  title: string;
  artist: string;
  /** null si no se encontró coincidencia en el catálogo de Spotify. */
  imageUrl: string | null;
  /** Enlace al álbum en Spotify, para el atributo de la imagen. */
  spotifyUrl: string | null;
}

/** Puerto: busca el arte de tapa oficial de álbumes. */
export interface CoverArtProvider {
  findCovers(albums: AlbumQuery[]): Promise<AlbumCover[]>;
}
