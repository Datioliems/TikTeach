# Đưa TikTeach lên Render (link cố định, miễn phí)

Kiến trúc khi chạy trên Render:

```
Trình duyệt ──https──▶ Render (Singapore): server Node (Express + WebSocket + giao diện React đã build)
                              │
                              ├──▶ Supabase PostgreSQL (schema tikteach, 30 bảng)  — dữ liệu
                              └──▶ Supabase Storage (bucket riêng tư)               — tệp CCCD, bằng cấp, minh chứng
```

Server trên Render không lưu gì trên ổ đĩa của nó, nên ngủ, khởi động lại hay triển khai lại đều không mất dữ liệu.

## 1. Chuẩn bị (chỉ làm một lần)

1. Code đã có trên GitHub, nhánh `feat/quy-trinh-supabase` (hoặc `main` sau khi gộp pull request).
   Nếu dùng `main`, sửa dòng `branch:` trong `render.yaml`.
2. Mở `.env` trên máy để lấy các giá trị cần dán ở bước 3:
   `DATABASE_URL` (cổng **6543**), `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`.
3. Gửi mã OTP qua email thật:
   - `SMTP_USER`: địa chỉ Gmail của TikTeach (`SMTP_USER` trong `.env`).
   - `SMTP_PASS`: mật khẩu ứng dụng Google, đang lưu ở biến môi trường máy `TikTeach_Gmail`.
     Xem bằng PowerShell: `[Environment]::GetEnvironmentVariable('TikTeach_Gmail','User')`.
   - Để trống cả hai thì web không gửi mail; mã OTP quên mật khẩu khi đó **không** hiện trên web công khai,
     nên người dùng không tự đặt lại mật khẩu được.

4. Đăng nhập bằng Google: dán `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` từ `.env`.
   Vào <https://console.cloud.google.com/apis/credentials> → mở OAuth client → **Authorized redirect URIs**, thêm:
   - `http://localhost:3000/api/auth/google/callback` (chạy trên máy)
   - `https://tikteach.onrender.com/api/auth/google/callback` (đổi đúng link Render của bạn)

   Nếu OAuth consent screen đang ở chế độ **Testing**, chỉ các Gmail trong danh sách *Test users* đăng nhập được;
   bấm **Publish app** để ai cũng đăng nhập được (chỉ xin email + tên + ảnh nên không cần Google duyệt).
   Để trống hai biến thì nút Google tự ẩn.

## 2. Tạo dịch vụ từ Blueprint

1. Vào <https://render.com> → **Sign in with GitHub**.
2. **New → Blueprint** → chọn repo `TikTeach` → Render đọc `render.yaml` ở thư mục gốc.
3. Render hỏi giá trị cho các biến đánh dấu `sync: false`: dán các giá trị ở mục 1.2 và 1.3.
   Nếu service được tạo bằng Blueprint, Render sinh `SESSION_SECRET` và `PAYMENT_WEBHOOK_SECRET`. Với service tạo thủ công, kiểm tra chúng trong mục Environment.

4. **Apply**. Lần build đầu mất khoảng 3–5 phút. Khi log hiện
   `[db] Dữ liệu: postgres · Tệp: supabase` và `TikTeach đang chạy` là xong.
5. Link web có dạng `https://tikteach.onrender.com` (hoặc `tikteach-xxxx.onrender.com` nếu tên đã có người dùng).

Mỗi lần `git push` lên nhánh đã chọn, Render tự build và triển khai lại.

### Cấu hình thanh toán phí nhận lớp

- **SePay Test mode:** tạo tài khoản mô phỏng và webhook **Tiền vào**, **JSON**, xác thực **HMAC-SHA256** tại SePay Test mode. URL là `https://tikteach.onrender.com/api/payments/sepay-test/webhook`. Trên Render, nhập số tài khoản mô phỏng ở `SEPAY_TEST_ACCOUNT_NUMBER`, cùng khóa ký ở `SEPAY_TEST_WEBHOOK_SECRET` và danh sách mã lớp kiểm thử ở `SEPAY_TEST_CLASS_CODES`. Tạo phiên từ giao diện gia sư rồi dùng đúng nội dung và số tiền hiển thị để mô phỏng giao dịch trong SePay. Chỉ sử dụng tài khoản và khóa của Test mode.

- **Mô phỏng trên Render:** đặt `PAYMENT_SANDBOX_ENABLED=true` và `PAYMENT_SANDBOX_CLASS_CODES` bằng danh sách mã lớp kiểm thử, phân tách bằng dấu phẩy. Chỉ những lớp trong danh sách mới có nút xác nhận mô phỏng. Phiên mô phỏng không trả QR ngân hàng hoặc số tài khoản nhận tiền.
- **VietQR:** cấu hình `PAYMENT_BANK_BIN`, `PAYMENT_BANK_NAME`, `PAYMENT_BANK_ACCOUNT_NUMBER`, `PAYMENT_BANK_ACCOUNT_NAME` và `PAYMENT_WEBHOOK_SECRET`. Kênh đối soát phải gọi `POST /api/payments/webhook` với chữ ký HMAC-SHA256 trên nội dung gốc trong header `x-tikteach-signature`, cùng mã giao dịch, mã phiên hoặc nội dung chuyển khoản, trạng thái và số tiền. Xác minh kết quả đối soát trước khi mở kênh cho người dùng.

## 3. Giữ web và Supabase luôn "thức"

| Vấn đề | Cách xử lý |
|---|---|
| Render gói miễn phí **ngủ sau 15 phút** không có truy cập; lần mở sau chờ ~1 phút | Trước buổi demo mở web trước vài phút |
| Supabase gói miễn phí **tạm dừng project sau ~7 ngày** không hoạt động | Server tự truy vấn nhẹ 6 giờ/lần khi đang chạy; workflow GitHub bên dưới đánh thức server mỗi ngày |

Bật workflow đánh thức hằng ngày (`.github/workflows/keepalive.yml`):

1. GitHub repo → **Settings → Secrets and variables → Actions → Variables → New repository variable**.
2. Tên `TIKTEACH_URL`, giá trị là link Render (không có dấu `/` ở cuối).
3. Tab **Actions** → chọn **keepalive** → **Run workflow** để chạy thử (thấy `{"ok":true,...}` là được).

## 4. Bảo mật khi để link công khai

- `ENABLE_DEMO_TOOLS=false`: nút đổi vai trò không cần mật khẩu và "đặt lại dữ liệu" bị khóa.
- "Quên mật khẩu" không hiện mã OTP trên web công khai (chưa cấu hình gửi email). Người dùng đổi mật khẩu
  trong trang tài khoản sau khi đăng nhập.
- **Đổi mật khẩu các tài khoản demo** (đang dùng chung `TikTeach2026`): đăng nhập từng tài khoản →
  trang tài khoản → Đổi mật khẩu. Ưu tiên tài khoản quản trị `quantri@tikteach.vn`.
- Khóa `SUPABASE_SERVICE_ROLE_KEY` chỉ nằm trong biến môi trường của Render, không có trong code.

## 5. Lưu ý vận hành

- Chỉ chạy **một** server ghi vào cùng một database. Khi web trên Render đang chạy, **đừng** đồng thời chạy
  `npm run dev` trên máy với cùng `DATABASE_URL` (hai server sẽ ghi đè dữ liệu của nhau). Muốn sửa code trên máy,
  dùng database riêng hoặc tạm **Suspend** dịch vụ trên Render.
- Mỗi lần triển khai lại, Render chạy server mới trước rồi mới tắt server cũ; nên push khi không có ai đang thao tác.
- Xem log: Render → dịch vụ `tikteach` → **Logs**. Lỗi ghi database hiện dạng `[db] Ghi PostgreSQL thất bại`.
- Muốn dùng tên miền riêng: Render → **Settings → Custom Domains** (miễn phí, cần quyền sửa DNS của tên miền).
- Cần chạy liên tục không ngủ: đổi `plan: free` thành `starter` (~7 USD/tháng), hoặc dùng tín dụng GitHub Student
  Pack ở nhà cung cấp khác (Heroku, DigitalOcean).
