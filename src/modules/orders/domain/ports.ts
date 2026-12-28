import type { Result } from '@/shared/result';
import type { NewOrder, Order, OrderStatus, PricedCart } from './entities';

export interface OrderRepository {
  findByUser(userId: string): Promise<Order[]>;
  findById(id: string): Promise<Order | null>;
  findAll(): Promise<Order[]>;
  /**
   * Transaccion atomica: descuenta stock, consume cupon, crea el pedido (congelando precios/cupon)
   * y vacia el carrito. Lanza INSUFFICIENT_STOCK / COUPON_INVALID si falla.
   */
  createFromCart(order: NewOrder): Promise<Order>;
  /** Cambia el estado. Si pasa a CANCELLED repone stock y libera el uso del cupon (atomico). */
  updateStatus(id: string, status: OrderStatus): Promise<Order>;
}

/** Notificaciones (correo) al cliente. Best-effort: las implementaciones no deben lanzar. */
export interface OrderNotifier {
  created(order: Order): Promise<void>;
  statusChanged(order: Order): Promise<void>;
}

export interface CartGateway {
  getPricedCart(userId: string): Promise<Result<PricedCart>>;
}
