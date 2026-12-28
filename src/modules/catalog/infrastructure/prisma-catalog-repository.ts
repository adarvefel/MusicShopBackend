import type { Prisma, PrismaClient } from '@prisma/client';
import { isPrismaError } from '@/shared/db/errors';
import { AppError } from '@/shared/errors';
import type { CatalogRepository } from '../domain/catalog-repository';
import type { Category, Page, Product, ProductImage, ProductInput, ProductQuery } from '../domain/entities';
import { computeFinalPrice, effectiveDiscountPercent } from '../domain/pricing';

const include = {
  category: true,
  images: { orderBy: { position: 'asc' } },
} satisfies Prisma.ProductInclude;
type Row = Prisma.ProductGetPayload<{ include: typeof include }>;

const toImage = (i: Row['images'][number]): ProductImage => ({
  id: i.id,
  url: i.url,
  storageKey: i.storageKey,
  alt: i.alt,
  position: i.position,
});

const toProduct = (r: Row, now = new Date()): Product => {
  const percent = effectiveDiscountPercent(r, now);
  const images = r.images.map(toImage);
  return {
    id: r.id,
    name: r.name,
    description: r.description,
    price: r.price,
    finalPrice: computeFinalPrice(r.price, percent),
    discountPercent: percent,
    discountStartsAt: r.discountStartsAt,
    discountEndsAt: r.discountEndsAt,
    stock: r.stock,
    images,
    imageUrl: images[0]?.url ?? '',
    category: { id: r.category.id, name: r.category.name, slug: r.category.slug, icon: r.category.icon, color: r.category.color, photoUrl: r.category.photoUrl },
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
  };
};

const ORDER: Record<string, Prisma.ProductOrderByWithRelationInput> = {
  name: { name: 'asc' },
  price_asc: { price: 'asc' },
  price_desc: { price: 'desc' },
  newest: { createdAt: 'desc' },
};

export class PrismaCatalogRepository implements CatalogRepository {
  constructor(private readonly db: PrismaClient) {}

  async findProducts(q: ProductQuery): Promise<Page<Product>> {
    const now = new Date();
    const and: Prisma.ProductWhereInput[] = [];
    if (q.search) and.push({ OR: [{ name: { contains: q.search } }, { description: { contains: q.search } }] });
    if (q.category) and.push({ category: { OR: [{ slug: q.category }, { id: q.category }] } });
    if (q.minPrice !== undefined) and.push({ price: { gte: q.minPrice } });
    if (q.maxPrice !== undefined) and.push({ price: { lte: q.maxPrice } });
    if (q.onSale) {
      and.push(
        { discountPercent: { gt: 0 } },
        { OR: [{ discountStartsAt: null }, { discountStartsAt: { lte: now } }] },
        { OR: [{ discountEndsAt: null }, { discountEndsAt: { gte: now } }] },
      );
    }
    const where: Prisma.ProductWhereInput = and.length ? { AND: and } : {};
    const [rows, total] = await Promise.all([
      this.db.product.findMany({
        where,
        include,
        orderBy: ORDER[q.sort ?? 'name'],
        skip: (q.page - 1) * q.pageSize,
        take: q.pageSize,
      }),
      this.db.product.count({ where }),
    ]);
    return { items: rows.map((r) => toProduct(r, now)), total, page: q.page, pageSize: q.pageSize };
  }

  async findProductById(id: string): Promise<Product | null> {
    const r = await this.db.product.findUnique({ where: { id }, include });
    return r ? toProduct(r) : null;
  }

  async findProductsByIds(ids: string[]): Promise<Product[]> {
    const rows = await this.db.product.findMany({ where: { id: { in: ids } }, include });
    return rows.map((r) => toProduct(r));
  }

  async createProduct(data: ProductInput): Promise<Product> {
    return toProduct(await this.db.product.create({ data, include }));
  }

  async updateProduct(id: string, data: Partial<ProductInput>): Promise<Product | null> {
    try {
      return toProduct(await this.db.product.update({ where: { id }, data, include }));
    } catch (e) {
      if (isPrismaError(e, 'P2025')) return null;
      throw e;
    }
  }

  async deleteProduct(id: string): Promise<boolean> {
    if (!(await this.db.product.findUnique({ where: { id }, select: { id: true } }))) return false;
    if ((await this.db.orderItem.count({ where: { productId: id } })) > 0) {
      throw new AppError('CONFLICT', 'Product has orders and cannot be deleted');
    }
    await this.db.product.delete({ where: { id } });
    return true;
  }

  async addImage(productId: string, img: { url: string; storageKey: string; alt?: string | null }) {
    if (!(await this.db.product.findUnique({ where: { id: productId }, select: { id: true } }))) return null;
    const last = await this.db.productImage.aggregate({ where: { productId }, _max: { position: true } });
    const created = await this.db.productImage.create({
      data: { productId, url: img.url, storageKey: img.storageKey, alt: img.alt ?? null, position: (last._max.position ?? -1) + 1 },
    });
    return toImage(created);
  }

  async removeImage(productId: string, imageId: string): Promise<boolean> {
    const res = await this.db.productImage.deleteMany({ where: { id: imageId, productId } });
    return res.count > 0;
  }

  findCategories(): Promise<Category[]> {
    return this.db.category.findMany({ select: { id: true, name: true, slug: true, icon: true, color: true, photoUrl: true }, orderBy: { name: 'asc' } });
  }

  findCategoryById(id: string): Promise<Category | null> {
    return this.db.category.findUnique({ where: { id }, select: { id: true, name: true, slug: true, icon: true, color: true, photoUrl: true } });
  }

  async createCategory(data: Omit<Category, 'id'>): Promise<Category> {
    try {
      return await this.db.category.create({ data, select: { id: true, name: true, slug: true, icon: true, color: true, photoUrl: true } });
    } catch (e) {
      if (isPrismaError(e, 'P2002')) throw new AppError('CONFLICT', 'Category name or slug already exists');
      throw e;
    }
  }

  async updateCategory(id: string, data: Partial<Omit<Category, 'id'>>): Promise<Category | null> {
    try {
      return await this.db.category.update({ where: { id }, data, select: { id: true, name: true, slug: true, icon: true, color: true, photoUrl: true } });
    } catch (e) {
      if (isPrismaError(e, 'P2025')) return null;
      if (isPrismaError(e, 'P2002')) throw new AppError('CONFLICT', 'Category name or slug already exists');
      throw e;
    }
  }

  async deleteCategory(id: string): Promise<boolean> {
    if (!(await this.db.category.findUnique({ where: { id }, select: { id: true } }))) return false;
    if ((await this.db.product.count({ where: { categoryId: id } })) > 0) {
      throw new AppError('CONFLICT', 'Category has products and cannot be deleted');
    }
    await this.db.category.delete({ where: { id } });
    return true;
  }
}
