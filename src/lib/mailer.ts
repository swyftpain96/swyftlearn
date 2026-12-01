import dns from 'node:dns';
import dnsPromises from 'node:dns/promises';
import nodemailer from 'nodemailer';

export interface EmailOptions {
  from: string;
  fromName?: string;
  to: string;
  replyTo?: string;
  subject: string;
  text: string;
}

export interface MailDeliveryResult {
  delivered: boolean;
  method: 'smtp' | 'resend' | 'direct-mx' | 'none';
  message: string;
  error?: string;
}

function stripQuotes(val: string | undefined): string | undefined {
  const trimmed = val?.trim();
  if (!trimmed) return undefined;
  return trimmed.replace(/^["']|["']$/g, '').trim() || undefined;
}

function sanitizeHeaderValue(value: string): string {
  return value.replace(/[\r\n]+/g, ' ').trim();
}

export function formatMailError(err: unknown): string {
  if (err instanceof AggregateError) {
    const nested = err.errors
      .map((inner) => formatMailError(inner))
      .filter(Boolean)
      .join('; ');
    return nested || err.message || err.name || 'Connection error';
  }
  if (err instanceof Error) {
    const rec = err as Error & { code?: string; response?: string; command?: string };
    const parts: string[] = [];
    if (rec.code && !rec.message.includes(rec.code)) parts.push(rec.code);
    if (rec.message) parts.push(rec.message);
    if (rec.response && !rec.message.includes(rec.response)) parts.push(rec.response);
    if (parts.length > 0) return parts.join(' - ');
    return rec.name || 'Unknown error';
  }
  return String(err) || 'Unknown error';
}

/**
 * Sends email via Resend API if RESEND_API_KEY is configured.
 */
async function sendViaResend(options: EmailOptions, apiKey: string): Promise<MailDeliveryResult> {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: 'SwyftPain Mentorship <onboarding@resend.dev>',
      to: [sanitizeHeaderValue(options.to)],
      reply_to: options.replyTo ? sanitizeHeaderValue(options.replyTo) : undefined,
      subject: sanitizeHeaderValue(options.subject),
      text: options.text,
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Resend API error (${res.status}): ${errText}`);
  }

  return {
    delivered: true,
    method: 'resend',
    message: 'Email delivered successfully via Resend API.',
  };
}

/**
 * Fallback direct MX delivery (best-effort when no relay is configured).
 */
async function sendDirectMx(options: EmailOptions): Promise<MailDeliveryResult | null> {
  const domain = options.to.split('@')[1];
  if (!domain) return null;

  const mxRecords = await dnsPromises.resolveMx(domain);
  mxRecords.sort((a, b) => a.priority - b.priority);
  const mxHost = mxRecords[0]?.exchange;
  if (!mxHost) return null;

  const transporter = nodemailer.createTransport({
    host: mxHost,
    port: 25,
    secure: false,
    connectionTimeout: 8000,
    greetingTimeout: 8000,
    socketTimeout: 8000,
    tls: {
      servername: mxHost,
      rejectUnauthorized: true,
    },
  });

  await transporter.sendMail({
    from: sanitizeHeaderValue(options.from),
    to: sanitizeHeaderValue(options.to),
    replyTo: options.replyTo ? sanitizeHeaderValue(options.replyTo) : undefined,
    subject: sanitizeHeaderValue(options.subject),
    text: options.text,
  });

  return {
    delivered: true,
    method: 'direct-mx',
    message: `Email accepted directly by incoming mail server (${mxHost}).`,
  };
}

/**
 * Main email dispatcher that handles Resend, SMTP (via Nodemailer), or direct MX routing.
 */
export async function sendEmail(options: EmailOptions): Promise<MailDeliveryResult> {
  // Prefer IPv4 first to avoid IPv6 egress issues in serverless environments like Vercel
  try {
    dns.setDefaultResultOrder('ipv4first');
  } catch {
    // ignore if unsupported
  }

  // 1. Try Resend if API key is provided
  const resendKey = stripQuotes(process.env.RESEND_API_KEY);
  if (resendKey) {
    try {
      return await sendViaResend(options, resendKey);
    } catch (err) {
      console.error('[Mailer] Resend attempt failed:', formatMailError(err));
    }
  }

  // 2. Try configured SMTP relay via Nodemailer
  const rawHost = stripQuotes(process.env.SMTP_HOST);
  const smtpUser = stripQuotes(process.env.SMTP_USER);
  const rawPass = stripQuotes(process.env.SMTP_PASS);
  const smtpPass = rawPass ? rawPass.replace(/\s+/g, '') : undefined;

  const smtpHost =
    rawHost || (smtpUser?.includes('@gmail.com') ? 'smtp.gmail.com' : undefined);

  if (smtpHost && smtpUser && smtpPass) {
    const rawPort = stripQuotes(process.env.SMTP_PORT);
    const parsedPort = rawPort ? parseInt(rawPort, 10) : 465;
    const port = Number.isFinite(parsedPort) && parsedPort > 0 && parsedPort < 65536 ? parsedPort : 465;

    const secureEnv = stripQuotes(process.env.SMTP_SECURE)?.toLowerCase();
    // Port 465 uses implicit TLS (secure: true); port 587 uses STARTTLS (secure: false)
    const secure = port === 465 ? true : port === 587 ? false : secureEnv === 'true';

    const safeFromName = options.fromName
      ? sanitizeHeaderValue(options.fromName).replace(/"/g, '')
      : 'SwyftPain Inquiry';

    try {
      // Explicitly resolve IPv4 if available while keeping TLS servername for certificate validation
      const transporter = nodemailer.createTransport({
        host: smtpHost,
        port,
        secure,
        requireTLS: !secure && port === 587,
        auth: {
          user: smtpUser,
          pass: smtpPass,
        },
        connectionTimeout: 12000,
        greetingTimeout: 12000,
        socketTimeout: 15000,
        tls: {
          servername: smtpHost,
        },
      });

      await transporter.sendMail({
        from: `"${safeFromName}" <${smtpUser}>`,
        to: sanitizeHeaderValue(options.to),
        replyTo: options.replyTo ? sanitizeHeaderValue(options.replyTo) : undefined,
        subject: sanitizeHeaderValue(options.subject),
        text: options.text,
      });

      return {
        delivered: true,
        method: 'smtp',
        message: 'Email delivered successfully via SMTP server.',
      };
    } catch (err) {
      const errorMsg = formatMailError(err);
      console.error('[Mailer] Configured SMTP relay failed:', errorMsg);
      throw new Error(`SMTP relay error: ${errorMsg}`);
    }
  }

  // 3. Fallback: Try direct MX lookup and delivery
  try {
    const mxResult = await sendDirectMx(options);
    if (mxResult) return mxResult;
  } catch (err) {
    console.warn(`[Mailer] Direct MX delivery attempt failed (${formatMailError(err)}).`);
  }

  return {
    delivered: false,
    method: 'none',
    message: 'Email delivery credentials not configured.',
    error:
      'Missing email credentials. Please configure SMTP_USER and SMTP_PASS (or RESEND_API_KEY) in environment variables.',
  };
}
