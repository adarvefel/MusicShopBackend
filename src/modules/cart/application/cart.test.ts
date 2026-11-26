import { describe, expect, it } from 'vitest';
import { err, ok } from '@/shared/result';
import { AppError } from '@/shared/errors';
import { AddCartItem, ApplyCoupon, CartPricer } from './use-cases';
import type { CartProduct, CartRepository, CouponGateway, ProductGateway, StoredCart } from '../domain/cart';

const catalog: CartProduct[] = [
  { id: 'p1', name: 'Guitar', imageUrl: 'u1', price: 100, finalPrice: 80, stock: 5 },
  { id: 'p2', name: 'Picks', imageUrl: 'u2', price: 10, finalPrice: 10, stock: 2 },
];

function setup(couponDiscount = 0) {
  const state: StoredCart = { id: 'c1', couponCode: null, items: [] };
  const repo: CartRepository = {
    get: async () => state,
    setItemQuantity: async (_u, productId, q) => {
      state.items = state.items.filter((i) => i.productId !== productId);
      if (q > 0) state.items.push({ productId, quantity: q });
    },
    clear: async () => {
      state.items = [];
      state.couponCode = null;
    },
    setCoupon: async (_u, code) => {
      state.couponCode = code;
    },
  };
  const products: ProductGateway = { findByIds: async (ids) => catalog.filter((p) => ids.includes(p.id)) };
  const coupons: CouponGateway = {
    calculate: async (code, sub) => (code === 'OK' ? ok({ code, discount: Math.min(couponDiscount, sub) }) : err(new AppError('COUPON_INVALID', 'bad'))),
  };
  const pricer = new CartPricer(repo, products, coupons);
  return { state, repo, add: new AddCartItem(repo, products, pricer), apply: new ApplyCoupon(repo, coupons, pricer), pricer };
}

describe('cart', () => {
  it('suma cantidades y calcula subtotal/descuentos/total en servidor', async () => {
    const { add } = setup();
    await add.execute('u', 'p1', 1);
    const r = await add.execute('u', 'p1', 2);
    expect(r.ok && r.value).toMatchObject({ subtotal: 300, discountTotal: 60, total: 240 });
    expect(r.ok && r.value.items[0]).toMatchObject({ quantity: 3, unitPrice: 100, finalUnitPrice: 80 });
  });

  it('valida stock al agregar (acumulando lo ya existente)', async () => {
    const { add } = setup();
    await add.execute('u', 'p2', 2);
    const r = await add.execute('u', 'p2', 1);
    expect(!r.ok && r.error.code).toBe('INSUFFICIENT_STOCK');
    const nf = await add.execute('u', 'nope', 1);
    expect(!nf.ok && nf.error.code).toBe('NOT_FOUND');
  });

  it('aplica cupon sobre el subtotal ya descontado', async () => {
    const { add, apply } = setup(40);
    await add.execute('u', 'p1', 1); // final 80
    const r = await apply.execute('u', 'OK');
    expect(r.ok && r.value).toMatchObject({ couponCode: 'OK', subtotal: 100, discountTotal: 60, total: 40 });
  });

  it('rechaza cupon invalido y no lo guarda', async () => {
    const { add, apply, state } = setup();
    await add.execute('u', 'p1', 1);
    const r = await apply.execute('u', 'BAD');
    expect(!r.ok && r.error.code).toBe('COUPON_INVALID');
    expect(state.couponCode).toBeNull();
  });
});
