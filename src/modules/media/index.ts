// API publica del modulo media + composition root (aqui se elige la implementacion de ImageStorage).
import { getConfig } from '@/shared/config';
import { CreateUploadUrl, ReadLocalImage, SaveLocalUpload } from './application/use-cases';
import { CloudinaryImageStorage } from './infrastructure/cloudinary-image-storage';
import { DiskFileStore } from './infrastructure/disk-file-store';
import { LocalImageStorage } from './infrastructure/local-image-storage';

export type { ImageStorage, UploadTarget } from './domain/image-storage';
export { uploadUrlSchema } from './presentation/schemas';

let cached: ReturnType<typeof build> | undefined;

function build() {
  const cfg = getConfig();
  const c = cfg.cloudinary;
  // Con las 3 variables CLOUDINARY_* definidas se usa Cloudinary; si no, almacenamiento local en disco (dev).
  const storage =
    c.cloudName && c.apiKey && c.apiSecret
      ? new CloudinaryImageStorage(c.cloudName, c.apiKey, c.apiSecret)
      : new LocalImageStorage(cfg.publicBaseUrl, cfg.jwtSecret);
  const files = new DiskFileStore();
  return {
    createUploadUrl: new CreateUploadUrl(storage),
    saveLocalUpload: new SaveLocalUpload(files, cfg.jwtSecret),
    readLocalImage: new ReadLocalImage(files),
  };
}

export function getMedia() {
  return (cached ??= build());
}
