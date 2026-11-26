import { AppError } from '@/shared/errors';
import { err, ok, type Result } from '@/shared/result';
import { checkCouponUsable, computeCouponDiscount, type Coupon, type CouponInput, type CouponRepository } from '../domain/coupon';

const norm = (code: string) => code.trim().toUpperCase();

/** Validacion publica de un codigo (sin subtotal). */
export class ValidateCoupon {
  constructor(private readonly repo: CouponRepository, private readonly now: () => Date = () => new Date()) {}
  async execute(code: string): Promise<Result<Coupon>> {
    const c = await this.repo.findByCode(norm(code));
    if (!c) return err(new AppError('COUPON_INVALID', 'Coupon not found'));
    const problem = checkCouponUsable(c, this.now());
    return problem ? err(problem) : ok(c);
  }
}

/** Calcula el descuento del cupon para un subtotal (ya con descuentos de producto). Usado por cart/orders. */
export class CalculateCouponDiscount {
  constructor(private readonly validate: ValidateCoupon) {}
  async execute(code: string, subtotal: number): Promise<Result<{ code: string; discount: number }>> {
    const r = await this.validate.execute(code);
    if (!r.ok) return r;
    const c = r.value;
    if (c.minSubtotal !== null && subtotal < c.minSubtotal) {
      return err(new AppError('COUPON_INVALID', `Minimum subtotal for this coupon is ${c.minSubtotal}`));
    }
    return ok({ code: c.code, discount: computeCouponDiscount(c, subtotal) });
  }
}

export class ListCoupons {
  constructor(private readonly repo: CouponRepository) {}
  async execute(): Promise<Result<Coupon[]>> {
    return ok(await this.repo.list());
  }
}

export class CreateCoupon {
  constructor(private readonly repo: CouponRepository) {}
  async execute(input: CouponInput): Promise<Result<Coupon>> {
    const code = norm(input.code);
    if (await this.repo.findByCode(code)) return err(new AppError('CONFLICT', 'Coupon code already exists'));
    return ok(await this.repo.create({ ...input, code }));
  }
}

export class UpdateCoupon {
  constructor(private readonly repo: CouponRepository) {}
  async execute(id: string, input: Partial<CouponInput>): Promise<Result<Coupon>> {
    const data = input.code ? { ...input, code: norm(input.code) } : input;
    const c = await this.repo.update(id, data);
    return c ? ok(c) : err(new AppError('NOT_FOUND', 'Coupon not found'));
  }
}

export class DeleteCoupon {
  constructor(private readonly repo: CouponRepository) {}
  async execute(id: string): Promise<Result<null>> {
    return (await this.repo.delete(id)) ? ok(null) : err(new AppError('NOT_FOUND', 'Coupon not found'));
  }
}
