import { AppError } from '@/shared/errors';
import { round2 } from '@/shared/money';

export type CouponType = 'PERCENT' | 'FIXED';

export interface Coupon {
  id: string;
  code: string;
  type: CouponType;
  value: number;
  minSubtotal: number | null;
  maxUses: number | null;
  usedCount: number;
  expiresAt: Date | null;
  active: boolean;
}

export type CouponInput = Omit<Coupon, 'id' | 'usedCount'>;

export interface CouponRepository {
  findByCode(code: string): Promise<Coupon | null>;
  list(): Promise<Coupon[]>;
  create(data: CouponInput): Promise<Coupon>; // CONFLICT si el codigo existe
  update(id: string, data: Partial<CouponInput>): Promise<Coupon | null>;
  delete(id: string): Promise<boolean>;
}

/** Devuelve un AppError si el cupon no se puede usar ahora, o null si es valido. */
export function checkCouponUsable(c: Coupon, now: Date = new Date()): AppError | null {
  if (!c.active) return new AppError('COUPON_INVALID', 'Coupon is not active');
  if (c.expiresAt && c.expiresAt <= now) return new AppError('COUPON_INVALID', 'Coupon has expired');
  if (c.maxUses !== null && c.usedCount >= c.maxUses) return new AppError('COUPON_INVALID', 'Coupon usage limit reached');
  return null;
}

/** Descuento en dinero sobre un subtotal (ya con descuentos de producto). Nunca supera el subtotal. */
export function computeCouponDiscount(c: Coupon, subtotal: number): number {
  const raw = c.type === 'PERCENT' ? (subtotal * c.value) / 100 : c.value;
  return round2(Math.min(Math.max(raw, 0), subtotal));
}
