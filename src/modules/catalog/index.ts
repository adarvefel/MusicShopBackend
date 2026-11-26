// API publica del modulo catalog + composition root.
import { prisma } from '@/shared/db/prisma';
import * as uc from './application/use-cases';
import { PrismaCatalogRepository } from './infrastructure/prisma-catalog-repository';

export type { Category, Page, Product, ProductImage, ProductQuery } from './domain/entities';
export {
  createCategorySchema,
  createProductSchema,
  listProductsSchema,
  registerImageSchema,
  toPageDto,
  toProductDto,
  updateCategorySchema,
  updateProductSchema,
} from './presentation/schemas';

let cached: ReturnType<typeof build> | undefined;

function build() {
  const repo = new PrismaCatalogRepository(prisma);
  return {
    listProducts: new uc.ListProducts(repo),
    getProduct: new uc.GetProduct(repo),
    getProductsByIds: new uc.GetProductsByIds(repo),
    listCategories: new uc.ListCategories(repo),
    createProduct: new uc.CreateProduct(repo),
    updateProduct: new uc.UpdateProduct(repo),
    deleteProduct: new uc.DeleteProduct(repo),
    addProductImage: new uc.AddProductImage(repo),
    removeProductImage: new uc.RemoveProductImage(repo),
    createCategory: new uc.CreateCategory(repo),
    updateCategory: new uc.UpdateCategory(repo),
    deleteCategory: new uc.DeleteCategory(repo),
  };
}

export function getCatalog() {
  return (cached ??= build());
}
