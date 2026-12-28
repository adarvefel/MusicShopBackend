import type { EmailMessage, EmailSender } from '../domain/email';

/** Modo desarrollo (sin credenciales de Brevo): no envia nada, muestra el correo en la consola del servidor. */
export class ConsoleEmailSender implements EmailSender {
  readonly provider = 'console';

  async send(m: EmailMessage): Promise<void> {
    console.log(`[notifications:console] Para: ${m.to}\n  Asunto: ${m.subject}\n  ${m.text.split('\n').join('\n  ')}`);
  }
}
