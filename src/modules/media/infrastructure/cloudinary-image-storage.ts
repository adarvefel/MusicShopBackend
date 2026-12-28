import { createHash, randomUUID } from 'node:crypto';
import type { ImageStorage, UploadTarget } from '../domain/image-storage';

/** Firma Cloudinary: parametros ordenados alfabeticamente `k=v&k=v` + API Secret, SHA-1 en hex. */
export function signCloudinary(params: Record<string, string | number>, apiSecret: string): string {
  const base = Object.keys(params)
    .sort()
    .map((k) => `${k}=${params[k]}`)
    .join('&');
  return createHash('sha1').update(base + apiSecret).digest('hex');
}

/**
 * Almacenamiento en Cloudinary con subida FIRMADA: el backend firma y el navegador sube directo a Cloudinary.
 * El API Secret nunca sale de este proceso.
 */
export class CloudinaryImageStorage implements ImageStorage {
  constructor(
    private readonly cloudName: string,
    private readonly apiKey: string,
    private readonly apiSecret: string,
    private readonly now: () => number = () => Math.floor(Date.now() / 1000),
  ) {}

  async createUploadUrl({ filename }: { filename: string; contentType: string }): Promise<UploadTarget> {
    const safe = filename.toLowerCase().replace(/\.[a-z0-9]+$/, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'image';
    const publicId = `musicshop/products/${randomUUID()}-${safe}`;
    const timestamp = this.now();
    const signature = signCloudinary({ public_id: publicId, timestamp }, this.apiSecret);
    return {
      uploadUrl: `https://api.cloudinary.com/v1_1/${this.cloudName}/image/upload`,
      storageKey: publicId,
      publicUrl: `https://res.cloudinary.com/${this.cloudName}/image/upload/${publicId}`,
      fields: { api_key: this.apiKey, timestamp: String(timestamp), public_id: publicId, signature },
    };
  }

  async delete(storageKey: string): Promise<void> {
    const timestamp = this.now();
    const body = new URLSearchParams({
      public_id: storageKey,
      timestamp: String(timestamp),
      api_key: this.apiKey,
      signature: signCloudinary({ public_id: storageKey, timestamp }, this.apiSecret),
    });
    try {
      await fetch(`https://api.cloudinary.com/v1_1/${this.cloudName}/image/destroy`, { method: 'POST', body });
    } catch {
      // borrado best-effort: la fila en BD ya se elimino; un huerfano en Cloudinary no rompe la tienda
    }
  }
}
