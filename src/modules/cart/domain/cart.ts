import type { Result } from '@/shared/result';

export interface CartLine {
  productId: string;
  name: string;
  imageUrl: string;
  quantity: number;
  unitPrice: number; // precio de lista
  finalUnitPrice: number; // con descuento de producto vigente
}

export interface Cart {
  id: string;
  items: CartLine[];
  subtotal: number; // sum(unitPrice * qty)
  discountTotal: number; // descuentos de producto + cupon
  couponCode?: string;
  total: number; // subtotal - discountTotal
}

export interface StoredCart {
  id: string;
  couponCode: string | null;
  items: { productId: string; quantity: number }[];
}

export interface CartRepository {
  /** Obtiene (o crea) el carrito del usuario. */
  get(userId: string): Promise<StoredCart>;
  /** Fija la cantidad absoluta; 0 elimina la linea. */
  setItemQuantity(userId: string, productId: string, quantity: number): Promise<void>;
  /** Vacia items y quita el cupon. */
  clear(userId: string): Promise<void>;
  setCoupon(userId: string, code: string | null): Promise<void>;
}

export interface CartProduct {
  id: string;
  name: string;
  imageUrl: string;
  price: number;
  finalPrice: number;
  stock: number;
}

/** Puertos hacia otros modulos (implementados en infrastructure con sus APIs publicas). */
export interface ProductGateway {
  findByIds(ids: string[]): Promise<CartProduct[]>;
}

export interface CouponGateway {
  /** subtotal = suma con descuentos de producto ya aplicados. */
  calculate(code: string, subtotal: number): Promise<Result<{ code: string; discount: number }>>;
}
