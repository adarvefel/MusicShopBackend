import { AppError } from '@/shared/errors';
import { err, ok, type Result } from '@/shared/result';
import type { Order, OrderStatus } from '../domain/entities';
import type { CartGateway, OrderRepository } from '../domain/ports';

const notFound = () => err(new AppError('NOT_FOUND', 'Order not found'));

export class ListUserOrders {
  constructor(private readonly orders: OrderRepository) {}
  async execute(userId: string): Promise<Result<Order[]>> {
    return ok(await this.orders.findByUser(userId));
  }
}

export class GetOrder {
  constructor(private readonly orders: OrderRepository) {}
  async execute(userId: string, id: string): Promise<Result<Order>> {
    const o = await this.orders.findById(id);
    return o && o.userId === userId ? ok(o) : notFound();
  }
}

/** Crea el pedido a partir del carrito persistido; precios y total vienen del servidor. */
export class CreateOrderFromCart {
  constructor(
    private readonly orders: OrderRepository,
    private readonly carts: CartGateway,
  ) {}

  async execute(input: { userId: string; shippingAddress?: string }): Promise<Result<Order>> {
    const cart = await this.carts.getPricedCart(input.userId);
    if (!cart.ok) return cart;
    if (cart.value.items.length === 0) return err(new AppError('VALIDATION_ERROR', 'Cart is empty'));
    try {
      return ok(
        await this.orders.createFromCart({
          userId: input.userId,
          shippingAddress: input.shippingAddress ?? null,
          ...cart.value,
        }),
      );
    } catch (e) {
      if (e instanceof AppError) return err(e);
      throw e;
    }
  }
}

export class CancelOrder {
  constructor(private readonly orders: OrderRepository) {}
  async execute(userId: string, id: string): Promise<Result<Order>> {
    const o = await this.orders.findById(id);
    if (!o || o.userId !== userId) return notFound();
    if (o.status !== 'PENDING') return err(new AppError('CONFLICT', 'Only PENDING orders can be cancelled'));
    return ok(await this.orders.updateStatus(id, 'CANCELLED'));
  }
}

export class ListAllOrders {
  constructor(private readonly orders: OrderRepository) {}
  async execute(): Promise<Result<Order[]>> {
    return ok(await this.orders.findAll());
  }
}

export class UpdateOrderStatus {
  constructor(private readonly orders: OrderRepository) {}
  async execute(id: string, status: OrderStatus): Promise<Result<Order>> {
    const o = await this.orders.findById(id);
    if (!o) return notFound();
    if (o.status === 'CANCELLED') return err(new AppError('CONFLICT', 'Cancelled orders cannot change status'));
    if (o.status === status) return ok(o);
    return ok(await this.orders.updateStatus(id, status));
  }
}
