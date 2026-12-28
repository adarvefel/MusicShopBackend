// API publica del modulo orders + composition root.
import { prisma } from '@/shared/db/prisma';
import * as uc from './application/use-cases';
import { CartModuleGateway } from './infrastructure/cart-gateway';
import { NotificationsModuleNotifier } from './infrastructure/notifications-gateway';
import { PrismaOrderRepository } from './infrastructure/prisma-order-repository';

export type { Order, OrderStatus } from './domain/entities';
export { createOrderSchema, toOrderDto, updateStatusSchema } from './presentation/schemas';

let cached: ReturnType<typeof build> | undefined;

function build() {
  const repo = new PrismaOrderRepository(prisma);
  const notifier = new NotificationsModuleNotifier();
  return {
    listUserOrders: new uc.ListUserOrders(repo),
    getOrder: new uc.GetOrder(repo),
    createOrder: new uc.CreateOrderFromCart(repo, new CartModuleGateway(), notifier),
    cancelOrder: new uc.CancelOrder(repo, notifier),
    listAllOrders: new uc.ListAllOrders(repo),
    updateOrderStatus: new uc.UpdateOrderStatus(repo, notifier),
  };
}

export function getOrders() {
  return (cached ??= build());
}
