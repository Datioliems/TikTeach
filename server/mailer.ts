import { getZohoMailConfig, sendWithZoho } from './zoho-mail';
import { createHmac, randomUUID } from 'node:crypto';
import nodemailer, { type Transporter } from 'nodemailer';

const pass = () => (process.env.SMTP_PASS || process.env.TikTeach_Gmail || '').replace(/\s+/g, '');
const user = () => (process.env.SMTP_USER || '').trim();

type MailProvider =
  | { kind: 'zoho'; config: NonNullable<ReturnType<typeof getZohoMailConfig>>; from: string }
  | { kind: 'apps-script'; url: string; secret: string }
  | { kind: 'brevo'; key: string; from: string }
  | { kind: 'resend'; key: string; from: string }
  | { kind: 'smtp'; from: string };

function getMailProvider(): MailProvider | null {
  const selected = process.env.OTP_MAIL_PROVIDER?.trim().toLowerCase();
  const resendKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.MAIL_FROM?.trim();
  if (selected === 'zoho') {
    const config = getZohoMailConfig();
    return config ? { kind: 'zoho', config, from: config.from } : null;
  }
  if (selected === 'resend') {
    return resendKey && from ? { kind: 'resend', key: resendKey, from } : null;
  }
  if (selected && selected !== 'auto') return null;

  const scriptUrl = process.env.APPS_SCRIPT_MAIL_URL?.trim();
  const scriptSecret = process.env.APPS_SCRIPT_MAIL_SECRET?.trim();
  if (scriptUrl || scriptSecret) {
    return scriptUrl && scriptSecret && scriptSecret.length >= 32 &&
      /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(scriptUrl)
      ? { kind: 'apps-script', url: scriptUrl, secret: scriptSecret }
      : null;
  }

  const brevoKey = process.env.BREVO_API_KEY?.trim();
  const brevoFrom = process.env.BREVO_SENDER_EMAIL?.trim();
  if (brevoKey || brevoFrom) {
    return brevoKey && brevoFrom && /^[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+$/.test(brevoFrom)
      ? { kind: 'brevo', key: brevoKey, from: brevoFrom }
      : null;
  }

  if (resendKey) return from ? { kind: 'resend', key: resendKey, from } : null;
  if (process.env.RENDER !== 'true' && user() && pass()) {
    return { kind: 'smtp', from: from || `TikTeach <${user()}>` };
  }
  return null;
}

export function mailEnabled(): boolean {
  return getMailProvider() !== null;
}

let transporter: Transporter | null = null;
function getTransporter(): Transporter {
  if (!transporter) {
    const port = Number(process.env.SMTP_PORT || 465);
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST || 'smtp.gmail.com',
      port,
      secure: port === 465,
      auth: { user: user(), pass: pass() },
      connectionTimeout: 15_000,
      greetingTimeout: 15_000,
      socketTimeout: 20_000,
    });
  }
  return transporter;
}

const PURPOSE_TEXT = {
  'verify-email': {
    subject: 'Mã xác thực email TikTeach',
    lead: 'Bạn vừa đăng ký tài khoản TikTeach. Nhập mã dưới đây để xác thực email:',
  },
  'reset-password': {
    subject: 'Mã đặt lại mật khẩu TikTeach',
    lead: 'Có yêu cầu đặt lại mật khẩu cho tài khoản TikTeach của bạn. Mã OTP:',
  },
} as const;

async function sendWithAppsScript(
  provider: Extract<MailProvider, { kind: 'apps-script' }>,
  request: { to: string; code: string; purpose: keyof typeof PURPOSE_TEXT; ttlMinutes: number },
): Promise<void> {
  const payload = JSON.stringify({ ...request, sentAt: Date.now(), requestId: randomUUID() });
  const signature = createHmac('sha256', provider.secret).update(payload).digest('hex');
  const response = await fetch(provider.url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ payload, signature }),
    signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok) {
    const code = `APPS_SCRIPT_HTTP_${response.status}`;
    throw Object.assign(new Error(code), { code });
  }

  // Apps Script ContentService returns HTTP 200 even for a rejected request.
  const result = await response.json().catch(() => null);
  if (result?.ok === true) return;
  const codes = ['UNAUTHORIZED', 'EXPIRED', 'DUPLICATE', 'INVALID_PAYLOAD', 'NOT_CONFIGURED', 'BUSY', 'QUOTA', 'SEND_FAILED'];
  const reason = codes.includes(result?.code) ? result.code : 'INVALID_RESPONSE';
  const code = `APPS_SCRIPT_${reason}`;
  throw Object.assign(new Error(code), { code });
}

export async function sendOtpMail(
  to: string,
  code: string,
  purpose: keyof typeof PURPOSE_TEXT,
  ttlMinutes = 15
): Promise<void> {
  const provider = getMailProvider();
  if (!provider) throw new Error('OTP email is not configured');
  if (provider.kind === 'apps-script') {
    await sendWithAppsScript(provider, { to, code, purpose, ttlMinutes });
    return;
  }

  const t = PURPOSE_TEXT[purpose];
  const note = `Mã có hiệu lực ${ttlMinutes} phút. Nếu không phải bạn yêu cầu, hãy bỏ qua email này.`;
  const message = {
    from: provider.from,
    to,
    subject: t.subject,
    text: `${t.lead}\n\n${code}\n\n${note}\n\n— TikTeach`,
    html: `<div style="font-family:Arial,sans-serif;font-size:15px;color:#1f2937">
<p>${t.lead}</p>
<p style="font-size:28px;font-weight:700;letter-spacing:6px;margin:16px 0">${code}</p>
<p style="color:#6b7280">${note}</p>
<p>— TikTeach</p></div>`,
  };
  if (provider.kind === 'zoho') {
    await sendWithZoho(provider.config, message);
    return;
  }
  if (provider.kind === 'smtp') {
    await getTransporter().sendMail(message);
    return;
  }

  const isBrevo = provider.kind === 'brevo';
  const response = await fetch(isBrevo ? 'https://api.brevo.com/v3/smtp/email' : 'https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(isBrevo ? { 'api-key': provider.key } : { Authorization: `Bearer ${provider.key}` }),
    },
    body: JSON.stringify(isBrevo ? {
      sender: { name: 'TikTeach', email: provider.from },
      to: [{ email: to }],
      subject: message.subject,
      textContent: message.text,
      htmlContent: message.html,
    } : message),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) {
    const code = `${provider.kind.toUpperCase()}_HTTP_${response.status}`;
    throw Object.assign(new Error(code), { code });
  }
}

/** Gửi nền, không chặn response; lỗi chỉ ghi log (không lộ mã ra log). */
export function sendOtpMailInBackground(
  to: string,
  code: string,
  purpose: keyof typeof PURPOSE_TEXT
): void {
  const provider = getMailProvider();
  if (!provider) return;
  sendOtpMail(to, code, purpose).then(
    () => console.log(`[mail] ${provider.kind} đã tiếp nhận OTP ${purpose}`),
    (err) => console.error(`[mail] ${provider.kind} gửi OTP ${purpose} thất bại:`, err?.code || err?.name || "UnknownError")
  );
}
