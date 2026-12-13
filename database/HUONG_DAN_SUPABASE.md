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

- **DATABASE_URL**: nút **Connect** ở đầu trang project → mục **Transaction pooler** → sao chép chuỗi
  `postgresql://postgres.<mã-project>:[YOUR-PASSWORD]@aws-...pooler.supabase.com:6543/postgres`
  và thay `[YOUR-PASSWORD]` bằng mật khẩu ở bước 1.
  Dùng cổng **6543** (transaction pooler): có mạng (Wi-Fi trường, công ty) chặn cổng 5432 nên session pooler
  bị ngắt kết nối (`ECONNRESET`). Server chỉ dùng giao dịch ngắn, không giữ phiên, nên chạy tốt ở chế độ này.
- **SUPABASE_URL**: Project Settings → Data API → Project URL (`https://<mã-project>.supabase.co`).
- **SUPABASE_SERVICE_ROLE_KEY**: Project Settings → API Keys → khóa **secret** (hoặc `service_role`).
  Khóa này có toàn quyền: **chỉ đặt trong `.env` của server**, không đưa vào code React, không commit lên git.

## 3. Cấu hình và chạy

Tạo tệp `.env` ở thư mục gốc (đã có trong `.gitignore`), xem mẫu trong `.env.example`:

```env
DATABASE_URL="postgresql://postgres.xxxx:MAT_KHAU@aws-0-ap-southeast-1.pooler.supabase.com:6543/postgres"
SUPABASE_URL="https://xxxx.supabase.co"
SUPABASE_SERVICE_ROLE_KEY="..."
SUPABASE_STORAGE_BUCKET="tikteach-private"
```

Chạy `npm run dev`. Lần đầu, khi database còn trống, server tự:

1. tạo schema `tikteach` và các bảng quan hệ (DDL trong `database/tikteach_relational.sql`);
2. **nhập dữ liệu đang có** trong `.data/tikteach-db.json` và `.data/auth-secrets.json`
   (không có thì tạo dữ liệu mẫu);
3. tạo bucket riêng tư `tikteach-private` và tải các tệp trong `.data/uploads` lên.

Log khởi động sẽ ghi `[db] Dữ liệu: postgres · Tệp: supabase`.

## 4. Cấu trúc dữ liệu trên Supabase (CSDL quan hệ)

### Cách lưu trữ: "bộ nhớ + ghi sau"

| Thao tác | Cách làm | Tốc độ |
|---|---|---|
| Đọc (mọi API) | Toàn bộ dữ liệu nằm trong RAM của server | tức thì, không chờ mạng |
| Ghi | Chỉ các **dòng thay đổi** được ghi, gom nhiều thao tác liền nhau thành **một giao dịch** | vài chục ms, không chặn người dùng |
| Thứ tự | Cột `pos` kiểu số thực: thêm bản ghi mới vào đầu/cuối danh sách không ghi lại dòng cũ | — |
| Khởi động | Đọc toàn bộ bảng một lần | ~1–2 giây |

Vì đọc từ RAM nên khoảng cách tới máy chủ Supabase (Tokyo) không làm chậm web; Postgres giữ dữ liệu bền, có
quan hệ, ràng buộc và truy vấn báo cáo được. Phương án này hợp với quy mô đồ án (một server, vài nghìn bản ghi).
Khi cần nhiều server chạy song song, bước tiếp theo là đọc thẳng từ Postgres thay cho RAM.

### Các bảng

Mở **Table Editor**, chọn schema **tikteach** (hoặc **Database → Schema Visualizer** để xem sơ đồ quan hệ):

| Nhóm | Bảng (bảng con in nghiêng) |
|---|---|
| Tài khoản | `accounts` (*`account_violations`*), `auth_credentials`, `auth_otps` |
| Hồ sơ gia sư 2.2.2 | `tutors` (*`tutor_documents`*, *`tutor_ocr_fields`*, *`tutor_verification_events`*) |
| Bài đăng 2.2.1 | `classes` (*`class_moderation_events`*) |
| Ứng tuyển & thanh toán 2.2.3 | `applications` (*`application_match_criteria`*), `offers`, `transactions` (*`transaction_refund_events`*), `payment_intents`, `payment_webhook_events` |
| Dạy thử & lớp 2.2.4 | `trial_schedules`, `trial_logs`, `official_schedules` (*`official_schedule_slots`*), `messages`, `disputes` (*`dispute_timeline`*), `reviews`, `reputation_events` |
| Hệ thống | `notifications`, `audit_logs`, `stored_files`, `app_meta` |

Tổng cộng **30 bảng, 43 khóa ngoại, 65 ràng buộc CHECK, 90 chỉ mục**. Mọi bảng có thêm:

- `pos` (thứ tự), `updated_at` (lần ghi cuối);
- `extra jsonb`: giữ trường chưa có cột hoặc giá trị sai kiểu/tham chiếu không tồn tại, nên một bản ghi lỗi
  không làm hỏng cả lần lưu và không mất dữ liệu (server in cảnh báo `[db] ... lưu vào cột extra`).

Khóa ngoại là `DEFERRABLE INITIALLY DEFERRED` (kiểm tra khi commit); bảng con xóa theo dây chuyền với bảng cha.
Đặc tả nằm ở `server/relational/spec.ts`. Thêm cột: sửa spec rồi khởi động lại server (tự `add column if not exists`),
sau đó chạy `npm run db:schema` để cập nhật `database/tikteach_relational.sql`.

### View báo cáo

| View | Nội dung |
|---|---|
| `v_class_overview` | Lớp + tên phụ huynh, gia sư được giao, số ứng viên, học phí tháng đầu |
| `v_ranked_applicants` | BR04: ứng viên xếp hạng theo `rank_score` |
| `v_revenue_by_month` | Doanh thu phí nhận lớp, tiền đang ký quỹ, đã hoàn theo tháng |
| `v_tutor_verification_queue` | Hàng chờ thẩm định hồ sơ gia sư |

Ví dụ truy vấn trong SQL Editor:

```sql
select code, subject, status, parent_name, tutor_name, applicant_count
from tikteach.v_class_overview order by created_at desc;

select c.code, count(*) as so_ung_vien, round(avg(a.match_score)) as diem_tb
from tikteach.applications a join tikteach.classes c on c.id = a.class_id
group by c.code order by so_ung_vien desc;
```

### Chuyển từ bản cũ (bảng jsonb)

Bản trước lưu mỗi bản ghi thành một cột `data jsonb`. Khi khởi động, server phát hiện cấu trúc cũ, **đổi tên** schema
đó thành `tikteach_legacy_jsonb` (bản sao lưu, không xóa), tạo bảng quan hệ và nhập lại toàn bộ dữ liệu. Nếu lần
chuyển bị ngắt giữa chừng, lần khởi động sau tự nhập lại từ bản sao lưu. Khi đã chạy ổn định có thể xóa bản sao lưu:
`drop schema tikteach_legacy_jsonb cascade;`

**Bảo mật:** schema `tikteach` không nằm trong danh sách schema mà Data API công khai, và mọi bảng đều bật
Row Level Security nhưng không có policy nào, nên khóa `anon`/`publishable` không đọc được.
Server kết nối thẳng bằng Postgres nên không bị chặn. **Đừng** thêm `tikteach` vào "Exposed schemas".

## 5. Lưu ý vận hành

- Chỉ chạy **một** tiến trình server cho mỗi database (server giữ dữ liệu trong bộ nhớ và ghi phần thay đổi
  xuống Postgres ngay sau mỗi thao tác, trong một giao dịch).
- Gói miễn phí của Supabase **tạm dừng project sau khoảng 1 tuần không có truy cập**: trước buổi demo/bảo vệ
  hãy vào dashboard bật lại.
- Muốn làm lại từ đầu: xóa schema bằng `drop schema tikteach cascade;` trong SQL Editor, rồi khởi động lại server
  (server nhập lại từ bản sao lưu `tikteach_legacy_jsonb` nếu còn, không thì từ `.data/`).
- `database/schema.sql` là **thiết kế khái niệm đầy đủ** (49 bảng, UUID, trigger nghiệp vụ) cho báo cáo; CSDL đang chạy
  (`tikteach_relational.sql`, 30 bảng) là bản hiện thực theo đúng mô hình dữ liệu của ứng dụng. Nếu muốn chạy thử trên Supabase,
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
