import { describe, expect, it, vi } from 'vitest';
import { ok } from '@/shared/result';
import type { EmailMessage, EmailSender, OrderMailData } from '../domain/email';
import { esc, orderCreatedEmail, orderStatusEmail } from '../domain/templates';
import { BrevoEmailSender } from '../infrastructure/brevo-email-sender';
import { NotifyOrder, SendCustomEmail } from './use-cases';
import { CreateOrderFromCart, UpdateOrderStatus } from '@/modules/orders/application/use-cases';
import type { Order } from '@/modules/orders/domain/entities';

const order: OrderMailData = {
  id: 'o1',
  status: 'PENDING',
  subtotal: 100,
  discountTotal: 10,
  couponCode: 'WELCOME10',
  total: 90,
  shippingAddress: 'Calle 1',
  items: [{ name: 'Strat <b>', quantity: 2, finalUnitPrice: 50 }],
};
const to = { name: 'Ana', email: 'ana@example.com' };

const fakeSender = (fail = false) => {
  const sent: EmailMessage[] = [];
  const sender: EmailSender = {
    provider: 'fake',
    send: async (m) => {
      if (fail) throw new Error('boom');
      sent.push(m);
    },
  };
  return { sender, sent };
};

describe('plantillas', () => {
  it('escapa HTML de usuario', () => {
    expect(esc('<script>"x"&')).toBe('&lt;script&gt;&quot;x&quot;&amp;');
    expect(orderCreatedEmail(order, to).html).toContain('Strat &lt;b&gt;');
    expect(orderCreatedEmail(order, to).html).not.toContain('Strat <b>');
  });
  it('pedido creado incluye numero, total y enlace de pago', () => {
    const e = orderCreatedEmail(order, to, 'https://wa.me/57300');
    expect(e.subject).toContain('#o1');
    expect(e.text).toContain('Total:');
    expect(e.html).toContain('https://wa.me/57300');
  });
  it('cambio de estado muestra la etiqueta del estado', () => {
    expect(orderStatusEmail({ ...order, status: 'SHIPPED' }, to).subject).toContain('Enviado');
    expect(orderStatusEmail({ ...order, status: 'PAID' }, to).text).toContain('Pago confirmado');
  });
});

describe('BrevoEmailSender', () => {
  it('llama a la API de Brevo con api-key y el cuerpo esperado', async () => {
    const f = vi.fn(async () => new Response('{}', { status: 201 }));
    await new BrevoEmailSender('KEY', 'tienda@x.com', 'Riffo Music', f as unknown as typeof fetch).send({ to: 'a@b.com', subject: 'S', text: 'T', html: '<p>H</p>' });
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://api.brevo.com/v3/smtp/email');
    expect((init.headers as Record<string, string>)['api-key']).toBe('KEY');
    expect(JSON.parse(init.body as string)).toMatchObject({ sender: { email: 'tienda@x.com' }, to: [{ email: 'a@b.com' }], subject: 'S', textContent: 'T', htmlContent: '<p>H</p>' });
  });
  it('lanza si Brevo responde error', async () => {
    const f = async () => new Response('bad sender', { status: 400 });
    await expect(new BrevoEmailSender('K', 'a@b.c', 'N', f as unknown as typeof fetch).send({ to: 'a@b.com', subject: 'S', text: 'T' })).rejects.toThrow(/400/);
  });
});

describe('casos de uso', () => {
  it('SendCustomEmail envia y reporta el proveedor; devuelve error si falla', async () => {
    const good = fakeSender();
    const r = await new SendCustomEmail(good.sender).execute({ to: 'a@b.com', subject: 'Hola', message: 'Texto' });
    expect(r.ok && r.value.provider).toBe('fake');
    expect(good.sent[0].html).toContain('Texto');
    const bad = await new SendCustomEmail(fakeSender(true).sender).execute({ to: 'a@b.com', subject: 'Hola', message: 'Texto' });
    expect(bad.ok).toBe(false);
  });
  it('NotifyOrder nunca lanza aunque el proveedor falle', async () => {
    await expect(new NotifyOrder(fakeSender(true).sender).created(order, to)).resolves.toBeUndefined();
    await expect(new NotifyOrder(fakeSender(true).sender).statusChanged(order, to)).resolves.toBeUndefined();
  });
});

describe('integracion con pedidos', () => {
  const full: Order = { id: 'o1', userId: 'u1', status: 'PENDING', subtotal: 100, discountTotal: 0, couponCode: null, total: 100, shippingAddress: null, createdAt: new Date(), items: [{ productId: 'p', name: 'G', quantity: 1, unitPrice: 100, finalUnitPrice: 100 }] };
  const notifier = () => ({ created: vi.fn(async () => undefined), statusChanged: vi.fn(async () => undefined) });

  it('crear pedido notifica "creado"', async () => {
    const n = notifier();
    const repo = { createFromCart: vi.fn(async () => full) } as never;
    const carts = { getPricedCart: async () => ok({ items: full.items, subtotal: 100, discountTotal: 0, couponCode: null, total: 100 }) };
    await new CreateOrderFromCart(repo, carts, n).execute({ userId: 'u1' });
    expect(n.created).toHaveBeenCalledOnce();
  });
  it('cambiar estado notifica solo si el estado cambia', async () => {
    const n = notifier();
    const repo = { findById: vi.fn(async () => full), updateStatus: vi.fn(async (_id: string, status: string) => ({ ...full, status })) } as never;
    const uc = new UpdateOrderStatus(repo, n);
    await uc.execute('o1', 'PAID');
    expect(n.statusChanged).toHaveBeenCalledOnce();
    await uc.execute('o1', 'PENDING'); // mismo estado: no hace nada
    expect(n.statusChanged).toHaveBeenCalledOnce();
  });
});
