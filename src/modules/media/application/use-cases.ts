import { AppError } from '@/shared/errors';
import { err, ok, type Result } from '@/shared/result';
import type { ImageStorage, UploadTarget } from '../domain/image-storage';
import { isSafeLocalKey, type LocalFileStore } from '../domain/local-files';
import { verifyLocalUpload } from '../infrastructure/local-image-storage';

export const ALLOWED_CONTENT_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/avif'];
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

const startsWith = (b: Uint8Array, sig: number[], at = 0) => sig.every((v, i) => b[at + i] === v);

/** Comprueba que los primeros bytes correspondan al formato declarado (no basta con confiar en el Content-Type). */
export function matchesImageSignature(contentType: string, b: Uint8Array): boolean {
  switch (contentType) {
    case 'image/jpeg': return startsWith(b, [0xff, 0xd8, 0xff]);
    case 'image/png': return startsWith(b, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    case 'image/webp': return startsWith(b, [0x52, 0x49, 0x46, 0x46]) && startsWith(b, [0x57, 0x45, 0x42, 0x50], 8);
    case 'image/avif': return startsWith(b, [0x66, 0x74, 0x79, 0x70], 4); // caja "ftyp" de ISO-BMFF
    default: return false;
  }
}
const TYPE_BY_EXT: Record<string, string> = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', avif: 'image/avif' };

export class CreateUploadUrl {
  constructor(private readonly storage: ImageStorage) {}

  async execute(input: { filename: string; contentType: string }): Promise<Result<UploadTarget>> {
    if (!ALLOWED_CONTENT_TYPES.includes(input.contentType)) {
      return err(new AppError('VALIDATION_ERROR', `contentType must be one of: ${ALLOWED_CONTENT_TYPES.join(', ')}`));
    }
    return ok(await this.storage.createUploadUrl(input));
  }
}

/** Recibe el binario del almacenamiento local. La autorizacion es la firma de la URL (la pidio un admin). */
export class SaveLocalUpload {
  constructor(
    private readonly files: LocalFileStore,
    private readonly secret: string,
    private readonly now: () => number = () => Math.floor(Date.now() / 1000),
  ) {}

  async execute(i: { key: string; exp: number; sig: string; contentType: string; bytes: Uint8Array }): Promise<Result<true>> {
    if (!isSafeLocalKey(i.key) || !verifyLocalUpload(i.key, i.exp, i.sig, this.secret, this.now())) {
      return err(new AppError('FORBIDDEN', 'Upload URL is invalid or expired'));
    }
    if (!ALLOWED_CONTENT_TYPES.includes(i.contentType)) {
      return err(new AppError('VALIDATION_ERROR', `contentType must be one of: ${ALLOWED_CONTENT_TYPES.join(', ')}`));
    }
    if (i.bytes.byteLength === 0 || i.bytes.byteLength > MAX_IMAGE_BYTES) {
      return err(new AppError('VALIDATION_ERROR', 'Image must be between 1 byte and 5 MB'));
    }
    if (!matchesImageSignature(i.contentType, i.bytes)) {
      return err(new AppError('VALIDATION_ERROR', 'File content does not match the declared image type'));
    }
    await this.files.write(i.key, i.bytes);
    return ok(true);
  }
}

export class ReadLocalImage {
  constructor(private readonly files: LocalFileStore) {}

  async execute(key: string): Promise<Result<{ bytes: Uint8Array; contentType: string }>> {
    const bytes = isSafeLocalKey(key) ? await this.files.read(key) : null;
    if (!bytes) return err(new AppError('NOT_FOUND', 'Image not found'));
    const ext = key.split('.').pop()?.toLowerCase() ?? '';
    return ok({ bytes, contentType: TYPE_BY_EXT[ext] ?? 'application/octet-stream' });
  }
}
