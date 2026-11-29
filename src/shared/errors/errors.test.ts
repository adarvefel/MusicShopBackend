import { describe, expect, it } from 'vitest';
import { AppError, type ErrorCode } from './index';

describe('AppError', () => {
  it('expone code, message y es un Error', () => {
    const e = new AppError('NOT_FOUND', 'no existe');
    expect(e).toBeInstanceOf(Error);
    expect(e.code).toBe('NOT_FOUND');
    expect(e.message).toBe('no existe');
    expect(e.name).toBe('AppError');
  });

  it.each<[ErrorCode, number]>([
    ['VALIDATION_ERROR', 400],
    ['COUPON_INVALID', 400],
    ['UNAUTHORIZED', 401],
    ['INVALID_CREDENTIALS', 401],
    ['INVALID_REFRESH', 401],
    ['FORBIDDEN', 403],
    ['NOT_FOUND', 404],
    ['CONFLICT', 409],
    ['INSUFFICIENT_STOCK', 409],
    ['INTERNAL_ERROR', 500],
  ])('%s -> HTTP %i', (code, status) => {
    expect(new AppError(code, 'x').status).toBe(status);
  });
});
