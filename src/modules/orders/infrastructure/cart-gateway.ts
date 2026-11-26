import { getCart } from '@/modules/cart';
import { ok, type Result } from '@/shared/result';
import type { PricedCart } from '../domain/entities';
import type { CartGateway } from '../domain/ports';

/** Adaptador: consume cart solo mediante su API publica (index.ts). */
export class CartModuleGateway implements CartGateway {
  async getPricedCart(userId: string): Promise<Result<PricedCart>> {
    const r = await getCart().getCart.execute(userId);
    if (!r.ok) return r;
    const c = r.value;
    return ok({
      items: c.items.map(({ productId, name, quantity, unitPrice, finalUnitPrice }) => ({
        productId,
        name,
        quantity,
        unitPrice,
        finalUnitPrice,
      })),
      subtotal: c.subtotal,
      discountTotal: c.discountTotal,
      couponCode: c.couponCode ?? null,
      total: c.total,
    });
  }
}
