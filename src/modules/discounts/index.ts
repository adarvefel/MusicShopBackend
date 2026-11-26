// API publica del modulo discounts (cupones) + composition root.
import { prisma } from '@/shared/db/prisma';
import * as uc from './application/use-cases';
import { PrismaCouponRepository } from './infrastructure/prisma-coupon-repository';

export {
  createCouponSchema,
  toCouponDto,
  toPublicCouponDto,
  updateCouponSchema,
  validateCouponQuerySchema,
} from './presentation/schemas';

let cached: ReturnType<typeof build> | undefined;

function build() {
  const repo = new PrismaCouponRepository(prisma);
  const validate = new uc.ValidateCoupon(repo);
  return {
    validateCoupon: validate,
    calculateCouponDiscount: new uc.CalculateCouponDiscount(validate),
    listCoupons: new uc.ListCoupons(repo),
    createCoupon: new uc.CreateCoupon(repo),
    updateCoupon: new uc.UpdateCoupon(repo),
    deleteCoupon: new uc.DeleteCoupon(repo),
  };
}

export function getDiscounts() {
  return (cached ??= build());
}
