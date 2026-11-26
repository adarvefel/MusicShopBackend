// API publica del modulo cart + composition root.
import { prisma } from '@/shared/db/prisma';
import * as uc from './application/use-cases';
import { CatalogProductGateway, DiscountsCouponGateway } from './infrastructure/gateways';
import { PrismaCartRepository } from './infrastructure/prisma-cart-repository';

export type { Cart, CartLine } from './domain/cart';
export { addItemSchema, applyCouponSchema, setQuantitySchema } from './presentation/schemas';

let cached: ReturnType<typeof build> | undefined;

function build() {
  const repo = new PrismaCartRepository(prisma);
  const products = new CatalogProductGateway();
  const coupons = new DiscountsCouponGateway();
  const pricer = new uc.CartPricer(repo, products, coupons);
  return {
    getCart: new uc.GetCart(pricer),
    addItem: new uc.AddCartItem(repo, products, pricer),
    setItemQuantity: new uc.SetCartItemQuantity(repo, products, pricer),
    removeItem: new uc.RemoveCartItem(repo, pricer),
    clearCart: new uc.ClearCart(repo, pricer),
    applyCoupon: new uc.ApplyCoupon(repo, coupons, pricer),
    removeCoupon: new uc.RemoveCoupon(repo, pricer),
  };
}

export function getCart() {
  return (cached ??= build());
}
