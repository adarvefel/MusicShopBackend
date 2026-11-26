import { z } from 'zod';

export const addItemSchema = z.object({
  productId: z.string().min(1),
  quantity: z.number().int().min(1).max(1000),
});

export const setQuantitySchema = z.object({ quantity: z.number().int().min(0).max(1000) });

export const applyCouponSchema = z.object({ code: z.string().trim().min(1).max(50) });
