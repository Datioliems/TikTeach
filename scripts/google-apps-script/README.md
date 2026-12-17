# Cấu hình Gmail gửi OTP TikTeach

1. Mở [Apps Script](https://script.google.com/home) bằng Gmail dùng để gửi OTP. Tạo **New project**, đặt tên **TikTeach OTP Mail**, chép nội dung [Code.gs](./Code.gs) vào trình soạn thảo và lưu.
2. Tạo một khóa ký riêng gồm 32 byte ngẫu nhiên bằng lệnh bên dưới. Vào **Project Settings → Script properties**, thêm **APPS_SCRIPT_MAIL_SECRET** và dán giá trị. Giữ giá trị trong Apps Script và Render.
3. Chọn hàm **authorizeMailApp** trên thanh công cụ và bấm **Run**. Chọn tài khoản gửi và cấp quyền gửi thư. Hàm này kiểm tra hạn mức mà không gửi thư.
4. Chọn **Deploy → New deployment → Web app**. Chọn **Execute as → Me** và **Who has access → Anyone** để máy chủ Render gọi được. Script kiểm tra chữ ký trước khi gửi. Sao chép **Web app URL** kết thúc bằng **/exec**.
5. Mở **Render → TikTeach → Environment**, thêm **APPS_SCRIPT_MAIL_URL** và **APPS_SCRIPT_MAIL_SECRET** cùng lúc. Dùng đúng khóa đã lưu ở bước 2 và chọn **Save and deploy**.
6. Đăng ký một tài khoản demo bằng hộp thư thuộc quyền quản lý của nhóm và xác thực OTP. Sau đó dùng cùng tài khoản để thử **Quên mật khẩu**. Kiểm tra hai thư trong hộp thư nhận và mục **Executions** của Apps Script.

```sh
node -p "require('node:crypto').randomBytes(32).toString('hex')"
```

Gmail cá nhân có hạn mức thông thường 100 người nhận mỗi ngày qua Apps Script. Nếu danh sách quyền truy cập không có **Anyone**, kiểm tra chính sách của Google Workspace hoặc dùng Gmail cá nhân do nhóm quản lý. Sau khi chỉnh sửa **Code.gs**, cập nhật phiên bản của Web app để URL **/exec** chạy mã mới.

[Web Apps](https://developers.google.com/apps-script/guides/web) · [MailApp](https://developers.google.com/apps-script/reference/mail/mail-app) · [Hạn mức](https://developers.google.com/apps-script/guides/services/quotas) · [Biến môi trường Render](https://render.com/docs/configure-environment-variables)
