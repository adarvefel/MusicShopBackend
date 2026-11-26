import { AppError } from '@/shared/errors';
import { err, ok, type Result } from '@/shared/result';
import type { ImageStorage, UploadTarget } from '../domain/image-storage';

export const ALLOWED_CONTENT_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/avif'];

export class CreateUploadUrl {
  constructor(private readonly storage: ImageStorage) {}

  async execute(input: { filename: string; contentType: string }): Promise<Result<UploadTarget>> {
    if (!ALLOWED_CONTENT_TYPES.includes(input.contentType)) {
      return err(new AppError('VALIDATION_ERROR', `contentType must be one of: ${ALLOWED_CONTENT_TYPES.join(', ')}`));
    }
    return ok(await this.storage.createUploadUrl(input));
  }
}
