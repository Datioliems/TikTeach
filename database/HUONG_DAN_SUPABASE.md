# Chuyển dữ liệu TikTeach sang Supabase

Server Express vẫn là backend (toàn bộ quy tắc nghiệp vụ, thanh toán, OCR chạy ở đây).
Supabase chỉ làm **cơ sở dữ liệu PostgreSQL** và **kho tệp riêng tư**.

| Biến môi trường | Có giá trị | Để trống |
|---|---|---|
| `DATABASE_URL` | Dữ liệu lưu trong PostgreSQL (Supabase) | File JSON trong `.data/` như cũ |
| `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` | Tệp lưu trong Supabase Storage (bucket riêng tư) | Tệp lưu trong `.data/uploads` |

Hai phần độc lập: có thể bật riêng từng phần.

## 1. Tạo project Supabase

1. Vào supabase.com, đăng nhập bằng GitHub, chọn **New project**.
2. Region: **Southeast Asia (Singapore)**. Đặt mật khẩu database mạnh và lưu lại.
3. Chờ project khởi tạo xong.

## 2. Lấy thông tin kết nối

- **DATABASE_URL**: nút **Connect** ở đầu trang project → mục **Session pooler** → sao chép chuỗi
  `postgresql://postgres.<mã-project>:[YOUR-PASSWORD]@aws-...pooler.supabase.com:5432/postgres`
  và thay `[YOUR-PASSWORD]` bằng mật khẩu ở bước 1.
  Dùng *Session pooler* (cổng 5432) vì server chạy liên tục và mạng IPv4 nào cũng kết nối được.
- **SUPABASE_URL**: Project Settings → Data API → Project URL (`https://<mã-project>.supabase.co`).
- **SUPABASE_SERVICE_ROLE_KEY**: Project Settings → API Keys → khóa **secret** (hoặc `service_role`).
  Khóa này có toàn quyền: **chỉ đặt trong `.env` của server**, không đưa vào code React, không commit lên git.

## 3. Cấu hình và chạy

Tạo tệp `.env` ở thư mục gốc (đã có trong `.gitignore`), xem mẫu trong `.env.example`:

```env
DATABASE_URL="postgresql://postgres.xxxx:MAT_KHAU@aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres"
SUPABASE_URL="https://xxxx.supabase.co"
SUPABASE_SERVICE_ROLE_KEY="..."
SUPABASE_STORAGE_BUCKET="tikteach-private"
```

Chạy `npm run dev`. Lần đầu, khi database còn trống, server tự:

1. tạo schema `tikteach` và các bảng;
2. **nhập dữ liệu đang có** trong `.data/tikteach-db.json` và `.data/auth-secrets.json`
   (không có thì tạo dữ liệu mẫu);
3. tạo bucket riêng tư `tikteach-private` và tải các tệp trong `.data/uploads` lên.

Log khởi động sẽ ghi `[db] Dữ liệu: postgres · Tệp: supabase`.

## 4. Cấu trúc dữ liệu trên Supabase

Mở **Table Editor**, chọn schema **tikteach** ở ô chọn schema:

| Bảng | Nội dung |
|---|---|
| `accounts`, `tutors`, `classes`, `applications`, `offers` | Tài khoản, hồ sơ gia sư, bài đăng, ứng tuyển, lời mời nhận lớp |
| `trial_schedules`, `trial_logs`, `official_schedules` | Lịch dạy thử, nhật ký buổi học, lịch chính thức |
| `transactions`, `disputes`, `reviews`, `reputation_events` | Giao dịch, hồ sơ xử lý/khiếu nại, đánh giá, điểm uy tín |
| `notifications`, `messages`, `audit_logs` | Thông báo, tin nhắn, nhật ký kiểm toán |
| `app_meta` | Cấu hình hệ thống và các giá trị đơn lẻ |
| `secret_*` | Băm mật khẩu, OTP, phiên thanh toán, webhook, danh mục tệp |

Mỗi bảng có cột `id`, `pos` (thứ tự), `data` (jsonb), `updated_at`. Có thể truy vấn trong SQL Editor, ví dụ:

```sql
select data->>'code' as ma_lop, data->>'status' as trang_thai
from tikteach.classes
order by pos;
```

**Bảo mật:** schema `tikteach` không nằm trong danh sách schema mà Data API công khai, và mọi bảng đều bật
Row Level Security nhưng không có policy nào, nên khóa `anon`/`publishable` không đọc được.
Server kết nối thẳng bằng Postgres nên không bị chặn. **Đừng** thêm `tikteach` vào "Exposed schemas".

## 5. Lưu ý vận hành

- Chỉ chạy **một** tiến trình server cho mỗi database (server giữ dữ liệu trong bộ nhớ và ghi phần thay đổi
  xuống Postgres ngay sau mỗi thao tác, trong một giao dịch).
- Gói miễn phí của Supabase **tạm dừng project sau khoảng 1 tuần không có truy cập**: trước buổi demo/bảo vệ
  hãy vào dashboard bật lại.
- Muốn làm lại từ đầu: xóa schema bằng `drop schema tikteach cascade;` trong SQL Editor, rồi khởi động lại server
  (server sẽ nhập lại từ `.data/`).
- `database/schema.sql` là **thiết kế quan hệ đầy đủ** (49 bảng) cho báo cáo. Nếu muốn chạy thử trên Supabase,
  chạy trong schema riêng và **bật RLS cho mọi bảng**, vì bảng ở schema `public` bị Data API công khai:

  ```sql
  create schema thiet_ke;
  set search_path to thiet_ke;
  -- dán nội dung schema.sql rồi seed.sql
  ```

## 6. Đưa server lên Azure App Service (Azure for Students)

1. Tạo **Web App**: Runtime **Node 22 LTS**, hệ điều hành Linux, region Southeast Asia, gói **F1 (Free)** hoặc **B1**.
2. **Settings → Environment variables**: thêm `DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`,
   `SESSION_SECRET`, `PAYMENT_WEBHOOK_SECRET`, `GEMINI_API_KEY`, `NODE_ENV=production`.
3. Startup command: `npm run build && npm start`.
4. Bật **Web sockets** trong Configuration (ứng dụng dùng `/ws` cho tin nhắn thời gian thực).
5. Triển khai bằng GitHub Actions (Deployment Center) hoặc `az webapp up`.

Không cần thư mục `.data/` trên Azure: dữ liệu và tệp đều ở Supabase.
