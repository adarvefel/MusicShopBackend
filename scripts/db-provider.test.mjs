import { describe, it, expect } from 'vitest';
import { detectProvider, loadDatabaseUrl, renderSchema } from './db-provider.mjs';

describe('detectProvider', () => {
  it('file: -> sqlite', () => expect(detectProvider('file:./dev.db')).toBe('sqlite'));
  it('postgresql:// -> postgresql', () =>
    expect(detectProvider('postgresql://u:p@localhost:5432/musicshop')).toBe('postgresql'));
  it('postgres:// -> postgresql', () => expect(detectProvider('postgres://u:p@localhost/x')).toBe('postgresql'));
  it('acepta comillas', () => expect(detectProvider('"file:./dev.db"')).toBe('sqlite'));
  it('invalida lanza', () => expect(() => detectProvider('mysql://x')).toThrow(/no reconocida/));
  it('ausente lanza', () => {
    expect(() => detectProvider(undefined)).toThrow(/no esta definida/);
    expect(() => detectProvider('')).toThrow();
  });
});

describe('loadDatabaseUrl', () => {
  it('prefiere process.env', () =>
    expect(loadDatabaseUrl({ DATABASE_URL: 'file:x.db' }, '/no/existe')).toBe('file:x.db'));
  it('sin env ni archivo -> undefined', () => expect(loadDatabaseUrl({}, '/no/existe')).toBeUndefined());
});

describe('renderSchema', () => {
  it('sustituye el proveedor', () => {
    const out = renderSchema('provider = "__PROVIDER__"', 'postgresql');
    expect(out).toContain('provider = "postgresql"');
    expect(out).not.toContain('__PROVIDER__');
  });
});
