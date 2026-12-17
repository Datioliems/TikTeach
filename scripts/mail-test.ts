/**
 * Gửi thử một email OTP để kiểm tra cấu hình gửi email.
 *   npm run mail:test              → gửi tới địa chỉ người gửi đã cấu hình
 *   npm run mail:test -- a@b.com   → gửi tới địa chỉ khác
 */
import 'dotenv/config';
import { mailEnabled, sendOtpMail } from '../server/mailer';

const to = process.argv[2] || process.env.ZOHO_MAIL_FROM || process.env.BREVO_SENDER_EMAIL || process.env.SMTP_USER || '';
if (!mailEnabled()) {
  console.error('Chưa cấu hình dịch vụ gửi email. Kiểm tra các biến trong .env.example.');
  process.exit(1);
}
if (!to) {
  console.error('Nhập địa chỉ người nhận với npm run mail:test -- email.');
  process.exit(1);
}
sendOtpMail(to, '123456', 'verify-email').then(
  () => console.log(`Dịch vụ đã tiếp nhận thư thử tới ${to}. Mở hộp thư (kể cả mục Spam) để kiểm tra.`),
  (err) => {
    console.error('Gửi thất bại:', err?.message || err);
    if (/535|Username and Password/i.test(String(err?.message)))
      console.error('→ Sai địa chỉ Gmail hoặc mật khẩu ứng dụng (cần bật xác minh 2 bước để tạo mật khẩu ứng dụng).');
    process.exit(1);
  }
);
