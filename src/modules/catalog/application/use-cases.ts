import { AppError } from '@/shared/errors';
import { err, ok, type Result } from '@/shared/result';
import type { CatalogRepository } from '../domain/catalog-repository';
import type { Category, Page, Product, ProductImage, ProductInput, ProductQuery } from '../domain/entities';

const notFound = (what: string) => err(new AppError('NOT_FOUND', `${what} not found`));

export const slugify = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

// ---- lectura
export class ListProducts {
  constructor(private readonly repo: CatalogRepository) {}
  async execute(query: ProductQuery): Promise<Result<Page<Product>>> {
    return ok(await this.repo.findProducts(query));
  }
}

export class GetProduct {
  constructor(private readonly repo: CatalogRepository) {}
  async execute(id: string): Promise<Result<Product>> {
    const product = await this.repo.findProductById(id);
    return product ? ok(product) : notFound('Product');
  }
}

export class GetProductsByIds {
  constructor(private readonly repo: CatalogRepository) {}
  async execute(ids: string[]): Promise<Product[]> {
    return this.repo.findProductsByIds(ids);
  }
}

export class ListCategories {
  constructor(private readonly repo: CatalogRepository) {}
  async execute(): Promise<Result<Category[]>> {
    return ok(await this.repo.findCategories());
  }
}

// ---- administracion de productos
export class CreateProduct {
  constructor(private readonly repo: CatalogRepository) {}
  async execute(input: ProductInput): Promise<Result<Product>> {
    if (!(await this.repo.findCategoryById(input.categoryId))) return notFound('Category');
    return ok(await this.repo.createProduct(input));
  }
}

export class UpdateProduct {
  constructor(private readonly repo: CatalogRepository) {}
  async execute(id: string, input: Partial<ProductInput>): Promise<Result<Product>> {
    if (input.categoryId && !(await this.repo.findCategoryById(input.categoryId))) return notFound('Category');
    const p = await this.repo.updateProduct(id, input);
    return p ? ok(p) : notFound('Product');
  }
}

export class DeleteProduct {
  constructor(private readonly repo: CatalogRepository) {}
  async execute(id: string): Promise<Result<null>> {
    return (await this.repo.deleteProduct(id)) ? ok(null) : notFound('Product');
  }
}

export class AddProductImage {
  constructor(private readonly repo: CatalogRepository) {}
  async execute(productId: string, img: { url: string; storageKey: string; alt?: string | null }): Promise<Result<ProductImage>> {
    const r = await this.repo.addImage(productId, img);
    return r ? ok(r) : notFound('Product');
  }
}

export class RemoveProductImage {
  constructor(private readonly repo: CatalogRepository) {}
  async execute(productId: string, imageId: string): Promise<Result<null>> {
    return (await this.repo.removeImage(productId, imageId)) ? ok(null) : notFound('Image');
  }
}

// ---- administracion de categorias
export class CreateCategory {
  constructor(private readonly repo: CatalogRepository) {}
  async execute(input: { name: string; slug?: string; icon?: string; color?: string; photoUrl?: string }): Promise<Result<Category>> {
    const slug = slugify(input.slug ?? input.name);
    if (!slug) return err(new AppError('VALIDATION_ERROR', 'Invalid category slug'));
    return ok(
      await this.repo.createCategory({ name: input.name.trim(), slug, icon: input.icon ?? '', color: input.color ?? '', photoUrl: input.photoUrl ?? '' }),
    );
  }
}

export class UpdateCategory {
  constructor(private readonly repo: CatalogRepository) {}
  async execute(
    id: string,
    input: { name?: string; slug?: string; icon?: string; color?: string; photoUrl?: string },
  ): Promise<Result<Category>> {
    const data: { name?: string; slug?: string; icon?: string; color?: string; photoUrl?: string } = {};
    if (input.icon !== undefined) data.icon = input.icon;
    if (input.color !== undefined) data.color = input.color;
    if (input.photoUrl !== undefined) data.photoUrl = input.photoUrl;
    if (input.name) data.name = input.name.trim();
    if (input.slug) data.slug = slugify(input.slug);
    const c = await this.repo.updateCategory(id, data);
    return c ? ok(c) : notFound('Category');
  }
}

export class DeleteCategory {
  constructor(private readonly repo: CatalogRepository) {}
  async execute(id: string): Promise<Result<null>> {
    return (await this.repo.deleteCategory(id)) ? ok(null) : notFound('Category');
  }
}
