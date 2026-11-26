import { getCatalog } from '@/modules/catalog';
import { getDiscounts } from '@/modules/discounts';
import type { CartProduct, CouponGateway, ProductGateway } from '../domain/cart';

/** Adaptadores: consumen catalog y discounts solo por sus APIs publicas (index.ts). */
export class CatalogProductGateway implements ProductGateway {
  async findByIds(ids: string[]): Promise<CartProduct[]> {
    if (ids.length === 0) return [];
    const products = await getCatalog().getProductsByIds.execute(ids);
    return products.map((p) => ({
      id: p.id,
      name: p.name,
      imageUrl: p.imageUrl,
      price: p.price,
      finalPrice: p.finalPrice,
      stock: p.stock,
    }));
  }
}

export class DiscountsCouponGateway implements CouponGateway {
  calculate(code: string, subtotal: number) {
    return getDiscounts().calculateCouponDiscount.execute(code, subtotal);
  }
}
