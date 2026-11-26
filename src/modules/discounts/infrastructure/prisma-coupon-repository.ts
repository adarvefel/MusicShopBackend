import type { Coupon as Row, PrismaClient } from '@prisma/client';
import { isPrismaError } from '@/shared/db/errors';
import { AppError } from '@/shared/errors';
import type { Coupon, CouponInput, CouponRepository, CouponType } from '../domain/coupon';

const toCoupon = (r: Row): Coupon => ({
  id: r.id,
  code: r.code,
  type: r.type as CouponType,
  value: r.value,
  minSubtotal: r.minSubtotal,
  maxUses: r.maxUses,
  usedCount: r.usedCount,
  expiresAt: r.expiresAt,
  active: r.active,
});

export class PrismaCouponRepository implements CouponRepository {
  constructor(private readonly db: PrismaClient) {}

  async findByCode(code: string) {
    const r = await this.db.coupon.findUnique({ where: { code } });
    return r ? toCoupon(r) : null;
  }

  async list() {
    return (await this.db.coupon.findMany({ orderBy: { createdAt: 'desc' } })).map(toCoupon);
  }

  async create(data: CouponInput) {
    try {
      return toCoupon(await this.db.coupon.create({ data }));
    } catch (e) {
      if (isPrismaError(e, 'P2002')) throw new AppError('CONFLICT', 'Coupon code already exists');
      throw e;
    }
  }

  async update(id: string, data: Partial<CouponInput>) {
    try {
      return toCoupon(await this.db.coupon.update({ where: { id }, data }));
    } catch (e) {
      if (isPrismaError(e, 'P2025')) return null;
      if (isPrismaError(e, 'P2002')) throw new AppError('CONFLICT', 'Coupon code already exists');
      throw e;
    }
  }

  async delete(id: string) {
    const res = await this.db.coupon.deleteMany({ where: { id } });
    return res.count > 0;
  }
}
