import { AppError } from '@/shared/errors';
import { round2 } from '@/shared/money';
import { err, ok, type Result } from '@/shared/result';
import type { Cart, CartRepository, CouponGateway, ProductGateway } from '../domain/cart';

/** Construye la vista del carrito con precios, descuentos y total SIEMPRE calculados en servidor. */
export class CartPricer {
  constructor(
    private readonly repo: CartRepository,
    private readonly products: ProductGateway,
    private readonly coupons: CouponGateway,
  ) {}

  async build(userId: string): Promise<Cart> {
    const stored = await this.repo.get(userId);
    const found = await this.products.findByIds(stored.items.map((i) => i.productId));
    const byId = new Map(found.map((p) => [p.id, p]));

    const items = stored.items.flatMap((i) => {
      const p = byId.get(i.productId);
      return p
        ? [{ productId: p.id, name: p.name, imageUrl: p.imageUrl, quantity: i.quantity, unitPrice: p.price, finalUnitPrice: p.finalPrice }]
        : [];
    });
    const subtotal = round2(items.reduce((s, i) => s + i.unitPrice * i.quantity, 0));
    const afterProduct = round2(items.reduce((s, i) => s + i.finalUnitPrice * i.quantity, 0));

    let couponDiscount = 0;
    let couponCode: string | undefined;
    if (stored.couponCode && items.length > 0) {
      const r = await this.coupons.calculate(stored.couponCode, afterProduct);
      if (r.ok) {
        couponDiscount = r.value.discount;
        couponCode = r.value.code;
      } // si dejo de ser valido, simplemente no se aplica
    }
    const total = round2(afterProduct - couponDiscount);
    return { id: stored.id, items, subtotal, discountTotal: round2(subtotal - total), ...(couponCode ? { couponCode } : {}), total };
  }
}

export class GetCart {
  constructor(private readonly pricer: CartPricer) {}
  async execute(userId: string): Promise<Result<Cart>> {
    return ok(await this.pricer.build(userId));
  }
}

export class AddCartItem {
  constructor(
    private readonly repo: CartRepository,
    private readonly products: ProductGateway,
    private readonly pricer: CartPricer,
  ) {}
  async execute(userId: string, productId: string, quantity: number): Promise<Result<Cart>> {
    const [product] = await this.products.findByIds([productId]);
    if (!product) return err(new AppError('NOT_FOUND', 'Product not found'));
    const current = (await this.repo.get(userId)).items.find((i) => i.productId === productId)?.quantity ?? 0;
    if (current + quantity > product.stock) {
      return err(new AppError('INSUFFICIENT_STOCK', `Insufficient stock for "${product.name}" (available: ${product.stock})`));
    }
    await this.repo.setItemQuantity(userId, productId, current + quantity);
    return ok(await this.pricer.build(userId));
  }
}

export class SetCartItemQuantity {
  constructor(
    private readonly repo: CartRepository,
    private readonly products: ProductGateway,
    private readonly pricer: CartPricer,
  ) {}
  async execute(userId: string, productId: string, quantity: number): Promise<Result<Cart>> {
    if (quantity > 0) {
      const [product] = await this.products.findByIds([productId]);
      if (!product) return err(new AppError('NOT_FOUND', 'Product not found'));
      if (quantity > product.stock) {
        return err(new AppError('INSUFFICIENT_STOCK', `Insufficient stock for "${product.name}" (available: ${product.stock})`));
      }
    }
    await this.repo.setItemQuantity(userId, productId, quantity);
    return ok(await this.pricer.build(userId));
  }
}

export class RemoveCartItem {
  constructor(private readonly repo: CartRepository, private readonly pricer: CartPricer) {}
  async execute(userId: string, productId: string): Promise<Result<Cart>> {
    await this.repo.setItemQuantity(userId, productId, 0);
    return ok(await this.pricer.build(userId));
  }
}

export class ClearCart {
  constructor(private readonly repo: CartRepository, private readonly pricer: CartPricer) {}
  async execute(userId: string): Promise<Result<Cart>> {
    await this.repo.clear(userId);
    return ok(await this.pricer.build(userId));
  }
}

export class ApplyCoupon {
  constructor(
    private readonly repo: CartRepository,
    private readonly coupons: CouponGateway,
    private readonly pricer: CartPricer,
  ) {}
  async execute(userId: string, code: string): Promise<Result<Cart>> {
    const before = await this.pricer.build(userId);
    const afterProduct = before.items.reduce((s, i) => s + i.finalUnitPrice * i.quantity, 0);
    const r = await this.coupons.calculate(code, round2(afterProduct));
    if (!r.ok) return r;
    await this.repo.setCoupon(userId, r.value.code);
    return ok(await this.pricer.build(userId));
  }
}

export class RemoveCoupon {
  constructor(private readonly repo: CartRepository, private readonly pricer: CartPricer) {}
  async execute(userId: string): Promise<Result<Cart>> {
    await this.repo.setCoupon(userId, null);
    return ok(await this.pricer.build(userId));
  }
}
