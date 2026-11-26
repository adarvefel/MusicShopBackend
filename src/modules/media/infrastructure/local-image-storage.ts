import { randomUUID } from 'node:crypto';
import type { ImageStorage, UploadTarget } from '../domain/image-storage';

/**
 * Implementacion stub/local: genera claves y URLs coherentes pero NO almacena binarios todavia.
 * Para produccion crear S3ImageStorage / CloudinaryImageStorage que implementen `ImageStorage`
 * y cambiarlas en media/index.ts; los casos de uso no cambian.
 */
export class LocalImageStorage implements ImageStorage {
  constructor(private readonly baseUrl: string) {}

  async createUploadUrl({ filename, contentType }: { filename: string; contentType: string }): Promise<UploadTarget> {
    const safe = filename.toLowerCase().replace(/[^a-z0-9.]+/g, '-').replace(/^-+|-+$/g, '') || 'image';
    const storageKey = `products/${randomUUID()}-${safe}`;
    return {
      uploadUrl: `${this.baseUrl}/api/media/local-upload/${storageKey}?contentType=${encodeURIComponent(contentType)}`,
      storageKey,
      publicUrl: `${this.baseUrl}/uploads/${storageKey}`,
    };
  }

  async delete(): Promise<void> {
    // stub: nada que borrar
  }
}
