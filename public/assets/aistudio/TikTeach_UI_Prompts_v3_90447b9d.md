# TikTeach — Bộ prompt tạo giao diện (v3)

Cách dùng: (1) Dán **PROMPT NỀN** vào đầu cuộc trò chuyện với công cụ tạo giao diện (Claude, v0, Lovable, Bolt, Figma AI…). (2) Dán tiếp **một prompt trang** mỗi lần. (3) Tạo các trang ưu tiên P1 trước. (4) Dán kết quả vào **PROMPT KIỂM TRA** ở cuối để rà lỗi. Mỗi prompt trang đều viết sao cho đọc riêng vẫn hiểu, nhưng kết quả tốt nhất khi đã dán PROMPT NỀN trước.

Nguồn: TikTeach_UI_Spec_v3.docx (mỗi trang truy vết được về chức năng, FR và POL). Nếu công cụ của bạn dùng framework riêng, sửa dòng "Công nghệ" ở prompt nền.

---

## PROMPT NỀN (dán đầu tiên)

```
Bạn là chuyên gia thiết kế và lập trình giao diện. Hãy tạo giao diện cho website TikTeach theo đặc tả dưới đây. Toàn bộ chữ hiển thị bằng TIẾNG VIỆT.

## 1. Sản phẩm
TikTeach là nền tảng kết nối phụ huynh/học sinh với gia sư (sinh viên, giáo viên) và quản lý toàn bộ vòng đời một lớp học: phụ huynh đăng nhu cầu → quản trị viên duyệt trong 24 giờ → gia sư (đã xác minh căn cước bằng OCR) ứng tuyển → phụ huynh chọn tối đa 3 gia sư → gia sư được chọn thanh toán phí nhận lớp trong thời hạn để mở số điện thoại phụ huynh → dạy thử → hai bên xác nhận riêng → dạy chính thức, hoàn tiền hoặc khiếu nại → đánh giá và điểm uy tín.
Ba vai trò: Phụ huynh, Gia sư, Quản trị viên (cộng Khách chưa đăng nhập). Phụ huynh chủ yếu dùng điện thoại, nhiều người không rành kỹ thuật.

## 2. Công nghệ
HTML + CSS + JavaScript thuần, một file mỗi trang, responsive (thiết kế mobile trước, điểm ngắt 640/900/1024/1200px). Chỉ dùng Google Fonts (Inter). Không dùng ảnh ngoài: chỗ cần ảnh vẽ KHUNG ẢNH CHỜ (viền đứt 2px màu ink, nền #D6E6F5, nhãn mã IMG-xx ở giữa, đúng kích thước đã nêu). Dữ liệu mẫu là dữ liệu giả định tiếng Việt (tên người, khu vực Hà Nội, học phí 150.000–300.000 đ/buổi); KHÔNG bịa số thống kê hay lời chứng thực của người thật.

## 3. Hai chế độ giao diện
- MARKETING (chỉ trang công khai PG-01): phong cách biên tập thoáng như tạp chí: chữ rất lớn, nhiều khoảng trắng, màn mở đầu nền gradient trời xanh nhạt, các khối màu phẳng xen kẽ, nút pill.
- SẢN PHẨM (mọi trang còn lại): cùng bảng màu và họ chữ nhưng gọn, mật độ thông tin cao hơn, ưu tiên rõ ràng và thao tác nhanh.

## 4. Design token
Màu: ink #0B1F3A (chữ chính, nút tối, footer) · trắng #FFFFFF (nền) · sky #D6E6F5 và #B9D3EC (nền khối phụ, gradient màn mở đầu) · slate #3F6288 (khối nhấn duy nhất; chữ trắng trên nền này đạt 6,3:1) · slate nhạt #5B7FA6 (chỉ trang trí, KHÔNG dùng làm chữ) · midnight #10182B (panel tối) · chữ phụ #5F6670 · chữ phụ trên nền tối #B4BCC6 · đường kẻ #D8DEE6 · panel xám nhạt #F3F5F7 · lỗi #B3261E · thành công #1B6E3C · cảnh báo chữ #8A5A00 trên nền #FFF1D6.
Chữ: Inter, trọng số 400/500/700/800/900. Marketing: wordmark clamp(56px,11.7vw,150px) giãn dòng 0.82 đậm 900; tuyên bố lớn clamp(44px,8.7vw,112px); tiêu đề section clamp(30px,3.6vw,46px). Sản phẩm: H1 32px/1.15/700 · H2 22px/1.2/700 · H3 18px/1.3/700 · nội dung 16px/1.5 · nhãn và bảng 14px/1.4 (số dùng tabular-nums). Không có chữ nhỏ hơn 14px.
Hình dạng: nút pill (border-radius 9999px), nút tròn 50%, panel và ảnh bo 0px, ô nhập bo 8px. Không dùng bóng đổ cứng lệch khối; chỉ dùng khối màu phẳng, đường kẻ mảnh, hoặc bóng mềm rất nhẹ. Khoảng cách theo bội số 8px.
Chuyển động: chỉ transform và opacity, màu/nền 0,3s cubic-bezier(0.4,0,0.2,1), liệt kê từng thuộc tính (không dùng transition: all), tôn trọng prefers-reduced-motion.

## 5. Cấu phần dùng chung (tái sử dụng, không vẽ lại kiểu khác)
Nút pill chính (nền ink, chữ trắng, cao ≥44px, nhãn là động từ + đối tượng) · nút pill phụ (viền ink) · nút nguy hiểm (chữ/viền #B3261E, luôn qua xác nhận) · nút tròn 48px chỉ biểu tượng (bắt buộc aria-label) · ô nhập có nhãn phía trên, gợi ý bên dưới, lỗi ngay cạnh · stepper có chữ "Bước n/N" · thẻ có một hành động chính · bảng dữ liệu (tiêu đề cố định, cột sắp xếp là button, số căn phải) · hộp thoại xác nhận (giữ focus, Esc đóng, nêu hệ quả) · thông báo nội tuyến aria-live=polite · skeleton "Đang tải…" · trạng thái rỗng (một câu + một nút) · breadcrumb khi sâu ≥3 cấp · đồng hồ thời hạn bằng chữ ("Còn 11 giờ 20 phút", đổi tông cảnh báo khi dưới 4 giờ).

## 6. Nhãn trạng thái lớp (10 trạng thái, dùng đúng tên này mọi nơi)
Mỗi nhãn có CHỮ + hình dạng + màu, không chỉ màu:
- Đang tuyển — hành động chính: Ứng tuyển
- Đã ứng tuyển — hành động chính: Chọn tối đa 3 gia sư
- Được chọn — hành động chính: Thanh toán phí nhận lớp
- Chờ thanh toán — hành động chính: Thanh toán
- Đã mở thông tin — hành động chính: Ghi lịch dạy thử
- Chờ dạy thử — hành động chính: Xác nhận / Từ chối lịch
- Dạy chính thức — hành động chính: Đánh giá
- Chờ xử lý — hành động chính: Quyết định hoàn tiền / hủy
- Đã hủy — hành động chính: Xem lý do, khiếu nại nếu cần
- Đã kết thúc — hành động chính: Đánh giá, xem điểm uy tín
Nhóm màu: trung tính (Đang tuyển, Đã ứng tuyển) · thông tin/slate (Được chọn, Chờ thanh toán, Đã mở thông tin, Chờ dạy thử) · thành công (Dạy chính thức, Đã kết thúc) · cảnh báo (Chờ xử lý) · hủy (Đã hủy).

## 7. Khung điều hướng (shell)
- Công khai: Header: logo, ô Tìm lớp, Phụ huynh, Gia sư, Đăng nhập, Đăng ký. Footer tối.
- Phụ huynh: Thanh trên: Bài đăng của tôi · Đăng nhu cầu · Thông báo (chuông có số) · Tài khoản. Mobile: thanh tab dưới ≤ 5 mục.
- Gia sư: Thanh trên: Tìm lớp · Lớp của tôi · Giao dịch · Hồ sơ · Thông báo · Tài khoản. Mobile: thanh tab dưới ≤ 5 mục.
- Quản trị viên: Sidebar: Tổng quan · Duyệt bài · Duyệt hồ sơ · Sau dạy thử · Giao dịch · Khiếu nại · Tài khoản · Báo cáo · Nhật ký · Cấu hình. Breadcrumb ở đầu nội dung.

## 8. Bảng mã trang → địa chỉ (dùng cho liên kết)
- PG-01 Trang chủ → /
- PG-02 Tìm kiếm và danh sách bài đăng → /lop-hoc
- PG-03 Hồ sơ công khai của gia sư → /gia-su/:id
- PG-04 Đăng ký → /dang-ky
- PG-05 Đăng nhập → /dang-nhap
- PG-06 Quên và đặt lại mật khẩu → /quen-mat-khau
- PG-07 Cài đặt tài khoản → /cai-dat
- PG-08 Đăng bài tìm gia sư → /phu-huynh/dang-bai
- PG-09 Bài đăng của tôi → /phu-huynh/bai-dang
- PG-10 Chi tiết bài đăng và ứng viên → /phu-huynh/bai-dang/:id
- PG-11 Lịch dạy thử (phụ huynh) → /phu-huynh/lop/:id/day-thu
- PG-12 Xác nhận sau dạy thử → /lop/:id/xac-nhan
- PG-13 Hồ sơ gia sư (tạo, sửa) → /gia-su/ho-so
- PG-14 Xác minh căn cước (OCR) → /gia-su/xac-minh
- PG-15 Chi tiết bài đăng và ứng tuyển → /lop-hoc/:id
- PG-16 Lớp của tôi (gia sư) → /gia-su/lop-cua-toi
- PG-17 Thanh toán phí nhận lớp → /gia-su/lop/:id/thanh-toan
- PG-18 Lịch dạy thử và nhật ký (gia sư) → /gia-su/lop/:id/day-thu
- PG-19 Giao dịch và hoàn tiền (gia sư) → /gia-su/giao-dich
- PG-20 Trung tâm thông báo → /thong-bao
- PG-21 Tin nhắn trong lớp → /lop/:id/tin-nhan
- PG-22 Khiếu nại → /khieu-nai
- PG-23 Đánh giá và điểm uy tín → /danh-gia
- PG-24 Bảng điều khiển quản trị → /quan-tri
- PG-25 Duyệt bài đăng → /quan-tri/bai-dang
- PG-26 Duyệt hồ sơ gia sư (OCR) → /quan-tri/ho-so
- PG-27 Xử lý sau dạy thử và hoàn tiền → /quan-tri/sau-day-thu
- PG-28 Giao dịch (quản trị) → /quan-tri/giao-dich
- PG-29 Xử lý khiếu nại (quản trị) → /quan-tri/khieu-nai
- PG-30 Quản lý tài khoản (quản trị) → /quan-tri/tai-khoan
- PG-31 Báo cáo thống kê → /quan-tri/bao-cao
- PG-32 Nhật ký thao tác → /quan-tri/nhat-ky
- PG-33 Cấu hình tham số → /quan-tri/cau-hinh
- PG-34 Trang lỗi, không có quyền, bảo trì → /403, /404, /500, /bao-tri

## 9. Quy tắc bắt buộc (mọi trang)
- R-01 [Truy cập] Dùng thẻ ngữ nghĩa: <button> cho hành động, <a> cho điều hướng; không dùng <div>/<span> có onClick. Nút chỉ có biểu tượng phải có aria-label; biểu tượng trang trí aria-hidden.
- R-02 [Truy cập] Mọi phần tử tương tác có :focus-visible rõ ràng; không bao giờ outline:none mà không thay thế. Header/footer cố định không che phần tử đang focus.
- R-03 [Truy cập] Tương phản chữ ≥ 4,5:1 (chữ lớn ≥ 3:1). Mọi trạng thái (trạng thái lớp, mức khẩn, thành công/lỗi) có NHÃN CHỮ, màu chỉ là phụ.
- R-04 [Chạm] Vùng chạm tối thiểu 44×44 px, khoảng cách ≥ 8 px. Không để thông tin quan trọng chỉ hiện khi hover. Không tắt zoom (không user-scalable=no).
- R-05 [Form] Mỗi ô có <label> nhìn thấy được (không dùng placeholder làm nhãn); type và autocomplete đúng; không chặn dán; đánh dấu ô tùy chọn thay vì ô bắt buộc.
- R-06 [Form] Kiểm tra khi rời ô (sau khi đã nhập), ô trống bắt buộc báo khi gửi; quy tắc cần biết lúc gõ (độ dài, mật khẩu) hiện ngay từ đầu.
- R-07 [Form] Lỗi nằm ngay cạnh ô, kèm tóm tắt lỗi ở đầu form có liên kết tới từng ô và đưa focus vào đó; giữ nguyên mọi giá trị đã nhập (trừ mật khẩu).
- R-08 [Form] Nút gửi chỉ khóa khi đang gửi và hiện "Đang … …"; cảnh báo khi rời trang có thay đổi chưa lưu; luồng đăng bài và thanh toán ≤ 5 bước (NFR-04).
- R-09 [Trạng thái] Mỗi danh sách/bảng/biểu đồ có đủ 4 trạng thái: đang tải (skeleton hoặc "Đang tải…"), rỗng (nêu việc nên làm), lỗi (nêu cách xử lý + Thử lại), thành công.
- R-10 [Chuyển động] Tôn trọng prefers-reduced-motion; chỉ chuyển động transform/opacity; không dùng transition: all (liệt kê thuộc tính); mọi chuyển động có thể bị ngắt bởi thao tác người dùng.
- R-11 [Điều hướng] Mỗi trang cho biết: tên site, tên trang, mục đang đứng (nav active/aria-current), breadcrumb khi sâu ≥ 3 cấp, ô tìm kiếm ở trang công khai. Trạng thái bộ lọc/tab nằm trong URL; Back không bị phá.
- R-12 [Phòng lỗi] Thao tác khó hoàn tác (đóng bài, từ chối, hoàn tiền, chặn tài khoản, đổi tham số) cần xác nhận có nêu hệ quả hoặc có thời gian hoàn tác; ưu tiên hoàn tác thay vì hộp thoại hỏi "Bạn có chắc?".
- R-13 [Nội dung] Nút dùng động từ + đối tượng cụ thể ("Đăng nhu cầu", "Thanh toán 150.000 đ", không dùng "Tiếp tục" trơn); thông báo lỗi nêu nguyên nhân và cách sửa; bớt một nửa chữ thừa.
- R-14 [Định dạng] Ngày, giờ, tiền, số dùng định dạng vi-VN (Intl): 271.945.740 đ, 30/11/2026; cột số căn phải, tabular-nums; nhãn thương hiệu translate="no".
- R-15 [Nội dung động] Văn bản người dùng nhập có thể rất ngắn hoặc rất dài: cắt dòng có kiểm soát (line-clamp), flex con có min-width:0, không vỡ bố cục.
- R-16 [Ảnh] <img> có width/height cố định (tránh nhảy bố cục), ảnh dưới màn đầu loading=lazy, ảnh quan trọng ưu tiên tải; ảnh có alt, ảnh trang trí alt rỗng.
- R-17 [Bảo mật hiển thị] Số điện thoại phụ huynh và số căn cước không xuất hiện trong HTML/JS trước khi đủ điều kiện (POL08, POL32); ảnh căn cước chỉ hiển thị cho đúng quyền và mọi lần xem được ghi nhật ký.

## 10. Cách trả lời
Khi tôi gửi "Tạo trang PG-xx", hãy trả về MỘT file HTML hoàn chỉnh chạy được ngay, đã dựng đủ các trạng thái (thường, đang tải, rỗng, lỗi, thành công) và cho phép chuyển qua lại giữa các trạng thái bằng một thanh công cụ nhỏ ở góc (chỉ dùng khi xem thử, có thể xóa). Sau đó liệt kê ngắn gọn: (a) quy tắc nào bạn chưa thể đáp ứng và vì sao; (b) giả định bạn đã đặt. Nếu thiếu thông tin hãy tự quyết định hợp lý và nêu rõ, đừng hỏi lại.
```

---

## PROMPT TỪNG TRANG

Thứ tự khuyến nghị: P1 trước (vòng đời lớp chạy được), rồi P2, cuối cùng P3. Ưu tiên: P1 = Vòng đời lớp học chạy được từ đầu đến cuối (golden path) · P2 = Xử lý ngoại lệ và tin cậy (hoàn tiền, khiếu nại, đánh giá, thông báo) · P3 = Quản trị mở rộng và cấu hình.

### Nhóm P1 — Vòng đời lớp học chạy được từ đầu đến cuối (golden path)

#### PG-01 · Trang chủ

```
Tạo trang PG-01 — Trang chủ.
Chế độ giao diện: MARKETING. Khung điều hướng: Shell CÔNG KHAI. Địa chỉ: /. Vai trò dùng: Khách (mọi vai trò).
Mục đích: Cho người mới hiểu TikTeach làm gì và vào đúng luồng (phụ huynh hay gia sư) bằng một thao tác.
Chức năng phục vụ: M00.1 Xem giới thiệu, quy trình, lợi ích.
Truy vết: NFR-04, NFR-05.

Khối nội dung (theo thứ tự từ trên xuống):
- Header: logo, ô Tìm lớp, liên kết Phụ huynh / Gia sư, nút Menu có nhãn chữ, Đăng nhập
- Màn mở đầu: wordmark lớn, lời hứa hai dòng, hai nút Đăng nhu cầu và Nhận lớp
- Khối lợi ích có kẻ ngang: xác minh OCR, không trùng lịch, thanh toán minh bạch, đồng hành sau bàn giao
- Dải 3 khối: Dành cho phụ huynh, ảnh thật, Dành cho gia sư
- Tuyên bố lớn 1–2 ngày ghép lớp, lời mời cuối trang, footer

Dữ liệu và kiểm tra: Không có form. Số liệu hiển thị lấy từ mục tiêu dự án (1–2 ngày), không bịa số thống kê hay lời chứng thực.

Các trạng thái phải dựng: Đã đăng nhập: hai nút đổi thành Vào bảng điều khiển. Ảnh lỗi tải: hiện khung màu nền, không vỡ bố cục.

Điều hướng: Vào từ: địa chỉ gốc, quảng bá. Ra: PG-04, PG-02, PG-05. (dùng bảng mã trang → địa chỉ ở prompt nền; liên kết dùng thẻ <a>).

Khung ảnh chờ cần vẽ:
- IMG-01: Vật thể nổi giữa màn mở đầu, kích thước 900×700, nền trong suốt.
- IMG-02: Ảnh thật phụ huynh và học sinh học cùng nhau, kích thước 640×800, dọc.
- IMG-03: Gia sư dạy trực tuyến (cắt nền), kích thước 320×280.
- IMG-04: Ảnh chụp màn hình desktop (khung trình duyệt), kích thước 1200×720.
- IMG-05: Ảnh chụp màn hình di động, kích thước 360×640.
- IMG-11: Ảnh đội ngũ TikTeach (footer / Về chúng tôi), kích thước 960×480.

Tiêu chí chấp nhận (tự kiểm tra trước khi trả lời):
- Người xem nêu được TikTeach làm gì trong 5 giây và bấm đúng nút theo vai trò.
- Mọi nút là <a> hoặc <button>, có focus-visible; tương phản chữ ≥ 4,5:1.
- Ở 375px không có thanh cuộn ngang; wordmark co theo viewport.
Áp dụng đủ R-01..R-17 ở prompt nền. Chữ hiển thị bằng tiếng Việt.
```

#### PG-02 · Tìm kiếm và danh sách bài đăng

```
Tạo trang PG-02 — Tìm kiếm và danh sách bài đăng.
Chế độ giao diện: SẢN PHẨM. Khung điều hướng: Shell CÔNG KHAI. Địa chỉ: /lop-hoc. Vai trò dùng: Khách (chỉ xem), Gia sư (ứng tuyển), Phụ huynh (xem).
Mục đích: Tìm lớp theo môn, cấp lớp, khu vực, hình thức học và học phí.
Chức năng phục vụ: M00.2 Tìm kiếm, lọc bài đăng công khai; M04.1 Xem bài phù hợp và ứng tuyển (1 hồ sơ/lớp).
Truy vết: FR-05, POL02, POL03, POL04, POL32.

Khối nội dung (theo thứ tự từ trên xuống):
- Ô tìm kiếm và bộ lọc: môn học, cấp lớp, khu vực, hình thức học, khoảng học phí
- Danh sách thẻ bài đăng: môn, cấp, khu vực, học phí, nhãn trạng thái, số ứng viên
- Phân trang hoặc nút Xem thêm; chip bộ lọc đang áp dụng có nút xóa

Dữ liệu và kiểm tra: Bộ lọc đồng bộ vào URL (?mon=&cap=&khuvuc=) để chia sẻ và dùng nút Back. Không bao giờ hiển thị số điện thoại (POL32). Khách bấm Ứng tuyển thì chuyển tới đăng nhập rồi quay lại đúng bài.

Các trạng thái phải dựng: Đang tải: skeleton "Đang tải…". Rỗng: "Chưa có lớp phù hợp. Thử bỏ bớt bộ lọc." kèm nút Xóa bộ lọc. Lỗi: thông báo kèm nút Thử lại.

Điều hướng: Vào từ: PG-01, header. Ra: PG-15, PG-05. (dùng bảng mã trang → địa chỉ ở prompt nền; liên kết dùng thẻ <a>).

Khung ảnh chờ cần vẽ:
- IMG-06: Minh họa trạng thái rỗng, kích thước 320×240, nền trong suốt.

Tiêu chí chấp nhận (tự kiểm tra trước khi trả lời):
- Đổi bộ lọc cập nhật URL; Back giữ nguyên bộ lọc.
- HTML trả về không chứa số điện thoại phụ huynh.
- Danh sách 50+ thẻ vẫn cuộn mượt (content-visibility hoặc phân trang).
Áp dụng đủ R-01..R-17 ở prompt nền. Chữ hiển thị bằng tiếng Việt.
```

#### PG-04 · Đăng ký

```
Tạo trang PG-04 — Đăng ký.
Chế độ giao diện: SẢN PHẨM. Khung điều hướng: Shell CÔNG KHAI. Địa chỉ: /dang-ky. Vai trò dùng: Khách.
Mục đích: Tạo tài khoản và chọn vai trò phụ huynh hoặc gia sư với ít bước nhất.
Chức năng phục vụ: M01.1 Đăng ký, chọn vai trò.
Truy vết: FR-01.

Khối nội dung (theo thứ tự từ trên xuống):
- Chọn vai trò (hai thẻ radio có nhãn chữ): Phụ huynh/Học sinh, Gia sư
- Form: họ tên, email, số điện thoại, mật khẩu (yêu cầu hiện ngay dưới ô), đồng ý điều khoản
- Liên kết sang Đăng nhập

Dữ liệu và kiểm tra: Mọi ô có <label>; autocomplete: name, email, tel, new-password; type email/tel. Kiểm tra khi rời ô (không kiểm tra lúc mới focus). Lỗi ngay cạnh ô, đồng thời có tóm tắt lỗi ở đầu form và đưa focus tới đó. Giữ nguyên dữ liệu đã nhập sau khi lỗi (trừ mật khẩu).

Các trạng thái phải dựng: Đang gửi: nút khóa và hiện "Đang tạo tài khoản…". Email trùng: "Email này đã có tài khoản. Đăng nhập?" kèm liên kết.

Điều hướng: Vào từ: PG-01, PG-02. Ra: PG-08 (phụ huynh) hoặc PG-13 (gia sư). (dùng bảng mã trang → địa chỉ ở prompt nền; liên kết dùng thẻ <a>).

Khung ảnh chờ cần vẽ:
- IMG-12: Chọn vai trò: phụ huynh / gia sư, kích thước 240×240 mỗi ảnh.

Tiêu chí chấp nhận (tự kiểm tra trước khi trả lời):
- Hoàn tất bằng bàn phím, không cần chuột.
- Không chặn dán vào ô mật khẩu.
- Tối đa 2 bước (NFR-04).
Áp dụng đủ R-01..R-17 ở prompt nền. Chữ hiển thị bằng tiếng Việt.
```

#### PG-05 · Đăng nhập

```
Tạo trang PG-05 — Đăng nhập.
Chế độ giao diện: SẢN PHẨM. Khung điều hướng: Shell CÔNG KHAI. Địa chỉ: /dang-nhap. Vai trò dùng: Khách.
Mục đích: Vào hệ thống nhanh, đúng nơi theo vai trò.
Chức năng phục vụ: M01.2 Đăng nhập, đăng xuất, đặt lại mật khẩu.
Truy vết: FR-01, NFR-01.

Khối nội dung (theo thứ tự từ trên xuống):
- Email hoặc số điện thoại, mật khẩu, nút hiện/ẩn mật khẩu (aria-label)
- Liên kết Quên mật khẩu, liên kết Đăng ký
- Thông báo tài khoản đang bị tạm hạn chế (POL34): lý do ngắn và cách liên hệ quản trị

Dữ liệu và kiểm tra: autocomplete: username, current-password. Không chặn dán.

Các trạng thái phải dựng: Sai thông tin: "Email hoặc mật khẩu chưa đúng. Kiểm tra lại hoặc đặt lại mật khẩu." Tài khoản hạn chế: hiển thị thông báo thay vì đăng nhập.

Điều hướng: Vào từ: mọi trang cần đăng nhập (giữ địa chỉ để quay lại). Ra: PG-09 (PH), PG-16 (GS), PG-24 (QT). (dùng bảng mã trang → địa chỉ ở prompt nền; liên kết dùng thẻ <a>).

Tiêu chí chấp nhận (tự kiểm tra trước khi trả lời):
- Sau đăng nhập về đúng trang đang cần, không về trang chủ.
- Thông báo lỗi nêu cách khắc phục.
Áp dụng đủ R-01..R-17 ở prompt nền. Chữ hiển thị bằng tiếng Việt.
```

#### PG-08 · Đăng bài tìm gia sư

```
Tạo trang PG-08 — Đăng bài tìm gia sư.
Chế độ giao diện: SẢN PHẨM. Khung điều hướng: Shell PHỤ HUYNH. Địa chỉ: /phu-huynh/dang-bai. Vai trò dùng: Phụ huynh.
Mục đích: Cho phụ huynh đăng nhu cầu đủ thông tin trong tối đa 3 bước.
Chức năng phục vụ: M03.1 Đăng bài nhu cầu đủ thông tin.
Truy vết: FR-02, POL01.

Khối nội dung (theo thứ tự từ trên xuống):
- Stepper 3 bước: Thông tin lớp → Lịch và học phí → Xác nhận (hiển thị "Bước 1/3")
- Form: môn học, cấp lớp, khu vực, hình thức học, lịch học dự kiến, học phí dự kiến, yêu cầu với gia sư
- Cột phải: xem trước bài đăng, nhắc duyệt trong 24 giờ, nhắc số điện thoại chỉ mở sau khi gia sư thanh toán

Dữ liệu và kiểm tra: Mọi trường POL01 bắt buộc; thiếu thì chặn gửi và liệt kê đúng trường thiếu. Ô mô tả phát hiện số điện thoại, đường dẫn mạng xã hội thì cảnh báo ngay (POL02). Tự lưu nháp; cảnh báo khi rời trang chưa lưu. Học phí định dạng vi-VN (200.000 đ).

Các trạng thái phải dựng: Gửi thành công: màn xác nhận "Đã gửi. Quản trị viên sẽ duyệt trong 24 giờ." kèm nút tới PG-09. Lỗi mạng: giữ nguyên dữ liệu, nút Thử lại.

Điều hướng: Vào từ: PG-01, PG-09, sau đăng ký. Ra: PG-09. (dùng bảng mã trang → địa chỉ ở prompt nền; liên kết dùng thẻ <a>).

Khung ảnh chờ cần vẽ:
- IMG-08: Phụ huynh đăng bài bằng điện thoại, kích thước 360×280, nền trong suốt.

Tiêu chí chấp nhận (tự kiểm tra trước khi trả lời):
- Không quá 5 bước từ nút Đăng nhu cầu đến Đã gửi (NFR-04).
- Trường thiếu được liệt kê và focus vào ô đầu tiên lỗi.
- Dữ liệu nháp còn nguyên sau khi tải lại trang.
Áp dụng đủ R-01..R-17 ở prompt nền. Chữ hiển thị bằng tiếng Việt.
```

#### PG-09 · Bài đăng của tôi

```
Tạo trang PG-09 — Bài đăng của tôi.
Chế độ giao diện: SẢN PHẨM. Khung điều hướng: Shell PHỤ HUYNH. Địa chỉ: /phu-huynh/bai-dang. Vai trò dùng: Phụ huynh.
Mục đích: Theo dõi mọi bài đăng và biết việc cần làm tiếp theo.
Chức năng phục vụ: M03.2 Xem, sửa, đóng bài đăng của tôi; C2 Hiển thị trạng thái lớp thống nhất (10 trạng thái).
Truy vết: FR-03, POL33.

Khối nội dung (theo thứ tự từ trên xuống):
- Tab theo trạng thái: Chờ duyệt, Đang tuyển, Đang xử lý, Đã kết thúc (đồng bộ URL)
- Thẻ bài: nhãn trạng thái (chữ + màu), số ứng viên, hạn duyệt còn lại
- Một hành động chính trên mỗi thẻ: Xem ứng viên / Sửa và gửi lại / Xem lịch dạy thử

Dữ liệu và kiểm tra: Bài bị từ chối hiển thị lý do của quản trị viên và nút Sửa và gửi lại. Đóng bài cần xác nhận.

Các trạng thái phải dựng: Rỗng: "Bạn chưa đăng bài nào." + nút Đăng nhu cầu. Đang tải: skeleton.

Điều hướng: Vào từ: PG-05, PG-08. Ra: PG-10, PG-08, PG-11. (dùng bảng mã trang → địa chỉ ở prompt nền; liên kết dùng thẻ <a>).

Khung ảnh chờ cần vẽ:
- IMG-06: Minh họa trạng thái rỗng, kích thước 320×240, nền trong suốt.

Tiêu chí chấp nhận (tự kiểm tra trước khi trả lời):
- Mỗi bài luôn có đúng một nhãn trạng thái theo POL33.
- Đóng bài có bước xác nhận hoặc hoàn tác.
Áp dụng đủ R-01..R-17 ở prompt nền. Chữ hiển thị bằng tiếng Việt.
```

#### PG-10 · Chi tiết bài đăng và ứng viên

```
Tạo trang PG-10 — Chi tiết bài đăng và ứng viên.
Chế độ giao diện: SẢN PHẨM. Khung điều hướng: Shell PHỤ HUYNH. Địa chỉ: /phu-huynh/bai-dang/:id. Vai trò dùng: Phụ huynh.
Mục đích: Xem ứng viên, hiểu vì sao họ phù hợp, chọn tối đa 3 gia sư và xếp ưu tiên.
Chức năng phục vụ: M04.2 Xem danh sách ứng viên và điểm phù hợp; M04.3 Chọn tối đa 3 gia sư, xếp ưu tiên; M04.4 Chốt một gia sư cho một lớp.
Truy vết: FR-05, FR-06, POL05, POL06, POL07, POL35.

Khối nội dung (theo thứ tự từ trên xuống):
- Tóm tắt bài đăng (thu gọn được)
- Thẻ ứng viên: ảnh, tên, trường, điểm uy tín, điểm phù hợp kèm các tiêu chí tạo ra điểm (POL35), học phí mong muốn, nút Xem hồ sơ
- Chọn bằng checkbox, bộ đếm "Đã chọn 2/3" (aria-live polite), khu Xếp thứ tự ưu tiên
- Nút Gửi lựa chọn

Dữ liệu và kiểm tra: Không cho chọn quá 3 (ô còn lại bị vô hiệu hóa kèm lời giải thích). Xếp ưu tiên PHẢI có nút Lên/Xuống thay cho kéo-thả. Không hiển thị số điện thoại.

Các trạng thái phải dựng: Gia sư đã bị lớp khác chốt: thẻ chuyển "Không còn khả dụng". Sau khi gửi: lớp sang "Được chọn", hiển thị thời hạn thanh toán của gia sư. Chưa có ứng viên: "Chưa có gia sư ứng tuyển. Chúng tôi sẽ báo khi có."

Điều hướng: Vào từ: PG-09, PG-20. Ra: PG-03, PG-09. (dùng bảng mã trang → địa chỉ ở prompt nền; liên kết dùng thẻ <a>).

Khung ảnh chờ cần vẽ:
- IMG-07: Ảnh đại diện gia sư (ảnh mẫu), kích thước 144×144, vuông.

Tiêu chí chấp nhận (tự kiểm tra trước khi trả lời):
- Dùng chỉ bàn phím vẫn chọn và xếp được ưu tiên.
- Điểm phù hợp có giải thích tiêu chí, không có tiêu chí cấm (POL35).
- Hai người dùng cùng thao tác: lớp chỉ chốt một gia sư (POL07).
Áp dụng đủ R-01..R-17 ở prompt nền. Chữ hiển thị bằng tiếng Việt.
```

#### PG-11 · Lịch dạy thử (phụ huynh)

```
Tạo trang PG-11 — Lịch dạy thử (phụ huynh).
Chế độ giao diện: SẢN PHẨM. Khung điều hướng: Shell PHỤ HUYNH. Địa chỉ: /phu-huynh/lop/:id/day-thu. Vai trò dùng: Phụ huynh.
Mục đích: Xác nhận hoặc từ chối lịch dạy thử do gia sư đề xuất, hiểu rủi ro hoàn tiền.
Chức năng phục vụ: M06.2 Xác nhận, từ chối lịch; tự xác nhận trước 1 ngày; M06.3 Cảnh báo lịch quá 14 ngày, lưu xác nhận cảnh báo.
Truy vết: FR-08, POL12, POL13, POL14, POL15.

Khối nội dung (theo thứ tự từ trên xuống):
- Thẻ lịch: ngày, giờ, hình thức, địa điểm
- Nút Xác nhận lịch / Từ chối (kèm lý do hoặc đề xuất lại)
- Đồng hồ: "Tự xác nhận nếu không phản hồi trước [ngày]" (POL13)
- Hộp cảnh báo lịch cách ngày mở thông tin quá 14 ngày (POL14)

Dữ liệu và kiểm tra: Khi lịch > 14 ngày: modal bắt buộc đánh dấu "Tôi đã hiểu có thể mất hoặc bị hạn chế quyền hoàn tiền" rồi mới xác nhận; hệ thống lưu việc này (POL15). Hạn chót hiển thị bằng chữ, không chỉ bằng màu.

Các trạng thái phải dựng: Đã tự xác nhận: nhãn "Đã tự xác nhận do chưa phản hồi". Từ chối: gia sư nhận thông báo để đề xuất lại.

Điều hướng: Vào từ: PG-20, PG-09. Ra: PG-12. (dùng bảng mã trang → địa chỉ ở prompt nền; liên kết dùng thẻ <a>).

Tiêu chí chấp nhận (tự kiểm tra trước khi trả lời):
- Không thể xác nhận lịch > 14 ngày nếu chưa đánh dấu hiểu rủi ro.
- Đồng hồ đếm ngược đọc được bằng trình đọc màn hình ở các mốc quan trọng.
Áp dụng đủ R-01..R-17 ở prompt nền. Chữ hiển thị bằng tiếng Việt.
```

#### PG-12 · Xác nhận sau dạy thử

```
Tạo trang PG-12 — Xác nhận sau dạy thử.
Chế độ giao diện: SẢN PHẨM. Khung điều hướng: Shell PHỤ HUYNH. Địa chỉ: /lop/:id/xac-nhan. Vai trò dùng: Phụ huynh và Gia sư (nội dung theo vai trò).
Mục đích: Mỗi bên xác nhận riêng việc có tiếp tục lớp hay không (POL17), chuẩn hóa lý do.
Chức năng phục vụ: M07.1 Xác nhận riêng: tiếp tục hay không; M07.2 Chọn lý do từ danh sách riêng của từng bên.
Truy vết: FR-09, POL17, POL18, POL19, POL20, POL21.

Khối nội dung (theo thứ tự từ trên xuống):
- Tóm tắt buổi dạy thử từ nhật ký (POL16)
- Hai lựa chọn: Tiếp tục / Không tiếp tục
- Nếu không tiếp tục: danh sách lý do dạng radio, danh sách riêng cho phụ huynh và cho gia sư (POL20), thêm Lý do khác (ô văn bản)
- Lý do liên quan đến bên còn lại: bắt buộc mô tả và có thể tải minh chứng (POL21)

Dữ liệu và kiểm tra: Quyết định của bên kia ẩn cho tới khi cả hai đã gửi [đề xuất, cần chủ đầu tư duyệt]. Danh sách lý do lấy từ cấu hình (PG-33).

Các trạng thái phải dựng: Chờ bên còn lại: "Đang chờ [Gia sư/Phụ huynh] xác nhận." Cả hai tiếp tục: lớp sang Dạy chính thức. Một bên từ chối: lớp sang Chờ xử lý (POL22).

Điều hướng: Vào từ: PG-11, PG-18, PG-20. Ra: PG-23, PG-22. (dùng bảng mã trang → địa chỉ ở prompt nền; liên kết dùng thẻ <a>).

Tiêu chí chấp nhận (tự kiểm tra trước khi trả lời):
- Mỗi bên chỉ thấy danh sách lý do của mình.
- Không thể gửi khi thiếu mô tả ở lý do liên quan bên kia.
Áp dụng đủ R-01..R-17 ở prompt nền. Chữ hiển thị bằng tiếng Việt.
```

#### PG-13 · Hồ sơ gia sư (tạo, sửa)

```
Tạo trang PG-13 — Hồ sơ gia sư (tạo, sửa).
Chế độ giao diện: SẢN PHẨM. Khung điều hướng: Shell GIA SƯ. Địa chỉ: /gia-su/ho-so. Vai trò dùng: Gia sư.
Mục đích: Hoàn thiện hồ sơ đạt mức tối thiểu để được ứng tuyển (POL03).
Chức năng phục vụ: M02.1 Tạo, sửa hồ sơ gia sư.
Truy vết: FR-04, POL03.

Khối nội dung (theo thứ tự từ trên xuống):
- Thanh tiến độ hoàn thiện hồ sơ (%) và danh sách mục còn thiếu
- Form: ảnh đại diện, họ tên, trường, chuyên ngành, năm học, môn dạy (chọn nhiều), khu vực, lịch rảnh (lưới tuần), học phí mong muốn, minh chứng
- Nút Lưu; liên kết sang Xác minh OCR

Dữ liệu và kiểm tra: Lưu nháp tự động. Ảnh đại diện có xem trước và cắt vuông. Mục thiếu dẫn tới đúng ô.

Các trạng thái phải dựng: Chưa đủ tối thiểu: nhãn "Chưa thể ứng tuyển — còn thiếu: …".

Điều hướng: Vào từ: PG-04, PG-16, PG-15. Ra: PG-14. (dùng bảng mã trang → địa chỉ ở prompt nền; liên kết dùng thẻ <a>).

Khung ảnh chờ cần vẽ:
- IMG-07: Ảnh đại diện gia sư (ảnh mẫu), kích thước 144×144, vuông.

Tiêu chí chấp nhận (tự kiểm tra trước khi trả lời):
- Tiến độ hồ sơ khớp với điều kiện ứng tuyển thực tế (POL03).
- Ảnh đại diện có alt và không nén méo tỷ lệ.
Áp dụng đủ R-01..R-17 ở prompt nền. Chữ hiển thị bằng tiếng Việt.
```

#### PG-14 · Xác minh căn cước (OCR)

```
Tạo trang PG-14 — Xác minh căn cước (OCR).
Chế độ giao diện: SẢN PHẨM. Khung điều hướng: Shell GIA SƯ. Địa chỉ: /gia-su/xac-minh. Vai trò dùng: Gia sư.
Mục đích: Giúp gia sư chụp đúng ảnh để OCR đối chiếu thành công ngay lần đầu.
Chức năng phục vụ: M02.2 Tải căn cước và đối chiếu OCR; M02.3 Theo dõi trạng thái xác minh.
Truy vết: FR-04.

Khối nội dung (theo thứ tự từ trên xuống):
- Hướng dẫn chụp: ví dụ đúng và sai (đủ sáng, không nghiêng, không chói)
- Tải mặt trước và mặt sau (mobile: mở camera); xem trước
- Kết quả đối chiếu: từng trường Khớp / Không khớp
- Trạng thái: Chờ xử lý, Đã xác minh, Cần bổ sung, Chuyển kiểm duyệt thủ công

Dữ liệu và kiểm tra: Cảnh báo ảnh mờ hoặc nghiêng trước khi gửi (giảm rủi ro OCR đã nêu). Định dạng và dung lượng theo cấu hình. Số căn cước luôn che một phần khi hiển thị.

Các trạng thái phải dựng: Không khớp: nêu trường lệch và cho chụp lại hoặc chuyển quản trị viên. Đang xử lý: "Đang đối chiếu…".

Điều hướng: Vào từ: PG-13. Ra: PG-13, PG-16. (dùng bảng mã trang → địa chỉ ở prompt nền; liên kết dùng thẻ <a>).

Khung ảnh chờ cần vẽ:
- IMG-09: Hướng dẫn chụp căn cước đúng/sai, kích thước 480×300 (x2).

Tiêu chí chấp nhận (tự kiểm tra trước khi trả lời):
- Gia sư biết chính xác phải làm gì khi không khớp.
- Ảnh căn cước không xuất hiện trong URL hay log phía trình duyệt.
Áp dụng đủ R-01..R-17 ở prompt nền. Chữ hiển thị bằng tiếng Việt.
```

#### PG-15 · Chi tiết bài đăng và ứng tuyển

```
Tạo trang PG-15 — Chi tiết bài đăng và ứng tuyển.
Chế độ giao diện: SẢN PHẨM. Khung điều hướng: Shell GIA SƯ. Địa chỉ: /lop-hoc/:id. Vai trò dùng: Gia sư.
Mục đích: Hiểu rõ lớp và gửi một hồ sơ ứng tuyển.
Chức năng phục vụ: M04.1 Xem bài phù hợp và ứng tuyển (1 hồ sơ/lớp).
Truy vết: FR-05, POL03, POL04.

Khối nội dung (theo thứ tự từ trên xuống):
- Chi tiết bài (không có số điện thoại), hạn ứng tuyển
- Checklist điều kiện: hồ sơ đủ mức tối thiểu, tài khoản không bị hạn chế (POL03)
- Ô giới thiệu bản thân, chọn lịch có thể dạy
- Nút Gửi ứng tuyển

Dữ liệu và kiểm tra: Một gia sư một hồ sơ cho một lớp (POL04): nếu đã ứng tuyển, nút đổi thành nhãn Đã ứng tuyển.

Các trạng thái phải dựng: Chưa đủ điều kiện: liệt kê mục thiếu và liên kết tới PG-13 hoặc PG-14. Lớp đã đóng: "Lớp này đã có gia sư."

Điều hướng: Vào từ: PG-02. Ra: PG-16. (dùng bảng mã trang → địa chỉ ở prompt nền; liên kết dùng thẻ <a>).

Tiêu chí chấp nhận (tự kiểm tra trước khi trả lời):
- Không thể gửi hai hồ sơ cho cùng một lớp.
- Điều kiện thiếu có liên kết đi thẳng tới nơi sửa.
Áp dụng đủ R-01..R-17 ở prompt nền. Chữ hiển thị bằng tiếng Việt.
```

#### PG-16 · Lớp của tôi (gia sư)

```
Tạo trang PG-16 — Lớp của tôi (gia sư).
Chế độ giao diện: SẢN PHẨM. Khung điều hướng: Shell GIA SƯ. Địa chỉ: /gia-su/lop-cua-toi. Vai trò dùng: Gia sư.
Mục đích: Bảng điều khiển của gia sư: mỗi lớp ở đâu và việc cần làm tiếp theo.
Chức năng phục vụ: M04.5 Theo dõi lớp của tôi theo trạng thái; C2 Hiển thị trạng thái lớp thống nhất (10 trạng thái).
Truy vết: POL33.

Khối nội dung (theo thứ tự từ trên xuống):
- Tab: Đã ứng tuyển, Chờ thanh toán, Chờ dạy thử, Đang dạy, Chờ xử lý, Đã kết thúc hoặc hủy
- Thẻ lớp: nhãn trạng thái POL33, mốc thời hạn gần nhất, ĐÚNG MỘT nút hành động chính theo trạng thái

Dữ liệu và kiểm tra: Nút chính theo trạng thái: Được chọn → Thanh toán phí; Đã mở thông tin → Ghi lịch dạy thử; Chờ dạy thử → Xem lịch; Dạy chính thức → Đánh giá.

Các trạng thái phải dựng: Rỗng: "Bạn chưa ứng tuyển lớp nào." + nút Tìm lớp.

Điều hướng: Vào từ: PG-05, PG-15. Ra: PG-17, PG-18, PG-12, PG-23. (dùng bảng mã trang → địa chỉ ở prompt nền; liên kết dùng thẻ <a>).

Khung ảnh chờ cần vẽ:
- IMG-06: Minh họa trạng thái rỗng, kích thước 320×240, nền trong suốt.

Tiêu chí chấp nhận (tự kiểm tra trước khi trả lời):
- Mỗi lớp chỉ có một nút hành động chính.
- Hạn thanh toán hiển thị chữ "Còn …" ngay trên thẻ.
Áp dụng đủ R-01..R-17 ở prompt nền. Chữ hiển thị bằng tiếng Việt.
```

#### PG-17 · Thanh toán phí nhận lớp

```
Tạo trang PG-17 — Thanh toán phí nhận lớp.
Chế độ giao diện: SẢN PHẨM. Khung điều hướng: Shell GIA SƯ. Địa chỉ: /gia-su/lop/:id/thanh-toan. Vai trò dùng: Gia sư.
Mục đích: Thanh toán trong thời hạn để mở thông tin liên hệ phụ huynh.
Chức năng phục vụ: M05.1 Thanh toán phí nhận lớp trong thời hạn; M05.2 Mở số điện thoại phụ huynh sau thanh toán.
Truy vết: FR-07, POL08, POL09, POL10, POL32.

Khối nội dung (theo thứ tự từ trên xuống):
- Tóm tắt lớp và số tiền phí (tham số cấu hình)
- Đồng hồ thời hạn (ví dụ 12 giờ từ lúc nhận thông báo – POL09)
- Phương thức thanh toán, nút "Thanh toán [số tiền]"
- Sau thành công: biên lai, số điện thoại phụ huynh (Gọi / Sao chép), nhắc ghi lịch dạy thử

Dữ liệu và kiểm tra: Nút khóa và hiện "Đang thanh toán…" khi đang xử lý để chống bấm đúp. Số tiền dùng định dạng vi-VN. Hệ thống lưu thời điểm mở thông tin (POL10).

Các trạng thái phải dựng: Quá hạn: "Yêu cầu đã hết hiệu lực" + vì sao và bước tiếp theo (POL09). Thanh toán lỗi: giữ nguyên trang, nêu cách xử lý, không mất thời hạn còn lại. Số điện thoại chỉ hiển thị khi giao dịch hợp lệ (POL08, POL32).

Điều hướng: Vào từ: PG-16, PG-20. Ra: PG-18. (dùng bảng mã trang → địa chỉ ở prompt nền; liên kết dùng thẻ <a>).

Tiêu chí chấp nhận (tự kiểm tra trước khi trả lời):
- Không thể thấy số điện thoại trước khi thanh toán thành công (kiểm tra cả mã nguồn trang).
- Bấm đúp không tạo hai giao dịch.
Áp dụng đủ R-01..R-17 ở prompt nền. Chữ hiển thị bằng tiếng Việt.
```

#### PG-18 · Lịch dạy thử và nhật ký (gia sư)

```
Tạo trang PG-18 — Lịch dạy thử và nhật ký (gia sư).
Chế độ giao diện: SẢN PHẨM. Khung điều hướng: Shell GIA SƯ. Địa chỉ: /gia-su/lop/:id/day-thu. Vai trò dùng: Gia sư.
Mục đích: Ghi lịch dạy thử lên hệ thống và lưu nhật ký sau mỗi buổi.
Chức năng phục vụ: M06.1 Ghi lịch dạy thử; M06.3 Cảnh báo lịch quá 14 ngày, lưu xác nhận cảnh báo; M06.4 Ghi nhật ký buổi dạy thử.
Truy vết: FR-08, POL11, POL14, POL15, POL16.

Khối nội dung (theo thứ tự từ trên xuống):
- Form lịch: ngày, giờ, hình thức, địa điểm
- Cảnh báo nếu lịch cách ngày mở thông tin quá 14 ngày (POL14)
- Trạng thái xác nhận của phụ huynh
- Nhật ký buổi: thời gian, nội dung, nhận xét, trạng thái hoàn thành (POL16)

Dữ liệu và kiểm tra: Không cho chọn ngày trong quá khứ. Khi lịch > 14 ngày: yêu cầu xác nhận đã đọc cảnh báo, hệ thống lưu (POL15).

Các trạng thái phải dựng: Phụ huynh từ chối: hiển thị lý do và nút Đề xuất lịch mới.

Điều hướng: Vào từ: PG-17, PG-16. Ra: PG-12. (dùng bảng mã trang → địa chỉ ở prompt nền; liên kết dùng thẻ <a>).

Tiêu chí chấp nhận (tự kiểm tra trước khi trả lời):
- Ngày giờ hiển thị đúng định dạng vi-VN và múi giờ người dùng.
Áp dụng đủ R-01..R-17 ở prompt nền. Chữ hiển thị bằng tiếng Việt.
```

#### PG-24 · Bảng điều khiển quản trị

```
Tạo trang PG-24 — Bảng điều khiển quản trị.
Chế độ giao diện: SẢN PHẨM. Khung điều hướng: Shell QUẢN TRỊ VIÊN. Địa chỉ: /quan-tri. Vai trò dùng: Quản trị viên.
Mục đích: Cho quản trị viên thấy ngay việc nào cần xử lý trước.
Chức năng phục vụ: M10.5 Tổng quan hàng chờ xử lý.
Truy vết: FR-13.

Khối nội dung (theo thứ tự từ trên xuống):
- Bốn thẻ hàng chờ: bài chờ duyệt (kèm số sắp quá hạn), hồ sơ chờ OCR thủ công, lớp chờ xử lý sau dạy thử, khiếu nại đang mở
- Mỗi thẻ dẫn tới trang xử lý
- Hoạt động gần đây

Dữ liệu và kiểm tra: Mức khẩn cấp thể hiện bằng chữ ("Còn 3 giờ") và màu cảnh báo, không chỉ bằng màu.

Các trạng thái phải dựng: Không còn việc: "Không có mục nào cần xử lý."

Điều hướng: Vào từ: PG-05. Ra: PG-25, PG-26, PG-27, PG-29. (dùng bảng mã trang → địa chỉ ở prompt nền; liên kết dùng thẻ <a>).

Khung ảnh chờ cần vẽ:
- IMG-10: Banner đội ngũ vận hành, kích thước 960×200.

Tiêu chí chấp nhận (tự kiểm tra trước khi trả lời):
- Số trên thẻ khớp số mục trong trang đích.
Áp dụng đủ R-01..R-17 ở prompt nền. Chữ hiển thị bằng tiếng Việt.
```

#### PG-25 · Duyệt bài đăng

```
Tạo trang PG-25 — Duyệt bài đăng.
Chế độ giao diện: SẢN PHẨM. Khung điều hướng: Shell QUẢN TRỊ VIÊN. Địa chỉ: /quan-tri/bai-dang. Vai trò dùng: Quản trị viên.
Mục đích: Duyệt bài trong 24 giờ, từ chối kèm lý do, xử lý nội dung vi phạm.
Chức năng phục vụ: M03.3 Duyệt bài trong 24 giờ, từ chối kèm lý do; M03.4 Cảnh báo, gỡ bài, chặn tài khoản vi phạm.
Truy vết: FR-02, POL02, POL36.

Khối nội dung (theo thứ tự từ trên xuống):
- Bảng hàng chờ: bài, khu vực, học phí, thời hạn còn lại
- Chi tiết bài bên cạnh
- Hành động: Duyệt / Yêu cầu sửa / Từ chối (bắt buộc ghi lý do) / Cảnh báo hoặc chặn tài khoản (chọn mức độ, POL36)

Dữ liệu và kiểm tra: Từ chối bắt buộc lý do (FR-02). Chặn tài khoản cần xác nhận và hiển thị hệ quả. Cột sắp xếp có thể bấm bằng bàn phím.

Các trạng thái phải dựng: Rỗng: "Không có bài chờ duyệt."

Điều hướng: Vào từ: PG-24. Ra: PG-30. (dùng bảng mã trang → địa chỉ ở prompt nền; liên kết dùng thẻ <a>).

Tiêu chí chấp nhận (tự kiểm tra trước khi trả lời):
- Không thể từ chối mà không có lý do.
- Thao tác chặn tài khoản có bước xác nhận.
Áp dụng đủ R-01..R-17 ở prompt nền. Chữ hiển thị bằng tiếng Việt.
```

#### PG-26 · Duyệt hồ sơ gia sư (OCR)

```
Tạo trang PG-26 — Duyệt hồ sơ gia sư (OCR).
Chế độ giao diện: SẢN PHẨM. Khung điều hướng: Shell QUẢN TRỊ VIÊN. Địa chỉ: /quan-tri/ho-so. Vai trò dùng: Quản trị viên.
Mục đích: Xử lý các hồ sơ OCR không khớp bằng cách đối chiếu thủ công.
Chức năng phục vụ: M02.4 Duyệt thủ công hồ sơ không khớp OCR.
Truy vết: FR-04.

Khối nội dung (theo thứ tự từ trên xuống):
- Hàng chờ hồ sơ
- So sánh song song: ảnh căn cước và thông tin khai báo, trường lệch gắn nhãn Không khớp
- Hành động: Duyệt / Yêu cầu bổ sung / Từ chối (ghi lý do)

Dữ liệu và kiểm tra: Ảnh căn cước chỉ hiển thị cho quản trị viên có quyền; mọi lần xem được lưu vết (POL30).

Các trạng thái phải dựng: Rỗng: "Không có hồ sơ chờ."

Điều hướng: Vào từ: PG-24. Ra: —. (dùng bảng mã trang → địa chỉ ở prompt nền; liên kết dùng thẻ <a>).

Tiêu chí chấp nhận (tự kiểm tra trước khi trả lời):
- Mỗi lần mở ảnh căn cước đều có nhật ký.
Áp dụng đủ R-01..R-17 ở prompt nền. Chữ hiển thị bằng tiếng Việt.
```

### Nhóm P2 — Xử lý ngoại lệ và tin cậy (hoàn tiền, khiếu nại, đánh giá, thông báo)

#### PG-03 · Hồ sơ công khai của gia sư

```
Tạo trang PG-03 — Hồ sơ công khai của gia sư.
Chế độ giao diện: SẢN PHẨM. Khung điều hướng: Shell CÔNG KHAI. Địa chỉ: /gia-su/:id. Vai trò dùng: Khách, Phụ huynh, Gia sư.
Mục đích: Giúp phụ huynh đánh giá gia sư trước khi chọn: uy tín, kinh nghiệm, đánh giá thật.
Chức năng phục vụ: M00.3 Xem hồ sơ công khai của gia sư; M09.2 Xem điểm uy tín và lịch sử đánh giá.
Truy vết: FR-12, POL29, POL32.

Khối nội dung (theo thứ tự từ trên xuống):
- Ảnh đại diện, tên, trường, chuyên ngành, huy hiệu Đã xác minh OCR
- Môn dạy, khu vực, lịch rảnh, mức học phí mong muốn
- Điểm uy tín và số lớp đã hoàn thành
- Danh sách đánh giá từ phụ huynh (sao + nhận xét)

Dữ liệu và kiểm tra: Không hiển thị số căn cước, số điện thoại. Điểm uy tín hiển thị kèm yếu tố cấu thành (POL29).

Các trạng thái phải dựng: Chưa có đánh giá: "Chưa có đánh giá nào." Hồ sơ đang bị hạn chế: ẩn khỏi tìm kiếm, người xem trực tiếp thấy thông báo.

Điều hướng: Vào từ: PG-10, PG-02. Ra: quay lại trang trước. (dùng bảng mã trang → địa chỉ ở prompt nền; liên kết dùng thẻ <a>).

Khung ảnh chờ cần vẽ:
- IMG-07: Ảnh đại diện gia sư (ảnh mẫu), kích thước 144×144, vuông.

Tiêu chí chấp nhận (tự kiểm tra trước khi trả lời):
- Không lộ dữ liệu định danh nhạy cảm.
- Huy hiệu xác minh có chữ, không chỉ màu hoặc biểu tượng.
Áp dụng đủ R-01..R-17 ở prompt nền. Chữ hiển thị bằng tiếng Việt.
```

#### PG-06 · Quên và đặt lại mật khẩu

```
Tạo trang PG-06 — Quên và đặt lại mật khẩu.
Chế độ giao diện: SẢN PHẨM. Khung điều hướng: Shell CÔNG KHAI. Địa chỉ: /quen-mat-khau. Vai trò dùng: Khách.
Mục đích: Khôi phục quyền truy cập mà không lộ việc email có tồn tại hay không.
Chức năng phục vụ: M01.2 Đăng nhập, đăng xuất, đặt lại mật khẩu.
Truy vết: FR-01, NFR-01.

Khối nội dung (theo thứ tự từ trên xuống):
- Bước 1: nhập email
- Bước 2: thông báo "Nếu email tồn tại, chúng tôi đã gửi hướng dẫn"
- Bước 3: trang đặt mật khẩu mới (có hiệu lực giới hạn thời gian)

Dữ liệu và kiểm tra: Không phân biệt phản hồi giữa email có và không có tài khoản.

Các trạng thái phải dựng: Liên kết hết hạn: giải thích và nút Gửi lại.

Điều hướng: Vào từ: PG-05. Ra: PG-05. (dùng bảng mã trang → địa chỉ ở prompt nền; liên kết dùng thẻ <a>).

Tiêu chí chấp nhận (tự kiểm tra trước khi trả lời):
- Thông điệp không tiết lộ tài khoản có tồn tại.
- Mật khẩu mới áp dụng cùng quy tắc như đăng ký.
Áp dụng đủ R-01..R-17 ở prompt nền. Chữ hiển thị bằng tiếng Việt.
```

#### PG-19 · Giao dịch và hoàn tiền (gia sư)

```
Tạo trang PG-19 — Giao dịch và hoàn tiền (gia sư).
Chế độ giao diện: SẢN PHẨM. Khung điều hướng: Shell GIA SƯ. Địa chỉ: /gia-su/giao-dich. Vai trò dùng: Gia sư.
Mục đích: Xem lịch sử phí đã trả, biên lai và yêu cầu hoàn tiền khi đủ điều kiện.
Chức năng phục vụ: M05.3 Xem lịch sử giao dịch và biên lai; M07.3 Yêu cầu và theo dõi hoàn tiền.
Truy vết: FR-07, FR-09, POL24, POL25.

Khối nội dung (theo thứ tự từ trên xuống):
- Bảng giao dịch: ngày, lớp, số tiền, trạng thái
- Biên lai
- Nút Yêu cầu hoàn tiền (chỉ hiện khi đủ điều kiện POL24)
- Giải thích giới hạn 14 ngày (POL25) và liên kết Gửi khiếu nại

Dữ liệu và kiểm tra: Số tiền căn phải, tabular-nums. Trạng thái yêu cầu hoàn tiền có mốc thời gian.

Các trạng thái phải dựng: Quá 14 ngày: nút bị thay bằng giải thích và liên kết khiếu nại (quản trị viên có thể xem xét ngoại lệ).

Điều hướng: Vào từ: menu. Ra: PG-22. (dùng bảng mã trang → địa chỉ ở prompt nền; liên kết dùng thẻ <a>).

Tiêu chí chấp nhận (tự kiểm tra trước khi trả lời):
- Không có nút Hoàn tiền khi không đủ điều kiện; luôn nêu lý do.
Áp dụng đủ R-01..R-17 ở prompt nền. Chữ hiển thị bằng tiếng Việt.
```

#### PG-20 · Trung tâm thông báo

```
Tạo trang PG-20 — Trung tâm thông báo.
Chế độ giao diện: SẢN PHẨM. Khung điều hướng: Shell theo vai trò đang đăng nhập (Phụ huynh hoặc Gia sư). Địa chỉ: /thong-bao. Vai trò dùng: Phụ huynh, Gia sư, Quản trị viên.
Mục đích: Mọi bước đều có thông báo: ai làm gì, hạn khi nào.
Chức năng phục vụ: M10.1 Thông báo trong ứng dụng theo từng bước.
Truy vết: FR-11, POL06, POL12.

Khối nội dung (theo thứ tự từ trên xuống):
- Danh sách thông báo theo thời gian: người nhận, việc cần làm, thời hạn
- Lọc Chưa đọc / Tất cả; đánh dấu đã đọc
- Chuông trên header có nhãn chữ và số chưa đọc

Dữ liệu và kiểm tra: Số chưa đọc cập nhật qua aria-live polite. Mỗi thông báo là liên kết tới đúng trang xử lý.

Các trạng thái phải dựng: Rỗng: "Chưa có thông báo."

Điều hướng: Vào từ: header. Ra: trang xử lý tương ứng. (dùng bảng mã trang → địa chỉ ở prompt nền; liên kết dùng thẻ <a>).

Tiêu chí chấp nhận (tự kiểm tra trước khi trả lời):
- Mỗi thông báo mở thẳng đúng màn hình cần xử lý.
Áp dụng đủ R-01..R-17 ở prompt nền. Chữ hiển thị bằng tiếng Việt.
```

#### PG-21 · Tin nhắn trong lớp

```
Tạo trang PG-21 — Tin nhắn trong lớp.
Chế độ giao diện: SẢN PHẨM. Khung điều hướng: Shell theo vai trò đang đăng nhập (Phụ huynh hoặc Gia sư). Địa chỉ: /lop/:id/tin-nhan. Vai trò dùng: Phụ huynh, Gia sư.
Mục đích: Trao đổi trong phạm vi một lớp, có lưu vết.
Chức năng phục vụ: M10.2 Nhắn tin giữa các bên trong lớp.
Truy vết: FR-11.

Khối nội dung (theo thứ tự từ trên xuống):
- Khung hội thoại theo lớp
- Ô nhập (nhãn chữ), nút Gửi

Dữ liệu và kiểm tra: Chỉ mở khi lớp ở trạng thái Đã mở thông tin trở đi [đề xuất]. Tin nhắn có thời điểm và lưu vết (POL30).

Các trạng thái phải dựng: Chưa mở: giải thích điều kiện. Gửi lỗi: giữ nội dung, nút Gửi lại.

Điều hướng: Vào từ: PG-16, PG-09. Ra: —. (dùng bảng mã trang → địa chỉ ở prompt nền; liên kết dùng thẻ <a>).

Tiêu chí chấp nhận (tự kiểm tra trước khi trả lời):
- Tin nhắn mới được thông báo cho trình đọc màn hình (aria-live polite).
Áp dụng đủ R-01..R-17 ở prompt nền. Chữ hiển thị bằng tiếng Việt.
```

#### PG-22 · Khiếu nại

```
Tạo trang PG-22 — Khiếu nại.
Chế độ giao diện: SẢN PHẨM. Khung điều hướng: Shell theo vai trò đang đăng nhập (Phụ huynh hoặc Gia sư). Địa chỉ: /khieu-nai. Vai trò dùng: Phụ huynh, Gia sư.
Mục đích: Gửi khiếu nại kèm bằng chứng và theo dõi kết quả.
Chức năng phục vụ: M08.1 Gửi khiếu nại kèm bằng chứng; M08.2 Bổ sung thông tin khi thiếu; M08.4 Theo dõi trạng thái khiếu nại.
Truy vết: FR-10, POL26, POL27.

Khối nội dung (theo thứ tự từ trên xuống):
- Danh sách khiếu nại của tôi và trạng thái
- Form: lớp liên quan, loại vấn đề, mô tả, tải bằng chứng (ảnh tin nhắn, lịch sử cuộc gọi, biên lai, ghi chú buổi học)
- Khu Yêu cầu bổ sung khi quản trị viên cần thêm thông tin

Dữ liệu và kiểm tra: Mô tả bắt buộc; bằng chứng khuyến khích (POL26, POL27). Giữ dữ liệu khi lỗi.

Các trạng thái phải dựng: Thiếu thông tin: hiển thị yêu cầu bổ sung nổi bật. Đã giải quyết: hiển thị kết luận và ngày.

Điều hướng: Vào từ: PG-12, PG-19, menu. Ra: —. (dùng bảng mã trang → địa chỉ ở prompt nền; liên kết dùng thẻ <a>).

Tiêu chí chấp nhận (tự kiểm tra trước khi trả lời):
- Người dùng luôn thấy khiếu nại đang ở bước nào.
Áp dụng đủ R-01..R-17 ở prompt nền. Chữ hiển thị bằng tiếng Việt.
```

#### PG-23 · Đánh giá và điểm uy tín

```
Tạo trang PG-23 — Đánh giá và điểm uy tín.
Chế độ giao diện: SẢN PHẨM. Khung điều hướng: Shell theo vai trò đang đăng nhập (Phụ huynh hoặc Gia sư). Địa chỉ: /danh-gia. Vai trò dùng: Phụ huynh, Gia sư.
Mục đích: Đánh giá bên còn lại sau lớp và xem điểm uy tín của mình.
Chức năng phục vụ: M09.1 Đánh giá sao và nhận xét bên còn lại; M09.2 Xem điểm uy tín và lịch sử đánh giá.
Truy vết: FR-12, POL28, POL29.

Khối nội dung (theo thứ tự từ trên xuống):
- Danh sách lớp đủ điều kiện đánh giá (POL28)
- Form: chấm sao 1–5 (nhóm radio có nhãn chữ), nhận xét
- Điểm uy tín của tôi và các yếu tố cấu thành (POL29)

Dữ liệu và kiểm tra: Chỉ người đã tham gia lớp mới thấy form đánh giá.

Các trạng thái phải dựng: Chưa có lớp đủ điều kiện: giải thích khi nào được đánh giá.

Điều hướng: Vào từ: PG-12, PG-16. Ra: —. (dùng bảng mã trang → địa chỉ ở prompt nền; liên kết dùng thẻ <a>).

Tiêu chí chấp nhận (tự kiểm tra trước khi trả lời):
- Chấm sao dùng được bằng bàn phím và có nhãn chữ.
Áp dụng đủ R-01..R-17 ở prompt nền. Chữ hiển thị bằng tiếng Việt.
```

#### PG-27 · Xử lý sau dạy thử và hoàn tiền

```
Tạo trang PG-27 — Xử lý sau dạy thử và hoàn tiền.
Chế độ giao diện: SẢN PHẨM. Khung điều hướng: Shell QUẢN TRỊ VIÊN. Địa chỉ: /quan-tri/sau-day-thu. Vai trò dùng: Quản trị viên.
Mục đích: Phân loại lý do từ chối và quyết định hoàn tiền hoặc hủy lớp.
Chức năng phục vụ: M07.4 Phân loại lý do, quyết định hoàn tiền.
Truy vết: FR-09, POL22, POL24, POL25.

Khối nội dung (theo thứ tự từ trên xuống):
- Danh sách lớp Chờ xử lý
- Chi tiết: quyết định hai bên, lý do, minh chứng
- Quyết định: hoàn tiền / không hoàn / hủy lớp / mở lại; ghi chú
- Ngoại lệ sau 14 ngày (POL25) cần xác nhận riêng

Dữ liệu và kiểm tra: Hệ thống không tự kết luận lỗi (POL23); quyết định do quản trị viên ghi rõ.

Các trạng thái phải dựng: Rỗng: "Không có lớp chờ xử lý."

Điều hướng: Vào từ: PG-24. Ra: PG-29. (dùng bảng mã trang → địa chỉ ở prompt nền; liên kết dùng thẻ <a>).

Tiêu chí chấp nhận (tự kiểm tra trước khi trả lời):
- Mọi quyết định hoàn tiền đều có người ra quyết định và lý do.
Áp dụng đủ R-01..R-17 ở prompt nền. Chữ hiển thị bằng tiếng Việt.
```

#### PG-28 · Giao dịch (quản trị)

```
Tạo trang PG-28 — Giao dịch (quản trị).
Chế độ giao diện: SẢN PHẨM. Khung điều hướng: Shell QUẢN TRỊ VIÊN. Địa chỉ: /quan-tri/giao-dich. Vai trò dùng: Quản trị viên.
Mục đích: Tra cứu và đối soát giao dịch phí nhận lớp.
Chức năng phục vụ: M05.4 Tra cứu, đối soát giao dịch.
Truy vết: FR-07.

Khối nội dung (theo thứ tự từ trên xuống):
- Bảng giao dịch có lọc theo ngày, trạng thái, gia sư
- Chi tiết biên lai

Dữ liệu và kiểm tra: Số tiền tabular-nums, căn phải. Bảng dài dùng phân trang hoặc cuộn ảo.

Các trạng thái phải dựng: Rỗng: "Không có giao dịch khớp bộ lọc."

Điều hướng: Vào từ: menu. Ra: —. (dùng bảng mã trang → địa chỉ ở prompt nền; liên kết dùng thẻ <a>).

Tiêu chí chấp nhận (tự kiểm tra trước khi trả lời):
- Lọc đồng bộ URL; xuất được kết quả đã lọc.
Áp dụng đủ R-01..R-17 ở prompt nền. Chữ hiển thị bằng tiếng Việt.
```

#### PG-29 · Xử lý khiếu nại (quản trị)

```
Tạo trang PG-29 — Xử lý khiếu nại (quản trị).
Chế độ giao diện: SẢN PHẨM. Khung điều hướng: Shell QUẢN TRỊ VIÊN. Địa chỉ: /quan-tri/khieu-nai. Vai trò dùng: Quản trị viên.
Mục đích: Đánh giá minh chứng và kết luận khiếu nại.
Chức năng phục vụ: M08.3 Đánh giá minh chứng, ra quyết định.
Truy vết: FR-10, POL23.

Khối nội dung (theo thứ tự từ trên xuống):
- Hàng chờ khiếu nại
- Chi tiết: mô tả, bằng chứng xem được
- Hành động: Yêu cầu bổ sung / Đánh giá tính xác thực / Kết luận

Dữ liệu và kiểm tra: Hệ thống không tự kết luận lỗi (POL23). Kết luận ghi người ra quyết định và thời điểm.

Các trạng thái phải dựng: Rỗng: "Không có khiếu nại đang mở."

Điều hướng: Vào từ: PG-24, PG-27. Ra: —. (dùng bảng mã trang → địa chỉ ở prompt nền; liên kết dùng thẻ <a>).

Tiêu chí chấp nhận (tự kiểm tra trước khi trả lời):
- Mọi kết luận có lưu vết.
Áp dụng đủ R-01..R-17 ở prompt nền. Chữ hiển thị bằng tiếng Việt.
```

#### PG-31 · Báo cáo thống kê

```
Tạo trang PG-31 — Báo cáo thống kê.
Chế độ giao diện: SẢN PHẨM. Khung điều hướng: Shell QUẢN TRỊ VIÊN. Địa chỉ: /quan-tri/bao-cao. Vai trò dùng: Quản trị viên.
Mục đích: Theo dõi hiệu quả vận hành (POL31).
Chức năng phục vụ: M10.3 Báo cáo thống kê; M10.4 Xuất báo cáo.
Truy vết: FR-13, POL31.

Khối nội dung (theo thứ tự từ trên xuống):
- Bộ lọc thời gian
- Chỉ số: bài đăng, ứng tuyển, giao dịch, hoàn tiền, khiếu nại, đánh giá, tỷ lệ chốt lớp
- Biểu đồ có bảng dữ liệu thay thế
- Nút Xuất báo cáo

Dữ liệu và kiểm tra: Biểu đồ không dùng riêng màu để phân biệt (kèm nhãn, mẫu nét). Số định dạng vi-VN.

Các trạng thái phải dựng: Chưa có dữ liệu: "Chưa có số liệu trong khoảng này."

Điều hướng: Vào từ: PG-24. Ra: —. (dùng bảng mã trang → địa chỉ ở prompt nền; liên kết dùng thẻ <a>).

Tiêu chí chấp nhận (tự kiểm tra trước khi trả lời):
- Mỗi biểu đồ có bảng số liệu tương đương để trình đọc màn hình truy cập.
Áp dụng đủ R-01..R-17 ở prompt nền. Chữ hiển thị bằng tiếng Việt.
```

#### PG-34 · Trang lỗi, không có quyền, bảo trì

```
Tạo trang PG-34 — Trang lỗi, không có quyền, bảo trì.
Chế độ giao diện: SẢN PHẨM. Khung điều hướng: Shell theo ngữ cảnh (công khai hoặc vai trò đang đăng nhập). Địa chỉ: /403, /404, /500, /bao-tri. Vai trò dùng: Mọi vai trò.
Mục đích: Khi có sự cố, người dùng biết chuyện gì xảy ra và nên làm gì.
Chức năng phục vụ: M01.3 Phân quyền theo ba vai trò; C3 Xử lý lỗi, không có quyền, bảo trì.
Truy vết: FR-01, NFR-01, NFR-03.

Khối nội dung (theo thứ tự từ trên xuống):
- Thông điệp ngắn nêu sự việc
- Việc nên làm tiếp theo
- Nút Về trang phù hợp với vai trò

Dữ liệu và kiểm tra: Không lộ chi tiết kỹ thuật nội bộ.

Các trạng thái phải dựng: Bảo trì có kế hoạch: hiện thời điểm dự kiến mở lại.

Điều hướng: Vào từ: mọi nơi. Ra: PG-01 hoặc trang chủ của vai trò. (dùng bảng mã trang → địa chỉ ở prompt nền; liên kết dùng thẻ <a>).

Tiêu chí chấp nhận (tự kiểm tra trước khi trả lời):
- Mỗi mã lỗi có lời giải thích và lối thoát; không có trang cụt.
Áp dụng đủ R-01..R-17 ở prompt nền. Chữ hiển thị bằng tiếng Việt.
```

### Nhóm P3 — Quản trị mở rộng và cấu hình

#### PG-07 · Cài đặt tài khoản

```
Tạo trang PG-07 — Cài đặt tài khoản.
Chế độ giao diện: SẢN PHẨM. Khung điều hướng: Shell theo vai trò đang đăng nhập (Phụ huynh hoặc Gia sư). Địa chỉ: /cai-dat. Vai trò dùng: Phụ huynh, Gia sư.
Mục đích: Sửa thông tin cá nhân, đổi mật khẩu, chọn nhận thông báo.
Chức năng phục vụ: M01.4 Cài đặt tài khoản.
Truy vết: FR-01.

Khối nội dung (theo thứ tự từ trên xuống):
- Thông tin cá nhân
- Đổi mật khẩu (yêu cầu mật khẩu cũ)
- Tùy chọn nhận thông báo

Dữ liệu và kiểm tra: Cảnh báo khi rời trang có thay đổi chưa lưu. Lưu xong có xác nhận rõ ràng (aria-live polite).

Các trạng thái phải dựng: Lưu thất bại: giữ nguyên dữ liệu, nêu lý do.

Điều hướng: Vào từ: menu tài khoản. Ra: quay lại. (dùng bảng mã trang → địa chỉ ở prompt nền; liên kết dùng thẻ <a>).

Tiêu chí chấp nhận (tự kiểm tra trước khi trả lời):
- Thay đổi chưa lưu không bị mất âm thầm.
Áp dụng đủ R-01..R-17 ở prompt nền. Chữ hiển thị bằng tiếng Việt.
```

#### PG-30 · Quản lý tài khoản (quản trị)

```
Tạo trang PG-30 — Quản lý tài khoản (quản trị).
Chế độ giao diện: SẢN PHẨM. Khung điều hướng: Shell QUẢN TRỊ VIÊN. Địa chỉ: /quan-tri/tai-khoan. Vai trò dùng: Quản trị viên.
Mục đích: Rà soát hành vi bất thường, tạm hạn chế và mở lại tài khoản (POL34, POL36).
Chức năng phục vụ: M01.5 Rà soát, tạm hạn chế, mở lại tài khoản; M09.3 Cập nhật điểm uy tín, ghi nhận vi phạm.
Truy vết: FR-12, POL29, POL34, POL36.

Khối nội dung (theo thứ tự từ trên xuống):
- Tìm tài khoản
- Trạng thái: Bình thường / Cảnh báo / Tạm hạn chế / Chặn
- Lịch sử vi phạm và điểm uy tín
- Hành động có xác nhận

Dữ liệu và kiểm tra: Không khóa vĩnh viễn khi chưa xác minh (POL34).

Các trạng thái phải dựng: Không có kết quả: gợi ý đổi từ khóa.

Điều hướng: Vào từ: PG-25. Ra: —. (dùng bảng mã trang → địa chỉ ở prompt nền; liên kết dùng thẻ <a>).

Tiêu chí chấp nhận (tự kiểm tra trước khi trả lời):
- Chặn vĩnh viễn yêu cầu hai bước xác nhận và ghi lý do.
Áp dụng đủ R-01..R-17 ở prompt nền. Chữ hiển thị bằng tiếng Việt.
```

#### PG-32 · Nhật ký thao tác

```
Tạo trang PG-32 — Nhật ký thao tác.
Chế độ giao diện: SẢN PHẨM. Khung điều hướng: Shell QUẢN TRỊ VIÊN. Địa chỉ: /quan-tri/nhat-ky. Vai trò dùng: Quản trị viên.
Mục đích: Tra cứu ai làm gì, lúc nào (POL30).
Chức năng phục vụ: C1 Lưu vết mọi thao tác quan trọng.
Truy vết: NFR-01, POL30.

Khối nội dung (theo thứ tự từ trên xuống):
- Bảng: người thực hiện, hành động, đối tượng, thời điểm
- Lọc theo người, hành động, khoảng thời gian

Dữ liệu và kiểm tra: Chỉ đọc, không sửa không xóa.

Các trạng thái phải dựng: Rỗng: "Không có bản ghi."

Điều hướng: Vào từ: menu. Ra: —. (dùng bảng mã trang → địa chỉ ở prompt nền; liên kết dùng thẻ <a>).

Tiêu chí chấp nhận (tự kiểm tra trước khi trả lời):
- Không có thao tác sửa hay xóa trên nhật ký.
Áp dụng đủ R-01..R-17 ở prompt nền. Chữ hiển thị bằng tiếng Việt.
```

#### PG-33 · Cấu hình tham số

```
Tạo trang PG-33 — Cấu hình tham số.
Chế độ giao diện: SẢN PHẨM. Khung điều hướng: Shell QUẢN TRỊ VIÊN. Địa chỉ: /quan-tri/cau-hinh. Vai trò dùng: Quản trị viên.
Mục đích: Đổi mức phí, thời hạn, ngưỡng và danh sách lý do mà không cần sửa mã (NFR-06).
Chức năng phục vụ: M05.5 Cấu hình mức phí, thời hạn, ngưỡng, danh sách lý do.
Truy vết: NFR-06.

Khối nội dung (theo thứ tự từ trên xuống):
- Mức phí nhận lớp
- Thời hạn thanh toán (ví dụ 12 giờ)
- Ngưỡng cảnh báo lịch (14 ngày)
- Danh sách lý do từ chối của phụ huynh và của gia sư (tách riêng)

Dữ liệu và kiểm tra: Mọi thay đổi ghi nhật ký (C1) và hiển thị giá trị cũ → mới trước khi lưu.

Các trạng thái phải dựng: Lưu lỗi: giữ nguyên giá trị đang nhập.

Điều hướng: Vào từ: menu. Ra: —. (dùng bảng mã trang → địa chỉ ở prompt nền; liên kết dùng thẻ <a>).

Tiêu chí chấp nhận (tự kiểm tra trước khi trả lời):
- Đổi tham số có hiệu lực mà không cần triển khai lại.
Áp dụng đủ R-01..R-17 ở prompt nền. Chữ hiển thị bằng tiếng Việt.
```

---

## PROMPT NỐI CÁC TRANG THÀNH LUỒNG THỬ (sau khi đã có các trang P1)

```
Tôi đã có các file HTML của các trang P1 (PG-01, 02, 04, 05, 08, 09, 10, 11, 12, 13, 14, 15, 16, 17, 18, 24, 25, 26). Hãy nối chúng thành một luồng thử bấm được cho vòng đời một lớp học: PG-01 → PG-04 → PG-08 → PG-25 (duyệt) → PG-02 → PG-15 (gia sư ứng tuyển) → PG-10 (phụ huynh chọn) → PG-17 (thanh toán) → PG-18 (ghi lịch) → PG-11 (xác nhận lịch) → PG-12 (xác nhận sau dạy thử).
Yêu cầu: dùng chung một đối tượng trạng thái lớp lưu trong localStorage (đúng 10 trạng thái POL33); mỗi trang đọc trạng thái này để hiển thị nhãn và nút hành động chính đúng; không hiển thị số điện thoại trước khi trạng thái đạt "Đã mở thông tin"; có nút "Đặt lại dữ liệu mẫu" ở góc. Trả về danh sách file đã sửa và chỗ nào bạn phải giả định.
```

## PROMPT KIỂM TRA (dán kèm mã của một trang đã tạo)

```
Hãy rà soát đoạn mã giao diện dưới đây theo ba bộ tiêu chí: (1) Web Interface Guidelines: nút và liên kết đúng thẻ, aria-label cho nút biểu tượng, focus-visible, không outline:none, form có label/autocomplete/type đúng, lỗi cạnh ô, không chặn dán, animation chỉ transform/opacity và có prefers-reduced-motion, không transition: all, ảnh có width/height và alt, không tắt zoom, định dạng vi-VN bằng Intl; (2) Nielsen và Krug: trạng thái hệ thống, nhãn dễ hiểu, thoát/hoàn tác, không bắt người dùng nhớ, một hành động chính nổi bật, Trunk Test; (3) tương phản chữ ≥4,5:1 và mọi trạng thái có nhãn chữ.
Xuất kết quả theo dạng: mã quy tắc – vị trí (số dòng) – lỗi – cách sửa; mức độ 0–4 (0 không phải lỗi, 4 chặn hoàn thành). Sau đó trả về mã đã sửa đầy đủ.
```

## PROMPT SỬA KHI GIAO DIỆN BỊ "LỘ MÙI AI" (tùy chọn)

```
Giao diện này đang chung chung. Giữ nguyên bố cục và nội dung, nhưng: bỏ mọi thẻ bo góc lớn kèm bóng đổ và gradient tím/xanh mặc định; dùng khối màu phẳng, đường kẻ mảnh, khoảng trắng rộng, một họ chữ Inter với phân cấp bằng cỡ và độ đậm; một màu nhấn duy nhất (slate #3F6288); bỏ icon trang trí không mang nghĩa; viết lại chữ cho ngắn, cụ thể (động từ + đối tượng), bỏ lời chào và câu chữ thừa.
```
