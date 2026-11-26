// API publica del modulo media + composition root (aqui se elige la implementacion de ImageStorage).
import { getConfig } from '@/shared/config';
import { CreateUploadUrl } from './application/use-cases';
import { LocalImageStorage } from './infrastructure/local-image-storage';

export type { ImageStorage, UploadTarget } from './domain/image-storage';
export { uploadUrlSchema } from './presentation/schemas';

let cached: ReturnType<typeof build> | undefined;

function build() {
  const storage = new LocalImageStorage(getConfig().publicBaseUrl);
  return { createUploadUrl: new CreateUploadUrl(storage) };
}

export function getMedia() {
  return (cached ??= build());
}
