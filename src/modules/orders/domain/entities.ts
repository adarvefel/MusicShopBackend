export type OrderStatus = 'PENDING' | 'PAID' | 'SHIPPED' | 'CANCELLED';

export interface OrderItem {
  productId: string;
  name: string;
  quantity: number;
  unitPrice: number;
  finalUnitPrice: number;
}

export interface Order {
  id: string;
  userId: string;
  status: OrderStatus;
  subtotal: number;
  discountTotal: number;
  couponCode: string | null;
  total: number;
  shippingAddress: string | null;
  createdAt: Date;
  items: OrderItem[];
}

export interface NewOrder {
  userId: string;
  shippingAddress: string | null;
  items: OrderItem[];
  subtotal: number;
  discountTotal: number;
  couponCode: string | null;
  total: number;
}

/** Carrito ya valorado por el servidor (proviene del modulo cart). */
export interface PricedCart {
  items: OrderItem[];
  subtotal: number;
  discountTotal: number;
  couponCode: string | null;
  total: number;
}
