# DESIGN.md — TikTeach (Hệ thống Kết nối Gia sư & Quản lý Lớp học Minh bạch)

## 1. Tổng quan & Định hướng Thiết kế (Design Philosophy)

**TikTeach** là nền tảng kết nối phụ huynh với gia sư đã xác minh căn cước và quản lý trọn vẹn vòng đời lớp học tại Việt Nam (khởi đầu tại Hà Nội). Hệ thống giao diện (UI/UX) phục vụ 4 phân hệ (**Công khai**, **Phụ huynh**, **Gia sư**, **Quản trị**) qua **34 trang chức năng (PG-01 – PG-34)**, hướng tới hai mục tiêu cốt lõi:

1. **Minh bạch Học thuật & Tin cậy Nhân bản (Editorial Academic Clarity):** Kết hợp bố cục sạch sẽ kiểu ấn phẩm học thuật với sắc độ ấm áp, giúp phụ huynh và gia sư đọc nhanh thông tin lớp học, tiêu chí ghép lớp và các mốc thời hạn mà không bị choáng ngợp bởi giao diện kỹ thuật khô cứng.
2. **Kiến trúc Vòng đời Lớp học Thống nhất (Unified Lifecycle Architecture):** Mọi thành phần giao diện dùng chung một hệ thống Design Token tại `src/index.css` (`var(--bg-surface-*)`, `var(--accent-*)`, `var(--font-display)`), bảo đảm chuyển tiếp liền mạch từ trang giới thiệu đến không gian tác nghiệp và kiểm duyệt.

---

## 2. Hệ thống Thiết kế Cốt lõi (Design Tokens & Foundations)

### 2.1. Bảng màu Bổ trợ & Bề mặt Thứ cấp (Complementary Color Palette)
Hệ thống áp dụng quy tắc phân bổ **60–30–10** dựa trên cặp **Bổ trợ Tách đôi (Split-Complementary)**: **Xanh Thông Học thuật (`#0F241D` / `#1B5E4A`)** đối trọng hài hòa cùng **Đồng nung Bổ trợ (`#C84B28` / `#E0633C`)** và **Xanh Dương Học thuật (`#235699`)** trên nền giấy đá khoáng tinh gọn (`#F6F8F7` / `#ECEFED`), tránh cảm giác đơn sắc phẳng lì:

| Token CSS (`src/index.css`) | Giá trị HEX | Vai trò & Ứng dụng |
| :--- | :--- | :--- |
| `--bg-primary` (`--white`) | `#FFFFFF` | Nền thẻ nội dung chính, thanh điều hướng, hộp thoại xác nhận và biểu mẫu. |
| `--bg-surface-secondary` (`--canvas`) | `#F6F8F7` | Nền bề mặt thứ cấp (Mineral Paper): vùng làm việc dashboard, dải lọc, thẻ tóm tắt. |
| `--bg-surface-tertiary` (`--panel-soft`) | `#ECEFED` | Nền bề mặt cấp 3 (Cool Stone): vùng lõm, tiêu đề bảng, khu vực tải tệp, khung xem 3D. |
| `--bg-surface-cool` (`--sky`) | `#E8F2EE` | Nền bổ trợ xanh khoáng dịu: thẻ gia sư đang chọn, luồng hướng dẫn gia sư, nút phụ mát mắt. |
| `--bg-surface-warm` (`--amber-soft`) | `#FDF0EA` | Nền bổ trợ đồng nhạt: bộ lọc đang kích hoạt, điểm phù hợp, cảnh báo mốc thời hạn 14 ngày. |
| `--text-primary` (`--ink`) | `#0F241D` | Tiêu đề chính, nút hành động chính (Primary CTA), văn bản trọng tâm và chân trang tối. |
| `--text-secondary` (`--muted`) | `#51605A` | Mô tả phụ, nhãn trường thông tin, thời gian và nội dung giải thích. |
| `--accent-primary` (`--slate-accent`) | `#1B5E4A` | Liên kết tương tác, trạng thái hover của nút chính, đường viền thẻ đã chọn. |
| `--accent-secondary` (`--amber`) | `#C84B28` | **Màu nhấn phụ bổ trợ**: nhãn dẫn mục (`.tt-kicker`), số bước (`.tt-step-num`), điểm phù hợp, vòng focus (`:focus-visible`). |
| `--accent-secondary-bright` | `#E0633C` | Điểm nhấn sáng trên nền tối (`#0F241D`) cho nút gia sư, viền trên footer và sao đánh giá. |
| `--accent-tertiary` (`--success`) | `#235699` | Huy hiệu đã xác minh CCCD OCR, lớp dạy chính thức, hoàn tất hồ sơ (`--accent-tertiary-bg: #EBF2FB`). |
| `--danger` | `#C22E2E` | Cảnh báo lỗi biểu mẫu, từ chối bài đăng/lịch học, khóa tài khoản (`--danger-bg: #FDECEC`). |
| `--border-hairline` (`--line`) | `#D8DFDC` | Đường kẻ phân chia mảnh `1px solid`, viền thẻ và ô nhập liệu (`hover: #AEB9B4`). |

### 2.2. Hệ thống Chữ (Typography — Cặp phông 2+1)
Kết hợp giữa **High-Contrast Editorial Serif (`Playfair Display`)** có độ tương phản nét đậm–mảnh rõ nét cho tiêu đề/chú thích, **Vietnamese-First Neo-Grotesque Sans-Serif (`Be Vietnam Pro`)** cho tác vụ/biểu mẫu và **Monospace Tabular (`IBM Plex Mono`)** cho số liệu:

- **Display & Headings (`--font-display` — Playfair Display):**
  - `h1` (`font-weight: 700`), `.tt-hero-wordmark` (`clamp(56px, 11.2vw, 144px)`, `800`), `.tt-hero-statement` (`clamp(36px, 5.6vw, 74px)`, `700` kết hợp cụm nhấn nghiêng `400`), `h2` (`600`). Hỗ trợ đầy đủ dấu tiếng Việt và `text-wrap: balance`.
- **Body, Labels & UI Controls (`--font-sans` — Be Vietnam Pro):**
  - Nội dung chính `15px–16px` (`line-height: 1.58–1.62`, `font-weight: 400`), đoạn dẫn Hero dùng nét mảnh (`300`) tạo độ tương phản với chữ đậm.
  - Nhãn biểu mẫu (`label`, `legend`, `dt`, `th`): `font-weight: 600`, `letter-spacing: 0.01em`.
  - Nhãn dẫn mục (`.tt-kicker`): `13px`, `font-weight: 600` đi kèm gạch dẫn ngang ngắn tinh tế (`16px × 1.5px`), tuyệt đối không dùng tiền tố kỹ thuật (`//`, `#`, `>_`).
- **Captions & Editorial Numerals (`.tt-caption`, `figcaption`, `small`, `.tt-step-num`):**
  - Dùng `Playfair Display` nghiêng (`font-style: italic`, `font-weight: 400–500`) cho chú thích ảnh, chú thích biểu đồ, màn hình trống và số thứ tự bước (`01–04`), tạo độ tương phản cao cấp giữa nét đậm của tiêu đề và nét thanh của chú thích.
- **Data & Tabular Numerals (`.font-mono-tabular` — IBM Plex Mono):**
  - Áp dụng cho mã lớp (`TT-2026-xxx`), học phí VNĐ, đếm ngược SLA, điểm uy tín và bảng biểu.

### 2.3. Hệ thống Lưới, Bo góc & Tỷ lệ Khung hình
- **Bo góc tinh tế (Anti-Slop Radius Scale):** Thẻ bề mặt `--radius-card: 12px` (`rounded-xl`), nút bấm/ô nhập `--radius-control: 8px` (`rounded-lg`), huy hiệu trạng thái `--radius-badge: 6px` (`rounded-md`).
- **Lưới & Khoảng thở:** Khung nội dung `1200px–1280px` cho trang công khai/thành viên và `1440px` (kèm sidebar `250px`) cho quản trị. Ưu tiên đường kẻ mảnh `#D8DFDC` và khoảng cách `16px–32px` thay vì lồng thẻ trong thẻ hay dải viền trái dày.
- **Tỷ lệ khung hình (Aspect Ratios):**
  - Ảnh biên tập dọc (Phụ huynh & học sinh — `parent_student_warm_study`): `3:4`.
  - Ảnh hướng dẫn/ngữ cảnh học tập (`online_tutor_studio_session`, `editorial_study_notebook`): `4:3`.
  - Ảnh quy trình chụp CCCD & đội ngũ vận hành (`ocr_card_capture_flatlay`, `tikteach_support_studio`): `16:9`.
  - Ảnh đại diện gia sư (`vietnamese_tutor_headshot`): `1:1`.

### 2.4. Linh vật 3D & Cơ chế Chống Vỡ Ảnh
- **Linh vật 3D (`MascotScene.tsx`):** Dựng bằng Three.js với vật liệu gốm sáng, mũ cử nhân xanh thông (`#0F241D`), kính visor tối và chi tiết đồng xước (`#E0633C`), xuất hiện ở Hero trang chủ và trợ lý góc có thể thu gọn (`MascotAssistant.tsx`), hỗ trợ kéo xoay, 3 tư thế (`Chào bạn`, `Đọc sách`, `Suy nghĩ`) và chế độ khung lưới.
- **ResilientImage (`SharedUI.tsx`):** Mọi ảnh đều có fallback gradient bổ trợ (`from-[#E8F2EE] via-[#F6F8F7] to-[#FDF0EA]`) và thuộc tính `alt` tiếng Việt rõ ràng.

---

## 3. Thiết kế Chi tiết Từng Phân hệ & Trang (34 Trang)

### 3.1. Cổng Công khai & Giới thiệu (`PG-01` – `PG-06`)
* **Thanh điều hướng 1 hàng (3-Zone Top Bar Contract):** Logo chữ `TikTeach` (`Playfair Display` đậm) bên trái — liên kết một dòng (`Tìm lớp`, `Phụ huynh`, `Gia sư`) và ô tìm kiếm nhanh ở giữa — nút `Đăng nhập` / `Đăng ký` (hoặc `Thông báo` / `Tài khoản`) bên phải.
* **`PG-01` Trang chủ:**
  * **Hero Split (`from-[#E8F2EE] via-[#F6F8F7] to-[#FDF0EA]`):** Bên trái là wordmark cỡ lớn, câu dẫn nhấn cụm *đã xác minh căn cước* màu đồng nung nghiêng và 2 CTA chính (`Đăng nhu cầu` / `Nhận lớp`); bên phải là khung linh vật 3D tương tác.
  * **4 Nguyên tắc vận hành:** Danh sách kẻ ngang tối giản với số thứ tự nghiêng `01–04` và tiêu đề `Playfair Display`.
  * **Dải 3 khối (Phụ huynh | Ảnh biên tập 3:4 | Gia sư):** Đối lập hài hòa giữa nền trắng (Phụ huynh), ảnh ánh nắng Hà Nội và khối xanh thông `#0F241D` kèm nút đồng sáng `#E0633C` (Gia sư).
  * **Xem trước Workspace Desktop & Mobile + Khối cam kết `1–2 ngày ghép lớp` + Đội ngũ vận hành 24h.**
* **`PG-02` Tìm kiếm lớp học:** Thanh lọc trên nền bề mặt thứ cấp `#F6F8F7` với 6 tiêu chí, thẻ chip lọc màu đồng nhạt và lưới 2 cột thẻ lớp học hiển thị học phí tabular, số ứng viên màu đồng và huy hiệu trạng thái có cả icon + nhãn chữ.
* **`PG-03` Hồ sơ gia sư công khai:** Ảnh đại diện `1:1`, huy hiệu xác minh xanh học thuật, dải 3 chỉ số nổi bật (Điểm uy tín, Số lớp hoàn thành, Học phí mong muốn), cấu phần uy tín và lịch sử đánh giá từ phụ huynh.
* **`PG-04` – `PG-06` Đăng ký, Đăng nhập & Quên mật khẩu:** Chọn vai trò trực quan bằng hai thẻ màu phân biệt (Đồng nung cho Phụ huynh, Thông–Khoáng dịu cho Gia sư), tóm tắt lỗi truy cập nhanh, nút ẩn/hiện mật khẩu và thông báo tài khoản bị hạn chế.

### 3.2. Phân hệ Phụ huynh (`PG-08` – `PG-11`)
* **`PG-08` Đăng bài tìm gia sư (3 bước):** Nhãn tiến trình `Bước x/3` (`.tt-kicker`), tự động lưu nháp trên `localStorage`, cảnh báo chống lộ SĐT/liên kết mạng xã hội trong mô tả và xem trước trực tiếp thẻ lớp ở cột phải.
* **`PG-09` Quản lý bài đăng của tôi:** Theo dõi bài chờ duyệt, đã duyệt, đang dạy thử hoặc bị từ chối kèm hộp thoại sửa và gửi duyệt lại.
* **`PG-10` Chi tiết bài đăng & Chọn tối đa 3 gia sư:** Xếp hạng ứng viên kèm hộp điểm phù hợp nổi bật (`matchScore/100`), tiêu chí cộng điểm cụ thể và bộ sắp xếp thứ tự ưu tiên `1–2–3`.
* **`PG-11` Lịch dạy thử:** Hiển thị khung giờ gia sư đề xuất, đếm ngược tự động xác nhận và cảnh báo đồng nung nếu lịch hẹn vượt quá `14 ngày` kể từ lúc mở thông tin.

### 3.3. Phân hệ Gia sư (`PG-13` – `PG-19`)
* **`PG-13` Hồ sơ gia sư:** Thanh tiến độ hoàn thiện (`#C84B28` khi đang thiếu, chuyển `#235699` khi đạt 100%) và nút nhảy nhanh tới từng trường còn thiếu.
* **`PG-14` Xác minh căn cước (OCR):** Ảnh minh họa cách đặt thẻ trên mặt bàn tối đủ sáng (`ocr_card_capture_flatlay`), vùng tải 2 mặt thẻ với viền nét đứt tương tác, đối chiếu từng trường và mô phỏng nhánh chuyển kiểm duyệt thủ công.
* **`PG-15` – `PG-16` Chi tiết lớp, Ứng tuyển & Lớp của tôi:** Kiểm tra đủ 3 điều kiện (Hồ sơ, OCR, Trạng thái tài khoản), khóa tối đa 1 hồ sơ/lớp và nhóm thẻ lớp theo giai đoạn nhận lớp.
* **`PG-17` – `PG-19` Thanh toán phí, Dạy thử & Giao dịch:** Khung tổng kết phí nhận lớp màu đồng nhạt `#FDF0EA`, giữ kín SĐT phụ huynh cho tới khi thanh toán thành công, ghi nhật ký buổi dạy thử và theo dõi giao dịch/hoàn tiền.

### 3.4. Quy trình Chung & Bảo vệ Hai phía (`PG-07`, `PG-12`, `PG-20` – `PG-23`, `PG-34`)
* **`PG-12` Xác nhận sau dạy thử độc lập 2 phía:** Phụ huynh và gia sư xác nhận riêng kết quả (`Đạt – Dạy chính thức` hoặc `Không đạt`) kèm lý do chuẩn hóa.
* **`PG-20` – `PG-23` Thông báo, Nhắn tin trong lớp, Khiếu nại & Uy tín:** Hộp thoại tin nhắn mở khóa đúng thời điểm lớp đã chốt gia sư; bảng điểm uy tín `Playfair Display` cỡ lớn cùng đánh giá sao đồng sáng.
* **`PG-07` & `PG-34` Cài đặt tài khoản & Trang trạng thái lỗi (`403`, `404`, `500`, `bao-tri`)** có điều hướng quay về đúng phân hệ.

### 3.5. Phân hệ Quản trị & Kiểm toán (`PG-24` – `PG-33`)
* **Bố cục Sidebar 250px (`max-w-[1440px]`):** 10 mục tác vụ quản trị với trạng thái active nền thông tối `#0F241D` và icon đồng sáng `#E0633C`.
* **`PG-24` Tổng quan & 4 Hàng chờ SLA:** Banner vận hành kèm ảnh studio (`tikteach_support_studio`), 4 thẻ hàng chờ làm nổi bật các mục khẩn bằng bề mặt `#FDF0EA/35` và danh sách nhật ký gần nhất.
* **`PG-25` – `PG-30` Kiểm duyệt & Xử lý:** Duyệt bài đăng (từ chối bắt buộc lý do), đối chiếu OCR thủ công (mở ảnh nhạy cảm có lưu nhật ký kiểm toán), xử lý kết luận sau dạy thử, hoàn tiền giao dịch, giải quyết khiếu nại và quản lý tài khoản (khóa phải nhập từ xác nhận).
* **`PG-31` – `PG-33` Báo cáo, Nhật ký & Cấu hình:** Biểu đồ cột SVG dùng 4 hoa văn hình học phân biệt (`#0F241D`, sọc `#1B5E4A`, chấm `#235699`, lưới chéo `#C84B28`) đi kèm bảng số liệu tương đương và trang cấu hình phí/mốc SLA.

### 3.6. Trải nghiệm Di động & Chân trang
* **Touch-First Ergonomics:** Mọi nút bấm, ô chọn và tab điều hướng đạt chiều cao tối thiểu `40px–44px` (`min-h-[44px]` trên di động).
* **Thanh điều hướng đáy di động (Mobile Bottom Bar):** Giới hạn tối đa `5 mục` cốt lõi theo đúng vai trò Phụ huynh hoặc Gia sư, icon active tô màu `#C84B28` trên nền `#FDF0EA/70`.
* **Chân trang 4 cột (`#0F241D`, viền trên `2px solid #E0633C`):** Wordmark `TikTeach` + caption `Playfair Display` nghiêng, liên kết nhanh cho Phụ huynh, Gia sư, và Quản trị/Trạng thái hệ thống.

---

## 4. Chiến lược Thực thi & Hoàn thiện Hệ thống (Execution Strategy)

Để bảo đảm giao diện thực tế khớp 100% với đặc tả trong `DESIGN.md` và duy trì chất lượng đồng nhất trên toàn bộ 34 trang:

1. **Chuẩn hóa Token Lớp nền (`src/index.css` & `index.html`):**
   - Nạp đầy đủ dải trọng lượng `400–800` cho `Playfair Display` và `300–800` cho `Be Vietnam Pro` cùng `IBM Plex Mono`.
   - Khai báo tập biến CSS bổ trợ đầy đủ (`--bg-surface-secondary`, `--bg-surface-tertiary`, `--bg-surface-cool`, `--bg-surface-warm`, `--accent-secondary`, `--accent-tertiary`) làm nguồn chân lý duy nhất.
2. **Đồng bộ Shell & Thành phần Dùng chung (`AppShell.tsx`, `SharedUI.tsx`, `MascotScene.tsx`):**
   - Thống nhất nền không gian tác nghiệp `#F6F8F7`, thẻ trắng `#FFFFFF` viền `#D8DFDC`, huy hiệu trạng thái đa kênh (hình khối + màu + chữ) và cơ chế fallback ảnh `ResilientImage`.
3. **Nâng cấp Tài sản Hình ảnh & Bối cảnh 3D:**
   - Sử dụng bộ 6 ảnh biên tập đồng bộ trong `src/assets/images/` cùng ánh sáng 3D đồng–khoáng dịu cho linh vật `MascotScene`.
4. **Kiểm tra Tuân thủ Đa phân hệ & Xác minh Kỹ thuật:**
   - Rà soát không còn biến màu đơn sắc cũ, không có mã quy tắc nội bộ lộ ra giao diện người dùng cuối, chạy đồng thời `npm run build` (`compile_applet`) và `npm run lint` (`lint_applet`) sau mỗi đợt tinh chỉnh.
