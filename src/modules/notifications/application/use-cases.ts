import { AppError } from '@/shared/errors';
import { err, ok, type Result } from '@/shared/result';
import type { EmailSender, OrderMailData, Recipient } from '../domain/email';
import { customEmail, orderCreatedEmail, orderStatusEmail } from '../domain/templates';

/** Envio manual (admin): propaga el fallo del proveedor para que el admin lo vea. */
export class SendCustomEmail {
  constructor(private readonly sender: EmailSender) {}

  async execute(input: { to: string; subject: string; message: string }): Promise<Result<{ provider: string }>> {
    try {
      await this.sender.send({ to: input.to, ...customEmail(input.subject, input.message) });
      return ok({ provider: this.sender.provider });
    } catch (e) {
      console.error('[notifications] fallo al enviar correo', e);
      return err(new AppError('INTERNAL_ERROR', 'No se pudo enviar el correo. Revisa la configuración del proveedor.'));
    }
  }
}

/**
 * Notificaciones automaticas de pedidos: BEST-EFFORT. Un fallo de correo nunca debe romper
 * la creacion ni el cambio de estado de un pedido, asi que aqui se registra y se traga el error.
 */
export class NotifyOrder {
  constructor(
    private readonly sender: EmailSender,
    private readonly whatsappUrlFor: (order: OrderMailData) => string | undefined = () => undefined,
  ) {}

  async created(order: OrderMailData, to: Recipient): Promise<void> {
    await this.safe(() => this.sender.send({ to: to.email, ...orderCreatedEmail(order, to, this.whatsappUrlFor(order)) }));
  }

  async statusChanged(order: OrderMailData, to: Recipient): Promise<void> {
    await this.safe(() => this.sender.send({ to: to.email, ...orderStatusEmail(order, to) }));
  }

  private async safe(fn: () => Promise<void>): Promise<void> {
    try {
      await fn();
    } catch (e) {
      console.error('[notifications] no se pudo enviar la notificacion del pedido', e);
    }
  }
}
