import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import type { ImageStorage, UploadTarget } from '../domain/image-storage';

const TTL_SECONDS = 600;

export function signLocalUpload(key: string, exp: number, secret: string): string {
  return createHmac('sha256', secret).update(`${key}.${exp}`).digest('hex');
}

export function verifyLocalUpload(key: string, exp: number, sig: string, secret: string, nowSeconds: number): boolean {
  if (!Number.isFinite(exp) || exp < nowSeconds) return false;
  const expected = Buffer.from(signLocalUpload(key, exp, secret));
  const given = Buffer.from(sig);
  return expected.length === given.length && timingSafeEqual(expected, given);
}

/**
 * Almacenamiento local de DESARROLLO: la URL de subida va firmada (HMAC + caducidad), el archivo se guarda en disco
 * y se sirve desde /uploads. Para produccion usa CloudinaryImageStorage.
 */
export class LocalImageStorage implements ImageStorage {
  constructor(
    private readonly baseUrl: string,
    private readonly secret = 'dev-insecure-secret',
    private readonly now: () => number = () => Math.floor(Date.now() / 1000),
  ) {}

  async createUploadUrl({ filename, contentType }: { filename: string; contentType: string }): Promise<UploadTarget> {
    const safe = filename.toLowerCase().replace(/[^a-z0-9.]+/g, '-').replace(/^-+|-+$/g, '') || 'image';
    const storageKey = `products/${randomUUID()}-${safe}`;
    const exp = this.now() + TTL_SECONDS;
    const sig = signLocalUpload(storageKey, exp, this.secret);
    return {
      uploadUrl: `${this.baseUrl}/api/media/local-upload/${storageKey}?exp=${exp}&sig=${sig}&contentType=${encodeURIComponent(contentType)}`,
      storageKey,
      publicUrl: `${this.baseUrl}/uploads/${storageKey}`,
    };
  }

  async delete(): Promise<void> {
    // stub: el archivo queda en disco (solo desarrollo)
  }
}
