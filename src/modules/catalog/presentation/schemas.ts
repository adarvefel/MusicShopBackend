import { z } from 'zod';
import type { Category, Page, Product } from '../domain/entities';

export const listProductsSchema = z.object({
  search: z.string().trim().min(1).optional(),
  category: z.string().trim().min(1).optional(),
  minPrice: z.coerce.number().min(0).optional(),
  maxPrice: z.coerce.number().min(0).optional(),
  onSale: z
    .enum(['true', 'false', '1', '0'])
    .transform((v) => v === 'true' || v === '1')
    .optional(),
  sort: z.enum(['name', 'price_asc', 'price_desc', 'newest']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(12),
});

const productFields = {
  name: z.string().trim().min(1).max(200),
  description: z.string().trim().max(5000),
  price: z.number().min(0),
  stock: z.number().int().min(0),
  categoryId: z.string().min(1),
  discountPercent: z.number().int().min(0).max(100),
  discountStartsAt: z.coerce.date().nullable(),
  discountEndsAt: z.coerce.date().nullable(),
};

export const createProductSchema = z.object({
  ...productFields,
  discountPercent: productFields.discountPercent.default(0),
  discountStartsAt: productFields.discountStartsAt.default(null),
  discountEndsAt: productFields.discountEndsAt.default(null),
});
export const updateProductSchema = z.object(productFields).partial();

export const registerImageSchema = z.object({
  storageKey: z.string().min(1).max(500),
  url: z.string().url().max(2000),
  alt: z.string().max(300).optional(),
});

export const createCategorySchema = z.object({
  name: z.string().trim().min(1).max(100),
  slug: z.string().trim().min(1).max(100).optional(),
  // Un dibujo incluido, o la URL http(s) de una imagen subida por el admin.
  icon: z
    .union([z.enum(['', 'vinyl', 'guitar', 'drum', 'keyboard', 'headphones', 'mic', 'amp']), z.string().max(2000).url().regex(/^https?:\/\//)])
    .optional(),
  color: z.string().regex(/^(#[0-9a-fA-F]{6})?$/).optional(),
  // Foto de fondo subida por el admin; '' = que el front la adivine por el nombre/slug.
  photoUrl: z.union([z.literal(''), z.string().max(2000).url().regex(/^https?:\/\//)]).optional(),
});
export const updateCategorySchema = createCategorySchema.partial();

export const toProductDto = (p: Product) => ({
  id: p.id,
  name: p.name,
  description: p.description,
  price: p.price,
  finalPrice: p.finalPrice,
  discountPercent: p.discountPercent,
  discountStartsAt: p.discountStartsAt?.toISOString() ?? null,
  discountEndsAt: p.discountEndsAt?.toISOString() ?? null,
  stock: p.stock,
  images: p.images.map(({ id, url, storageKey, position }) => ({ id, url, storageKey, position })),
  imageUrl: p.imageUrl,
  category: p.category,
  createdAt: p.createdAt.toISOString(),
  updatedAt: p.updatedAt.toISOString(),
});

export const toPageDto = (p: Page<Product>) => ({ ...p, items: p.items.map(toProductDto) });
export type CategoryDto = Category;
