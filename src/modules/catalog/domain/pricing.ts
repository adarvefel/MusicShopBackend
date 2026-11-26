import { round2 } from '@/shared/money';

export interface DiscountWindow {
  discountPercent: number;
  discountStartsAt: Date | null;
  discountEndsAt: Date | null;
}

/** Porcentaje de descuento vigente en `now` (0 si fuera de ventana). */
export function effectiveDiscountPercent(p: DiscountWindow, now: Date = new Date()): number {
  if (p.discountPercent <= 0) return 0;
  if (p.discountStartsAt && now < p.discountStartsAt) return 0;
  if (p.discountEndsAt && now > p.discountEndsAt) return 0;
  return Math.min(100, p.discountPercent);
}

export function computeFinalPrice(price: number, percent: number): number {
  return round2((price * (100 - percent)) / 100);
}
