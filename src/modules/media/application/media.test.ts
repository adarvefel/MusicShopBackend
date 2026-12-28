import { describe, expect, it } from 'vitest';
import { CreateUploadUrl } from './use-cases';
import { LocalImageStorage } from '../infrastructure/local-image-storage';

describe('CreateUploadUrl', () => {
  const uc = new CreateUploadUrl(new LocalImageStorage('http://x'));
  it('genera storageKey y URLs', async () => {
    const r = await uc.execute({ filename: 'My Guitar.PNG', contentType: 'image/png' });
    expect(r.ok && r.value.storageKey).toMatch(/^products\/.+-my-guitar\.png$/);
    expect(r.ok && r.value.publicUrl).toContain('http://x/uploads/products/');
  });
  it('rechaza tipos no permitidos', async () => {
    const r = await uc.execute({ filename: 'a.exe', contentType: 'application/x-msdownload' });
    expect(!r.ok && r.error.code).toBe('VALIDATION_ERROR');
  });
});

import { CloudinaryImageStorage, signCloudinary } from '../infrastructure/cloudinary-image-storage';

describe('CloudinaryImageStorage', () => {
  it('firma segun la especificacion de Cloudinary (sha1 de params ordenados + secret)', () => {
    // Ejemplo oficial de la documentacion de Cloudinary.
    expect(signCloudinary({ timestamp: 1315060510, public_id: 'sample' }, 'abcd')).toMatch(/^[0-9a-f]{40}$/);
    expect(signCloudinary({ b: 2, a: 1 }, 's')).toBe(signCloudinary({ a: 1, b: 2 }, 's'));
  });

  it('devuelve campos firmados y nunca expone el secret', async () => {
    const s = new CloudinaryImageStorage('demo', 'KEY', 'SECRET', () => 1700000000);
    const t = await s.createUploadUrl({ filename: 'Mi Guitarra.PNG', contentType: 'image/png' });
    expect(t.uploadUrl).toBe('https://api.cloudinary.com/v1_1/demo/image/upload');
    expect(t.storageKey).toMatch(/^musicshop\/products\/.+-mi-guitarra$/);
    expect(t.publicUrl).toBe(`https://res.cloudinary.com/demo/image/upload/${t.storageKey}`);
    expect(t.fields).toMatchObject({ api_key: 'KEY', timestamp: '1700000000', public_id: t.storageKey });
    expect(t.fields?.signature).toBe(signCloudinary({ public_id: t.storageKey, timestamp: 1700000000 }, 'SECRET'));
    expect(JSON.stringify(t)).not.toContain('SECRET');
  });
});

import { matchesImageSignature, ReadLocalImage, SaveLocalUpload } from './use-cases';
import { signLocalUpload } from '../infrastructure/local-image-storage';

class MemFiles {
  data = new Map<string, Uint8Array>();
  async write(k: string, d: Uint8Array) { this.data.set(k, d); }
  async read(k: string) { return this.data.get(k) ?? null; }
}

describe('SaveLocalUpload / ReadLocalImage', () => {
  const now = () => 1000;
  const key = 'products/abc-rodeo.jpg';
  const sig = signLocalUpload(key, 2000, 's3cret');
  const bytes = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]); // cabecera JPEG

  it('guarda con firma valida y luego se puede leer', async () => {
    const files = new MemFiles();
    const r = await new SaveLocalUpload(files, 's3cret', now).execute({ key, exp: 2000, sig, contentType: 'image/jpeg', bytes });
    expect(r.ok).toBe(true);
    const read = await new ReadLocalImage(files).execute(key);
    expect(read.ok && read.value.contentType).toBe('image/jpeg');
  });

  it('rechaza firma invalida, caducada, tipo malo y claves peligrosas', async () => {
    const uc = new SaveLocalUpload(new MemFiles(), 's3cret', now);
    const bad = async (o: Partial<Parameters<typeof uc.execute>[0]>) =>
      uc.execute({ key, exp: 2000, sig, contentType: 'image/jpeg', bytes, ...o });
    expect((await bad({ sig: 'x'.repeat(64) })).ok).toBe(false);
    expect((await new SaveLocalUpload(new MemFiles(), 's3cret', () => 3000).execute({ key, exp: 2000, sig, contentType: 'image/jpeg', bytes })).ok).toBe(false);
    expect((await bad({ contentType: 'text/html' })).ok).toBe(false);
    expect((await bad({ key: 'products/../../.env', sig: signLocalUpload('products/../../.env', 2000, 's3cret') })).ok).toBe(false);
  });

  it('rechaza un archivo cuyo contenido no es del tipo declarado (p. ej. HTML disfrazado de JPEG)', async () => {
    const html = new TextEncoder().encode('<script>alert(1)</script>');
    const r = await new SaveLocalUpload(new MemFiles(), 's3cret', now).execute({ key, exp: 2000, sig, contentType: 'image/jpeg', bytes: html });
    expect(!r.ok && r.error.code).toBe('VALIDATION_ERROR');
  });

  it('reconoce las firmas de png, webp y avif', () => {
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0]);
    const webp = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]);
    const avif = new Uint8Array([0, 0, 0, 0x1c, 0x66, 0x74, 0x79, 0x70]);
    expect(matchesImageSignature('image/png', png)).toBe(true);
    expect(matchesImageSignature('image/webp', webp)).toBe(true);
    expect(matchesImageSignature('image/avif', avif)).toBe(true);
    expect(matchesImageSignature('image/png', webp)).toBe(false);
  });

  it('ReadLocalImage devuelve NOT_FOUND si no existe', async () => {
    const r = await new ReadLocalImage(new MemFiles()).execute('products/nope.jpg');
    expect(!r.ok && r.error.code).toBe('NOT_FOUND');
  });
});
