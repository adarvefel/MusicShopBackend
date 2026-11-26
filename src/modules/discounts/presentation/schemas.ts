import { z } from 'zod';
import type { Coupon } from '../domain/coupon';

export const validateCouponQuerySchema = z.object({ code: z.string().trim().min(1).max(50) });

const base = {
  code: z.string().trim().min(2).max(50),
  type: z.enum(['PERCENT', 'FIXED']),
  value: z.number().positive(),
  minSubtotal: z.number().min(0).nullable(),
  maxUses: z.number().int().min(1).nullable(),
  expiresAt: z.coerce.date().nullable(),
  active: z.boolean(),
};

export const createCouponSchema = z
  .object({
    ...base,
    minSubtotal: base.minSubtotal.default(null),
    maxUses: base.maxUses.default(null),
    expiresAt: base.expiresAt.default(null),
    active: base.active.default(true),
  })
  .refine((c) => c.type !== 'PERCENT' || c.value <= 100, { message: 'PERCENT value must be <= 100', path: ['value'] });

export const updateCouponSchema = z.object(base).partial();

/** Respuesta publica de /coupons/validate. */
export const toPublicCouponDto = (c: Coupon) => ({
  code: c.code,
  type: c.type,
  value: c.value,
  ...(c.minSubtotal !== null ? { minSubtotal: c.minSubtotal } : {}),
});

/** Respuesta admin. */
export const toCouponDto = (c: Coupon) => ({
  id: c.id,
  code: c.code,
  type: c.type,
  value: c.value,
  minSubtotal: c.minSubtotal,
  maxUses: c.maxUses,
  usedCount: c.usedCount,
  expiresAt: c.expiresAt?.toISOString() ?? null,
  active: c.active,
});
