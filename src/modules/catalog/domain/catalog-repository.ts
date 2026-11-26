import type { Category, Page, Product, ProductImage, ProductInput, ProductQuery } from './entities';

export interface CatalogRepository {
  findProducts(query: ProductQuery): Promise<Page<Product>>;
  findProductById(id: string): Promise<Product | null>;
  findProductsByIds(ids: string[]): Promise<Product[]>;
  createProduct(data: ProductInput): Promise<Product>;
  updateProduct(id: string, data: Partial<ProductInput>): Promise<Product | null>;
  /** Lanza CONFLICT si el producto tiene pedidos. Devuelve false si no existe. */
  deleteProduct(id: string): Promise<boolean>;

  addImage(productId: string, img: { url: string; storageKey: string; alt?: string | null }): Promise<ProductImage | null>;
  removeImage(productId: string, imageId: string): Promise<boolean>;

  findCategories(): Promise<Category[]>;
  findCategoryById(id: string): Promise<Category | null>;
  createCategory(data: { name: string; slug: string }): Promise<Category>;
  updateCategory(id: string, data: Partial<{ name: string; slug: string }>): Promise<Category | null>;
  /** Lanza CONFLICT si tiene productos. Devuelve false si no existe. */
  deleteCategory(id: string): Promise<boolean>;
}
