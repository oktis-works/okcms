import { logger } from '../utils/logger';
import { isProduction, mailTransport } from '../config';
import { renderTemplate } from '../email-templates/render';
import { tracedFetch, withSpan } from '../tracing';

export interface MailMessage {
  to: string;
  subject: string;
  html?: string;
  text?: string;
  templateName?: string;
  templateData?: Record<string, unknown>;
}

/**
 * Send an email through Resend's HTTP API when a provider is configured.
 *
 * Development (or `MAIL_TRANSPORT=log`) logs the message so flows like password
 * reset can be tested without an account. Production requires a provider; a
 * missing key is treated as an error instead of silently dropping mail.
 */
export async function sendMail(message: MailMessage): Promise<boolean> {
  return withSpan(
    'mail.send',
    { attributes: { 'okcms.mail.transport': mailTransport() } },
    async () => sendMailInternal(message)
  );
}

async function sendMailInternal(message: MailMessage): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.MAIL_FROM || 'OkCMS <no-reply@okcms.local>';

  let html = message.html;
  if (message.templateName && message.templateData) {
    html = renderTemplate(message.templateName, message.templateData);
  }

  const text = message.text ?? html?.replace(/<[^>]+>/g, ' ').slice(0, 500);

  if (mailTransport() === 'log' || !apiKey) {
    const data = { to: message.to, subject: message.subject, text };

    if (isProduction()) {
      logger.error(
        'mail.transport',
        'No mail provider configured (RESEND_API_KEY); e-mail was not delivered',
        undefined,
        data
      );
    } else {
      logger.info('mail.log', 'Mail transport is "log", message not sent', data);
    }

    return false;
  }

  try {
    const response = await tracedFetch(
      'https://api.resend.com/emails',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from,
          to: [message.to],
          subject: message.subject,
          html: message.html,
          text: message.text,
        }),
        signal: AbortSignal.timeout(15000),
      },
      { system: 'mail', operation: 'send', propagate: false }
    );

    if (!response.ok) {
      const body = await response.text();
      logger.error('mail.failed', 'Mail provider rejected the message', new Error(body), {
        to: message.to,
        status: response.status,
      });
      return false;
    }

    logger.info('mail.sent', 'Email sent', { to: message.to, subject: message.subject });
    return true;
  } catch (error) {
    logger.error('mail.error', 'Failed to send email', error as Error, { to: message.to });
    return false;
  }
}

export async function sendPasswordResetEmail(to: string, resetUrl: string): Promise<boolean> {
  return sendMail({
    to,
    subject: 'Password reset — OkCMS',
    templateName: 'password-reset',
    templateData: {
      resetUrl,
      siteName: process.env.APP_NAME || 'OkCMS',
      siteUrl: process.env.APP_URL || 'http://localhost:3000',
      lang: 'en',
      ttlMinutes: 60,
    },
    text: `You requested a password reset. Acesse: ${resetUrl} (valid for 60 minutes). If this was not you, ignore this email.`,
  });
}
