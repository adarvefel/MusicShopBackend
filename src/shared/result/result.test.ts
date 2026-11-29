import { describe, expect, it } from 'vitest';
import { AppError } from '../errors';
import { err, ok, type Result } from './index';

describe('Result', () => {
  it('ok envuelve el valor', () => {
    expect(ok(42)).toEqual({ ok: true, value: 42 });
  });

  it('err envuelve el error', () => {
    const e = new AppError('FORBIDDEN', 'no');
    expect(err(e)).toEqual({ ok: false, error: e });
  });

  it('permite discriminar por ok', () => {
    const r: Result<number> = ok(1) as Result<number>;
    const text = r.ok ? `v=${r.value}` : r.error.message;
    expect(text).toBe('v=1');
  });
});
