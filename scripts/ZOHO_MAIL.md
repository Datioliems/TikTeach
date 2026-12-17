# Gửi OTP TikTeach từ Zoho Mail

## Cấp quyền Zoho

1. Đăng nhập Zoho Mail bằng **danielnguyensepth@zohomail.com**. Xem tên miền trên thanh địa chỉ để chọn đúng trung tâm dữ liệu. Ví dụ `mail.zoho.com` tương ứng `us`, còn `mail.zoho.eu` tương ứng `eu`.
2. Tạo ứng dụng **Self Client** trong [Zoho API Console](https://api-console.zoho.com/) của tài khoản đó. Trong tab **Generate Code**, nhập hai scope `ZohoMail.messages.CREATE,ZohoMail.accounts.READ`. Quyền đầu dùng để gửi thư, quyền sau dùng để tìm mã hộp thư khi cấu hình. Zoho cấp mã ngắn hạn nên chạy bước 3 ngay sau khi tạo.
3. Trong PowerShell, chạy đoạn bên dưới. Nếu tài khoản nằm ngoài US, sửa cả hai URL theo [trung tâm dữ liệu của Zoho Mail](https://www.zoho.com/mail/help/api/getting-started-with-api.html#multiple-data-centers). Đoạn lệnh in **Account ID** và chép **refresh token** vào bộ nhớ tạm để dán thẳng sang Render. Khóa ứng dụng và mã cấp quyền được nhập ẩn.

```powershell
$zohoAccounts = 'https://accounts.zoho.com'
$zohoMail = 'https://mail.zoho.com'
$zohoSender = 'danielnguyensepth@zohomail.com'
$zohoClientId = Read-Host 'Zoho Client ID'
$zohoClientSecret = Read-Host 'Zoho Client Secret' -MaskInput
$zohoGrant = Read-Host 'Zoho authorization code' -MaskInput

$zohoTokens = Invoke-RestMethod "$zohoAccounts/oauth/v2/token" -Method Post -Body @{
  grant_type = 'authorization_code'
  client_id = $zohoClientId
  client_secret = $zohoClientSecret
  code = $zohoGrant
}
if (-not $zohoTokens.access_token -or -not $zohoTokens.refresh_token) {
  throw 'Không nhận được token. Kiểm tra mã còn hiệu lực và đúng trung tâm dữ liệu.'
}
$zohoAccountsResult = Invoke-RestMethod "$zohoMail/api/accounts" -Headers @{
  Authorization = "Zoho-oauthtoken $($zohoTokens.access_token)"
}
$zohoMailbox = @($zohoAccountsResult.data | Where-Object {
  $_.primaryEmailAddress -eq $zohoSender -or $_.mailboxAddress -eq $zohoSender
})
if ($zohoMailbox.Count -ne 1 -or -not $zohoMailbox[0].accountId) {
  throw 'Không tìm được duy nhất một accountId cho địa chỉ gửi. Kiểm tra tài khoản và scope.'
}
"Zoho Mail Account ID: $($zohoMailbox[0].accountId)"
Set-Clipboard -Value $zohoTokens.refresh_token
```

## Cấu hình Render

Thêm các biến cùng lúc ở **TikTeach → Environment**, rồi chọn **Save and deploy**.

| Biến | Giá trị |
| --- | --- |
| `OTP_MAIL_PROVIDER` | `zoho` |
| `ZOHO_MAIL_REGION` | `us`, `eu`, `in`, `au`, `jp`, `ca`, `cn` hoặc `sa` theo hộp thư |
| `ZOHO_MAIL_FROM` | `danielnguyensepth@zohomail.com` |
| `ZOHO_MAIL_ACCOUNT_ID` | Account ID từ PowerShell |
| `ZOHO_MAIL_CLIENT_ID` | Client ID của Self Client |
| `ZOHO_MAIL_CLIENT_SECRET` | Client Secret của Self Client |
| `ZOHO_MAIL_REFRESH_TOKEN` | Refresh token vừa chép |

Khi Render báo **Live**, đăng ký và xác thực một tài khoản demo. Sau đó thử **Quên mật khẩu** trên cùng tài khoản. Đối chiếu hai thư ở hộp thư nhận, địa chỉ **From** và nhật ký Render. Nhật ký TikTeach chỉ xác nhận Zoho tiếp nhận yêu cầu. Hộp thư đến xác nhận việc giao thư.

Để giữ Resend dự phòng, giữ `RESEND_API_KEY` và cấu hình `MAIL_FROM` bằng một miền đã xác minh trong Resend. Khi cần chuyển kênh, đổi `OTP_MAIL_PROVIDER=resend` rồi deploy. Mỗi lượt gửi chỉ chọn một kênh. Có thể bỏ biến hoặc chọn `auto` để quay lại cách chọn Apps Script, Brevo hoặc Resend trước đây.

[Zoho Self Client](https://www.zoho.com/developer/oauth/self-client/authorization-code-flow.html) · [API lấy Account ID](https://www.zoho.com/mail/help/api/get-all-users-accounts.html) · [Zoho Send an Email](https://www.zoho.com/mail/help/api/post-send-an-email.html) · [Biến môi trường Render](https://render.com/docs/configure-environment-variables)
