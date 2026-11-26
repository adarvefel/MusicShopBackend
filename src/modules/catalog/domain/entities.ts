export interface Category {
  id: string;
  name: string;
  slug: string;
}

export interface ProductImage {
  id: string;
  url: string;
  storageKey: string;
  alt: string | null;
  position: number;
}

export interface Product {
  id: string;
  name: string;
  description: string;
  price: number;
  /** Precio con descuento vigente (calculado en servidor). */
  finalPrice: number;
  /** Descuento EFECTIVO ahora (0 si la ventana de fechas no esta activa). */
  discountPercent: number;
  discountStartsAt: Date | null;
  discountEndsAt: Date | null;
  stock: number;
  images: ProductImage[];
  /** Imagen principal (primera por posicion) o '' si no hay. */
  imageUrl: string;
  category: Category;
}

export type ProductSort = 'name' | 'price_asc' | 'price_desc' | 'newest';

export interface ProductQuery {
  search?: string;
  category?: string; // slug o id
  minPrice?: number; // sobre el precio de lista (price)
  maxPrice?: number;
  onSale?: boolean;
  sort?: ProductSort;
  page: number;
  pageSize: number;
}

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface ProductInput {
  name: string;
  description: string;
  price: number;
  stock: number;
  categoryId: string;
  discountPercent: number;
  discountStartsAt: Date | null;
  discountEndsAt: Date | null;
}
