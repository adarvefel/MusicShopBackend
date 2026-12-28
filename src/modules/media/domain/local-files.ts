/** Puerto de archivos locales (solo desarrollo, cuando no hay Cloudinary/S3). */
export interface LocalFileStore {
  write(key: string, data: Uint8Array): Promise<void>;
  read(key: string): Promise<Uint8Array | null>;
}

/** Claves permitidas: products/<minusculas, digitos, puntos y guiones>. Sin `..` ni subcarpetas extra. */
export const LOCAL_KEY_RE = /^products\/[a-z0-9][a-z0-9.-]{0,200}$/;
export const isSafeLocalKey = (key: string) => LOCAL_KEY_RE.test(key) && !key.includes('..');
