// API publica del modulo notifications + composition root (aqui se elige el proveedor de correo).
import { getConfig } from '@/shared/config';
import { NotifyOrder, SendCustomEmail } from './application/use-cases';
import { BrevoEmailSender } from './infrastructure/brevo-email-sender';
import { ConsoleEmailSender } from './infrastructure/console-email-sender';
import type { EmailSender, OrderMailData, Recipient } from './domain/email';

export type { EmailSender, OrderMailData, Recipient } from './domain/email';
export { sendEmailSchema } from './presentation/schemas';

let cached: ReturnType<typeof build> | undefined;

function build() {
  const m = getConfig().mail;
  // Con BREVO_API_KEY + MAIL_FROM_EMAIL se envia de verdad; si no, se imprime en la consola del servidor.
  const sender: EmailSender = m.brevoApiKey && m.fromEmail ? new BrevoEmailSender(m.brevoApiKey, m.fromEmail, m.fromName) : new ConsoleEmailSender();
  const whatsappUrlFor = (o: OrderMailData) => {
    const n = m.storeWhatsapp.replace(/\D/g, '');
    if (n.length < 8) return undefined;
    return `https://wa.me/${n}?text=${encodeURIComponent(`Hola Riffo Music, quiero pagar mi pedido #${o.id}.`)}`;
  };
  return {
    provider: sender.provider,
    sendCustomEmail: new SendCustomEmail(sender),
    notifyOrder: new NotifyOrder(sender, whatsappUrlFor),
  };
}

export function getNotifications() {
  return (cached ??= build());
}
