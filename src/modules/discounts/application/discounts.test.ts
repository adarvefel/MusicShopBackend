import { describe, expect, it } from 'vitest';
import { CalculateCouponDiscount, CreateCoupon, ValidateCoupon } from './use-cases';
import type { Coupon, CouponRepository } from '../domain/coupon';

const mk = (o: Partial<Coupon> = {}): Coupon => ({
  id: '1', code: 'WELCOME10', type: 'PERCENT', value: 10, minSubtotal: null, maxUses: null,
  usedCount: 0, expiresAt: null, active: true, ...o,
});
const repoOf = (list: Coupon[]) =>
  ({ findByCode: async (c: string) => list.find((x) => x.code === c) ?? null, create: async (d: object) => ({ id: 'n', usedCount: 0, ...d }) }) as unknown as CouponRepository;

const now = new Date('2026-06-15');
const calc = (list: Coupon[]) => new CalculateCouponDiscount(new ValidateCoupon(repoOf(list), () => now));

describe('coupons', () => {
  it('PERCENT calcula sobre el subtotal; codigo es case-insensitive', async () => {
    const r = await calc([mk()]).execute('welcome10', 200);
    expect(r.ok && r.value).toEqual({ code: 'WELCOME10', discount: 20 });
  });
  it('FIXED nunca supera el subtotal', async () => {
    const r = await calc([mk({ type: 'FIXED', value: 50 })]).execute('WELCOME10', 30);
    expect(r.ok && r.value.discount).toBe(30);
  });
  it('rechaza inactivo, expirado, agotado, inexistente y minSubtotal', async () => {
    const code = async (c: Coupon, sub = 100) => {
      const r = await calc([c]).execute('WELCOME10', sub);
      return !r.ok && r.error.code;
    };
    expect(await code(mk({ active: false }))).toBe('COUPON_INVALID');
    expect(await code(mk({ expiresAt: new Date('2026-01-01') }))).toBe('COUPON_INVALID');
    expect(await code(mk({ maxUses: 1, usedCount: 1 }))).toBe('COUPON_INVALID');
    expect(await code(mk({ minSubtotal: 300 }), 100)).toBe('COUPON_INVALID');
    const none = await calc([]).execute('X', 10);
    expect(!none.ok && none.error.code).toBe('COUPON_INVALID');
  });
  it('CreateCoupon normaliza el codigo y detecta duplicados', async () => {
    const uc = new CreateCoupon(repoOf([mk()]));
    const input = { code: 'new5', type: 'FIXED' as const, value: 5, minSubtotal: null, maxUses: null, expiresAt: null, active: true };
    const r = await uc.execute(input);
    expect(r.ok && r.value.code).toBe('NEW5');
    const dup = await uc.execute({ ...input, code: 'welcome10' });
    expect(!dup.ok && dup.error.code).toBe('CONFLICT');
  });
});
