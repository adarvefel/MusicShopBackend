import { z } from 'zod';
import type { Order } from '../domain/entities';

export const createOrderSchema = z
  .object({ shippingAddress: z.string().trim().min(1).max(500).optional() })
  .default({});

export const updateStatusSchema = z.object({ status: z.enum(['PENDING', 'PAID', 'SHIPPED', 'CANCELLED']) });

export const toOrderDto = (o: Order) => ({
  id: o.id,
  userId: o.userId,
  status: o.status,
  subtotal: o.subtotal,
  discountTotal: o.discountTotal,
  ...(o.couponCode ? { couponCode: o.couponCode } : {}),
  total: o.total,
  ...(o.shippingAddress ? { shippingAddress: o.shippingAddress } : {}),
  createdAt: o.createdAt.toISOString(),
  items: o.items,
});
