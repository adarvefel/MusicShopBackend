import type { Prisma, PrismaClient } from '@prisma/client';
import { AppError } from '@/shared/errors';
import type { NewOrder, Order, OrderStatus } from '../domain/entities';
import type { OrderRepository } from '../domain/ports';

const include = { items: true } satisfies Prisma.OrderInclude;
type Row = Prisma.OrderGetPayload<{ include: typeof include }>;

const toOrder = (r: Row): Order => ({
  id: r.id,
  userId: r.userId,
  status: r.status as OrderStatus,
  subtotal: r.subtotal,
  discountTotal: r.discountTotal,
  couponCode: r.couponCode,
  total: r.total,
  shippingAddress: r.shippingAddress,
  createdAt: r.createdAt,
  items: r.items.map((i) => ({
    productId: i.productId,
    name: i.name,
    quantity: i.quantity,
    unitPrice: i.unitPrice,
    finalUnitPrice: i.finalUnitPrice,
  })),
});

/*
 * Excepcion pragmatica a la frontera de modulos: las operaciones que deben ser atomicas entre
 * stock (catalog), cupones (discounts), carrito (cart) y pedido (orders) se ejecutan en UNA
 * transaccion Prisma dentro de este repositorio. Ver CLAUDE.md.
 */
export class PrismaOrderRepository implements OrderRepository {
  constructor(private readonly db: PrismaClient) {}

  async findByUser(userId: string) {
    return (await this.db.order.findMany({ where: { userId }, include, orderBy: { createdAt: 'desc' } })).map(toOrder);
  }

  async findById(id: string) {
    const r = await this.db.order.findUnique({ where: { id }, include });
    return r ? toOrder(r) : null;
  }

  async findAll() {
    return (await this.db.order.findMany({ include, orderBy: { createdAt: 'desc' } })).map(toOrder);
  }

  createFromCart(order: NewOrder): Promise<Order> {
    return this.db.$transaction(async (tx) => {
      for (const i of order.items) {
        const res = await tx.product.updateMany({
          where: { id: i.productId, stock: { gte: i.quantity } },
          data: { stock: { decrement: i.quantity } },
        });
        if (res.count === 0) throw new AppError('INSUFFICIENT_STOCK', `Insufficient stock for "${i.name}"`);
      }
      if (order.couponCode) {
        const c = await tx.coupon.findUnique({ where: { code: order.couponCode } });
        if (!c || !c.active || (c.maxUses !== null && c.usedCount >= c.maxUses)) {
          throw new AppError('COUPON_INVALID', 'Coupon is no longer valid');
        }
        await tx.coupon.update({ where: { id: c.id }, data: { usedCount: { increment: 1 } } });
      }
      const created = await tx.order.create({
        data: {
          userId: order.userId,
          status: 'PENDING',
          subtotal: order.subtotal,
          discountTotal: order.discountTotal,
          couponCode: order.couponCode,
          total: order.total,
          shippingAddress: order.shippingAddress,
          items: { create: order.items },
        },
        include,
      });
      const cart = await tx.cart.findUnique({ where: { userId: order.userId } });
      if (cart) {
        await tx.cartItem.deleteMany({ where: { cartId: cart.id } });
        await tx.cart.update({ where: { id: cart.id }, data: { couponCode: null } });
      }
      return toOrder(created);
    });
  }

  updateStatus(id: string, status: OrderStatus): Promise<Order> {
    return this.db.$transaction(async (tx) => {
      const current = await tx.order.findUnique({ where: { id }, include });
      if (!current) throw new AppError('NOT_FOUND', 'Order not found');
      if (status === 'CANCELLED' && current.status !== 'CANCELLED') {
        for (const i of current.items) {
          await tx.product.updateMany({ where: { id: i.productId }, data: { stock: { increment: i.quantity } } });
        }
        if (current.couponCode) {
          await tx.coupon.updateMany({
            where: { code: current.couponCode, usedCount: { gt: 0 } },
            data: { usedCount: { decrement: 1 } },
          });
        }
      }
      return toOrder(await tx.order.update({ where: { id }, data: { status }, include }));
    });
  }
}
