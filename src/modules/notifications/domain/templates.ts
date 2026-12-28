import type { OrderMailData, Recipient } from './email';

const cop = new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', minimumFractionDigits: 0, maximumFractionDigits: 2 });
const brand = 'Riffo Music';

export const STATUS_LABEL: Record<string, string> = {
  PENDING: 'Pendiente de pago',
  PAID: 'Pago confirmado',
  SHIPPED: 'Enviado',
  CANCELLED: 'Cancelado',
};

const STATUS_TEXT: Record<string, string> = {
  PENDING: 'Recibimos tu pedido y está pendiente de pago.',
  PAID: 'Confirmamos tu pago. Estamos preparando tu pedido.',
  SHIPPED: '¡Tu pedido va en camino!',
  CANCELLED: 'Tu pedido fue cancelado. Si ya habías pagado, la tienda se pondrá en contacto contigo.',
};

/** Escapa texto de usuario antes de meterlo en HTML. */
export function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function layout(title: string, bodyHtml: string): string {
  return `<!doctype html><html><body style="margin:0;background:#f4f4f5;font-family:Arial,Helvetica,sans-serif;color:#18181b">
<table width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px">
<table width="560" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:12px;overflow:hidden">
<tr><td style="background:#09090b;padding:18px 24px;color:#1db954;font-size:20px;font-weight:bold">♪ ${brand}</td></tr>
<tr><td style="padding:24px"><h1 style="margin:0 0 12px;font-size:20px">${esc(title)}</h1>${bodyHtml}</td></tr>
<tr><td style="padding:16px 24px;background:#fafafa;color:#71717a;font-size:12px">Este correo se envió automáticamente desde ${brand}.</td></tr>
</table></td></tr></table></body></html>`;
}

function orderBlock(o: OrderMailData): { text: string; html: string } {
  const lines = o.items.map((i) => `${i.quantity} × ${i.name} — ${cop.format(i.finalUnitPrice * i.quantity)}`);
  const text = [
    ...lines.map((l) => `• ${l}`),
    ...(o.discountTotal > 0 ? [`Descuento${o.couponCode ? ` (${o.couponCode})` : ''}: -${cop.format(o.discountTotal)}`] : []),
    `Total: ${cop.format(o.total)}`,
    ...(o.shippingAddress ? [`Envío a: ${o.shippingAddress}`] : []),
  ].join('\n');
  const rows = o.items
    .map((i) => `<tr><td style="padding:6px 0;border-bottom:1px solid #e4e4e7">${i.quantity} × ${esc(i.name)}</td><td align="right" style="padding:6px 0;border-bottom:1px solid #e4e4e7">${cop.format(i.finalUnitPrice * i.quantity)}</td></tr>`)
    .join('');
  const html = `<table width="100%" cellpadding="0" cellspacing="0" style="font-size:14px">${rows}
${o.discountTotal > 0 ? `<tr><td style="padding:6px 0;color:#15803d">Descuento${o.couponCode ? ` (${esc(o.couponCode)})` : ''}</td><td align="right" style="color:#15803d">-${cop.format(o.discountTotal)}</td></tr>` : ''}
<tr><td style="padding:10px 0;font-weight:bold">Total</td><td align="right" style="font-weight:bold">${cop.format(o.total)}</td></tr></table>
${o.shippingAddress ? `<p style="font-size:14px">Envío a: ${esc(o.shippingAddress)}</p>` : ''}`;
  return { text, html };
}

export function orderCreatedEmail(o: OrderMailData, to: Recipient, whatsappUrl?: string) {
  const b = orderBlock(o);
  const subject = `Recibimos tu pedido #${o.id} · ${brand}`;
  const pay = whatsappUrl ? `Para pagar, escríbenos por WhatsApp: ${whatsappUrl}` : 'Coordina el pago con la tienda.';
  const text = `Hola ${to.name},\n\n${STATUS_TEXT.PENDING}\n\nPedido #${o.id}\n${b.text}\n\n${pay}\n\n— ${brand}`;
  const html = layout(
    `¡Gracias por tu pedido, ${to.name}!`,
    `<p style="font-size:14px">${esc(STATUS_TEXT.PENDING)} Pedido <b>#${esc(o.id)}</b>.</p>${b.html}
${whatsappUrl ? `<p style="margin:20px 0"><a href="${esc(whatsappUrl)}" style="background:#25d366;color:#000;text-decoration:none;font-weight:bold;padding:12px 22px;border-radius:999px;display:inline-block">Pagar por WhatsApp</a></p>` : '<p style="font-size:14px">Coordina el pago con la tienda.</p>'}`,
  );
  return { subject, text, html };
}

export function orderStatusEmail(o: OrderMailData, to: Recipient) {
  const label = STATUS_LABEL[o.status] ?? o.status;
  const sentence = STATUS_TEXT[o.status] ?? `El estado de tu pedido cambió a ${label}.`;
  const b = orderBlock(o);
  const subject = `Tu pedido #${o.id}: ${label} · ${brand}`;
  const text = `Hola ${to.name},\n\n${sentence}\n\nPedido #${o.id} — Estado: ${label}\n${b.text}\n\n— ${brand}`;
  const html = layout(
    `Pedido #${o.id}: ${label}`,
    `<p style="font-size:14px">Hola ${esc(to.name)}, ${esc(sentence)}</p>${b.html}`,
  );
  return { subject, text, html };
}

export function customEmail(subject: string, message: string) {
  const html = layout(subject, `<p style="font-size:14px;line-height:1.5">${esc(message).replace(/\n/g, '<br>')}</p>`);
  return { subject, text: `${message}\n\n— ${brand}`, html };
}
