export interface UploadTarget {
  uploadUrl: string; // URL firmada/directa donde el cliente sube el binario
  storageKey: string; // clave del objeto en el almacenamiento (se guarda en BD)
  publicUrl: string; // URL publica final de la imagen
  /** Si existe, el cliente sube con multipart POST (estos campos + `file`); si no, con PUT del binario. */
  fields?: Record<string, string>;
}

/** Puerto de almacenamiento de imagenes. Implementaciones: Local/stub hoy, S3/Cloudinary despues. */
export interface ImageStorage {
  createUploadUrl(input: { filename: string; contentType: string }): Promise<UploadTarget>;
  delete(storageKey: string): Promise<void>;
}
