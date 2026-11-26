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
