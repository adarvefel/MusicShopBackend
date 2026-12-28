import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { isSafeLocalKey, type LocalFileStore } from '../domain/local-files';

/** Guarda en ./storage/uploads (ignorado por git). */
export class DiskFileStore implements LocalFileStore {
  constructor(private readonly root = path.join(process.cwd(), 'storage', 'uploads')) {}

  private resolve(key: string): string {
    if (!isSafeLocalKey(key)) throw new Error('unsafe key');
    return path.join(this.root, ...key.split('/'));
  }

  async write(key: string, data: Uint8Array): Promise<void> {
    const file = this.resolve(key);
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, data);
  }

  async read(key: string): Promise<Uint8Array | null> {
    try {
      return await readFile(this.resolve(key));
    } catch {
      return null;
    }
  }
}
