export interface EmailMessage {
  to: string;
  subject: string;
  /** Version en texto plano (siempre). */
  text: string;
  /** Version HTML opcional. */
  html?: string;
}

/** Puerto de envio de correo. Implementaciones: Brevo (produccion) y consola (desarrollo, sin credenciales). */
export interface EmailSender {
  readonly provider: string;
  send(message: EmailMessage): Promise<void>;
}

/** Datos minimos de un pedido para armar correos (el modulo no depende de `orders`). */
export interface OrderMailData {
  id: string;
  status: 'PENDING' | 'PAID' | 'SHIPPED' | 'CANCELLED' | string;
  subtotal: number;
  discountTotal: number;
  couponCode: string | null;
  total: number;
  shippingAddress: string | null;
  items: { name: string; quantity: number; finalUnitPrice: number }[];
}

export interface Recipient {
  name: string;
  email: string;
}
