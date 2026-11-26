import type { PrismaClient } from '@prisma/client';
import type { CartRepository, StoredCart } from '../domain/cart';

export class PrismaCartRepository implements CartRepository {
  constructor(private readonly db: PrismaClient) {}

  async get(userId: string): Promise<StoredCart> {
    const cart = await this.db.cart.upsert({
      where: { userId },
      update: {},
      create: { userId },
      include: { items: { orderBy: { id: 'asc' } } },
    });
    return {
      id: cart.id,
      couponCode: cart.couponCode,
      items: cart.items.map((i) => ({ productId: i.productId, quantity: i.quantity })),
    };
  }

  async setItemQuantity(userId: string, productId: string, quantity: number): Promise<void> {
    const cart = await this.db.cart.upsert({ where: { userId }, update: {}, create: { userId } });
    if (quantity <= 0) {
      await this.db.cartItem.deleteMany({ where: { cartId: cart.id, productId } });
      return;
    }
    await this.db.cartItem.upsert({
      where: { cartId_productId: { cartId: cart.id, productId } },
      update: { quantity },
      create: { cartId: cart.id, productId, quantity },
    });
  }

  async clear(userId: string): Promise<void> {
    const cart = await this.db.cart.findUnique({ where: { userId } });
    if (!cart) return;
    await this.db.$transaction([
      this.db.cartItem.deleteMany({ where: { cartId: cart.id } }),
      this.db.cart.update({ where: { id: cart.id }, data: { couponCode: null } }),
    ]);
  }

  async setCoupon(userId: string, code: string | null): Promise<void> {
    await this.db.cart.upsert({ where: { userId }, update: { couponCode: code }, create: { userId, couponCode: code } });
  }
}
