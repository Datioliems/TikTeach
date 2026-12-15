/**
 * Gửi mã OTP qua email (SMTP). Mặc định dùng Gmail + "mật khẩu ứng dụng" của Google.
 *
 * Biến môi trường:
 *   SMTP_USER   địa chỉ Gmail gửi đi (bắt buộc để bật gửi mail)
 *   SMTP_PASS   mật khẩu ứng dụng 16 ký tự; nếu trống thì đọc biến TikTeach_Gmail của máy
 *   SMTP_HOST   mặc định smtp.gmail.com
 *   SMTP_PORT   mặc định 465 (SSL)
 *   RESEND_API_KEY   khóa gửi email qua HTTPS, dùng trên Render
 *   MAIL_FROM   địa chỉ gửi thuộc miền đã xác minh khi dùng Resend
 *
 * Khi chưa cấu hình: không gửi gì, server trả mã OTP về giao diện (hộp thư giả lập) như trước.
 */
import nodemailer, { type Transporter } from 'nodemailer';

const pass = () => (process.env.SMTP_PASS || process.env.TikTeach_Gmail || '').replace(/\s+/g, '');
const user = () => (process.env.SMTP_USER || '').trim();

const resendKey = () => (process.env.RESEND_API_KEY || '').trim();
const mailFrom = () => (process.env.MAIL_FROM || '').trim();

export function mailEnabled(): boolean {
  return Boolean(resendKey() && mailFrom()) || (process.env.RENDER !== 'true' && !resendKey() && Boolean(user() && pass()));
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

export async function sendOtpMail(
  to: string,
  code: string,
  purpose: keyof typeof PURPOSE_TEXT,
  ttlMinutes = 15
): Promise<void> {
  const t = PURPOSE_TEXT[purpose];
  const note = `Mã có hiệu lực ${ttlMinutes} phút. Nếu không phải bạn yêu cầu, hãy bỏ qua email này.`;
  const message = {
    from: process.env.MAIL_FROM || `TikTeach <${user()}>`,
    to,
    subject: t.subject,
    text: `${t.lead}\n\n${code}\n\n${note}\n\n— TikTeach`,
    html: `<div style="font-family:Arial,sans-serif;font-size:15px;color:#1f2937">
<p>${t.lead}</p>
<p style="font-size:28px;font-weight:700;letter-spacing:6px;margin:16px 0">${code}</p>
<p style="color:#6b7280">${note}</p>
<p>— TikTeach</p></div>`,
  };
  if (resendKey() && mailFrom()) {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${resendKey()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(message),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) throw Object.assign(new Error('Resend rejected email'), { code: `RESEND_HTTP_${response.status}` });
    return;
  }
  await getTransporter().sendMail(message);
}

/** Gửi nền, không chặn response; lỗi chỉ ghi log (không lộ mã ra log). */
export function sendOtpMailInBackground(
  to: string,
  code: string,
  purpose: keyof typeof PURPOSE_TEXT
): void {
  if (!mailEnabled()) return;
  sendOtpMail(to, code, purpose).then(
    () => console.log(`[mail] Đã gửi OTP ${purpose} tới ${to.replace(/^(.).*@/, '$1***@')}`),
    (err) => console.error(`[mail] Gửi OTP ${purpose} thất bại:`, err?.code || err?.name || "UnknownError")
  );
}
