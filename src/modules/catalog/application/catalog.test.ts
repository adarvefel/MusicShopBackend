import { describe, expect, it } from 'vitest';
import { CreateCategory, CreateProduct, GetProduct, ListProducts, slugify } from './use-cases';
import { computeFinalPrice, effectiveDiscountPercent } from '../domain/pricing';
import type { CatalogRepository } from '../domain/catalog-repository';
import type { Product } from '../domain/entities';

const cat = { id: 'c1', name: 'Guitarras', slug: 'guitarras', icon: '', color: '', photoUrl: '' };
const prod: Product = {
  id: 'p1', name: 'Strat', description: 'd', price: 1, finalPrice: 1, discountPercent: 0,
  discountStartsAt: null, discountEndsAt: null, stock: 1, images: [], imageUrl: '', category: cat,
  createdAt: new Date('2026-01-01T00:00:00Z'), updatedAt: new Date('2026-01-02T00:00:00Z'),
};

const repo = {
  findProducts: async (q: { page: number; pageSize: number }) => ({ items: [prod], total: 1, page: q.page, pageSize: q.pageSize }),
  findProductById: async (id: string) => (id === 'p1' ? prod : null),
  findCategoryById: async (id: string) => (id === 'c1' ? cat : null),
  createProduct: async () => prod,
  createCategory: async (d: { name: string; slug: string }) => ({ id: 'c2', ...d }),
} as unknown as CatalogRepository;

describe('pricing', () => {
  const now = new Date('2026-06-15T12:00:00Z');
  const base = { discountPercent: 20, discountStartsAt: null, discountEndsAt: null };
  it('aplica descuento sin ventana y calcula finalPrice', () => {
    expect(effectiveDiscountPercent(base, now)).toBe(20);
    expect(computeFinalPrice(849.99, 20)).toBe(679.99);
  });
  it('respeta la ventana de fechas', () => {
    expect(effectiveDiscountPercent({ ...base, discountStartsAt: new Date('2026-07-01') }, now)).toBe(0);
    expect(effectiveDiscountPercent({ ...base, discountEndsAt: new Date('2026-06-01') }, now)).toBe(0);
    expect(effectiveDiscountPercent({ ...base, discountStartsAt: new Date('2026-06-01'), discountEndsAt: new Date('2026-07-01') }, now)).toBe(20);
  });
  it('0% o negativo no descuenta', () => {
    expect(effectiveDiscountPercent({ ...base, discountPercent: 0 }, now)).toBe(0);
  });
});

describe('catalog use cases', () => {
  it('lista productos paginados', async () => {
    const r = await new ListProducts(repo).execute({ page: 2, pageSize: 5 });
    expect(r.ok && r.value).toMatchObject({ total: 1, page: 2, pageSize: 5 });
  });
  it('GetProduct devuelve NOT_FOUND', async () => {
    const r = await new GetProduct(repo).execute('zzz');
    expect(!r.ok && r.error.code).toBe('NOT_FOUND');
  });
  it('CreateProduct valida que la categoria exista', async () => {
    const input = { name: 'x', description: '', price: 1, stock: 1, categoryId: 'nope', discountPercent: 0, discountStartsAt: null, discountEndsAt: null };
    expect(!(await new CreateProduct(repo).execute(input)).ok).toBe(true);
    expect((await new CreateProduct(repo).execute({ ...input, categoryId: 'c1' })).ok).toBe(true);
  });
  it('CreateCategory genera slug', async () => {
    expect(slugify('Percusión & Más')).toBe('percusion-mas');
    const r = await new CreateCategory(repo).execute({ name: 'Vientos Madera' });
    expect(r.ok && r.value.slug).toBe('vientos-madera');
  });
});
