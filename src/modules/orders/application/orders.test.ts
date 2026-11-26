import { describe, expect, it, vi } from 'vitest';
import { ok } from '@/shared/result';
import { AppError } from '@/shared/errors';
import { CancelOrder, CreateOrderFromCart, GetOrder, UpdateOrderStatus } from './use-cases';
import type { Order } from '../domain/entities';
import type { CartGateway, OrderRepository } from '../domain/ports';

const item = { productId: 'p1', name: 'Guitar', quantity: 2, unitPrice: 100, finalUnitPrice: 80 };
const cartOf = (items = [item]) => ({ items, subtotal: 200, discountTotal: 60, couponCode: 'OK' as string | null, total: 140 });
const gatewayOf = (c = cartOf()): CartGateway => ({ getPricedCart: async () => ok(c) });

const order = (o: Partial<Order> = {}): Order => ({
  id: 'o1', userId: 'u1', status: 'PENDING', subtotal: 200, discountTotal: 60, couponCode: 'OK', total: 140,
  shippingAddress: null, createdAt: new Date(), items: [item], ...o,
});

function repoOf(existing: Order | null = order()) {
  const repo: OrderRepository = {
    findByUser: vi.fn(),
    findAll: vi.fn(),
    findById: vi.fn(async () => existing),
    createFromCart: vi.fn(async (n) => order({ ...n, id: 'new' })),
    updateStatus: vi.fn(async (id, status) => order({ id, status })),
  };
  return repo;
}

describe('CreateOrderFromCart', () => {
  it('crea el pedido congelando precios, cupon y totales del carrito del servidor', async () => {
    const repo = repoOf();
    const r = await new CreateOrderFromCart(repo, gatewayOf()).execute({ userId: 'u1', shippingAddress: 'Calle 1' });
    expect(r.ok).toBe(true);
    expect(repo.createFromCart).toHaveBeenCalledWith(
      expect.objectContaining({ userId: 'u1', subtotal: 200, discountTotal: 60, total: 140, couponCode: 'OK', shippingAddress: 'Calle 1' }),
    );
  });

  it('rechaza carrito vacio', async () => {
    const repo = repoOf();
    const r = await new CreateOrderFromCart(repo, gatewayOf(cartOf([]))).execute({ userId: 'u1' });
    expect(!r.ok && r.error.code).toBe('VALIDATION_ERROR');
    expect(repo.createFromCart).not.toHaveBeenCalled();
  });

  it('convierte INSUFFICIENT_STOCK de la transaccion en error de dominio', async () => {
    const repo = repoOf();
    (repo.createFromCart as ReturnType<typeof vi.fn>).mockRejectedValueOnce(new AppError('INSUFFICIENT_STOCK', 'x'));
    const r = await new CreateOrderFromCart(repo, gatewayOf()).execute({ userId: 'u1' });
    expect(!r.ok && r.error.code).toBe('INSUFFICIENT_STOCK');
  });
});

describe('CancelOrder / GetOrder / UpdateOrderStatus', () => {
  it('cancela solo pedidos PENDING propios', async () => {
    expect((await new CancelOrder(repoOf(order())).execute('u1', 'o1')).ok).toBe(true);
    const paid = await new CancelOrder(repoOf(order({ status: 'PAID' }))).execute('u1', 'o1');
    expect(!paid.ok && paid.error.code).toBe('CONFLICT');
    const other = await new CancelOrder(repoOf(order())).execute('u2', 'o1');
    expect(!other.ok && other.error.code).toBe('NOT_FOUND');
  });

  it('GetOrder oculta pedidos ajenos', async () => {
    const r = await new GetOrder(repoOf(order())).execute('u2', 'o1');
    expect(!r.ok && r.error.code).toBe('NOT_FOUND');
  });

  it('admin: no permite cambiar un pedido cancelado y delega cambios validos', async () => {
    const bad = await new UpdateOrderStatus(repoOf(order({ status: 'CANCELLED' }))).execute('o1', 'PAID');
    expect(!bad.ok && bad.error.code).toBe('CONFLICT');
    const repo = repoOf(order());
    const good = await new UpdateOrderStatus(repo).execute('o1', 'PAID');
    expect(good.ok && good.value.status).toBe('PAID');
    expect(repo.updateStatus).toHaveBeenCalledWith('o1', 'PAID');
  });
});
