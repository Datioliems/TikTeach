/**
 * Gửi thử một email OTP để kiểm tra cấu hình Gmail.
 *   npm run mail:test              → gửi tới chính SMTP_USER
 *   npm run mail:test -- a@b.com   → gửi tới địa chỉ khác
 */
import 'dotenv/config';
import { mailEnabled, sendOtpMail } from '../server/mailer';

const to = process.argv[2] || process.env.SMTP_USER || '';
if (!mailEnabled()) {
  console.error('Chưa cấu hình: cần SMTP_USER trong .env và SMTP_PASS (hoặc biến máy TikTeach_Gmail).');
  process.exit(1);
}
sendOtpMail(to, '123456', 'verify-email').then(
  () => console.log(`Đã gửi mail thử tới ${to}. Mở hộp thư (kể cả mục Spam) để kiểm tra.`),
  (err) => {
    console.error('Gửi thất bại:', err?.message || err);
    if (/535|Username and Password/i.test(String(err?.message)))
      console.error('→ Sai địa chỉ Gmail hoặc mật khẩu ứng dụng (cần bật xác minh 2 bước để tạo mật khẩu ứng dụng).');
    process.exit(1);
  }
);
