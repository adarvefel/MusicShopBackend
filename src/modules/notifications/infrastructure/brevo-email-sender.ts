import type { EmailMessage, EmailSender } from '../domain/email';

/**
 * Brevo (antes Sendinblue), API de correo transaccional: https://developers.brevo.com/reference/sendtransacemail
 * Se usa fetch directo (sin SDK). El remitente debe estar verificado en Brevo.
 */
export class BrevoEmailSender implements EmailSender {
  readonly provider = 'brevo';

  constructor(
    private readonly apiKey: string,
    private readonly fromEmail: string,
    private readonly fromName: string,
    private readonly fetchFn: typeof fetch = fetch,
  ) {}

  async send(m: EmailMessage): Promise<void> {
    const res = await this.fetchFn('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { 'api-key': this.apiKey, 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({
        sender: { name: this.fromName, email: this.fromEmail },
        to: [{ email: m.to }],
        subject: m.subject,
        textContent: m.text,
        ...(m.html ? { htmlContent: m.html } : {}),
      }),
    });
    if (!res.ok) throw new Error(`Brevo respondio ${res.status}: ${(await res.text()).slice(0, 300)}`);
  }
}
