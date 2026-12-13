# TikTeach — Đối chiếu code với quy trình nghiệp vụ & đề xuất CSDL

Repo kiểm tra: `github.com/Datioliems/TikTeach`, commit `e4e1b28`.
Quy trình đối chiếu: các bảng 2.2.1 → 2.2.4 trong tài liệu PTTKHT (bản mới nhất nhóm gửi).

Ký hiệu: ✅ đã đáp ứng · ⚠️ có nhưng chưa đúng/thiếu một phần · ❌ chưa có

---

## 1. Hiện trạng "cơ sở dữ liệu"

Repo **không có CSDL thật**. Toàn bộ dữ liệu là **một object JSON** (`TikTeachState`) lưu vào file
`.data/tikteach-db.json` (xem `server/db.ts`). Mỗi request sửa object trong RAM rồi ghi đè cả file.

Hệ quả:

| Vấn đề | Chi tiết |
|---|---|
| Không có khóa/quan hệ | Lớp lưu `parentName`, giao dịch lưu `tutorName`, `classTitle`… dạng chuỗi copy. Đổi tên là lệch dữ liệu. |
| Trạng thái chồng chéo | `ClassPosting` vừa là bài đăng, vừa là lớp học, vừa chứa xác nhận sau dạy thử, vừa chứa kết luận xử lý. |
| Không giữ lịch sử | Đề xuất lịch dạy thử mới **ghi đè** lịch cũ; sửa bài đăng **ghi đè** nội dung cũ; OCR lần sau ghi đè lần trước. Không đáp ứng HĐ31 "lưu toàn bộ lịch sử". |
| Ảnh CCCD lưu base64 trong JSON | `frontImageUrl/backImageUrl` chứa nguyên ảnh → file DB phình to, dữ liệu định danh nằm chung với dữ liệu thường. |
| Phiên thanh toán chỉ ở RAM | `paymentIntents` là `Map` trong bộ nhớ → khởi động lại server là mất. |
| Không chịu tải đồng thời | Hai request cùng lúc có thể ghi đè nhau (không có transaction). |
| Lộ dữ liệu | `sanitizeStateForViewer` gửi **toàn bộ** `accounts` (email, SĐT của mọi người) cho cả khách chưa đăng nhập; chỉ ẩn SĐT trong lớp và ảnh CCCD. |
| Bí mật bị commit | `.data/auth-secrets.json` (hash mật khẩu) và `.data/tikteach-db.json` đang nằm trong git; mật khẩu demo mặc định `TikTeach2026` ghi cứng trong `server/db.ts`. |

**Đề xuất:** chuyển sang PostgreSQL theo lược đồ trong `database/schema.sql` (49 bảng, đã chạy thử
cùng `database/seed.sql` – kịch bản mẫu đi hết 4 quy trình).

---

## 2. Đối chiếu từng quy trình

### 2.2.1 Đăng bài & kiểm duyệt bài đăng

| HĐ | Yêu cầu | Code hiện tại | Đánh giá |
|---|---|---|---|
| HĐ7 | Kiểm tra dữ liệu, **quét từ khóa spam/nhạy cảm**, lưu "Chờ duyệt" | `POST /api/classes`: kiểm tra trường bắt buộc + `detectContactViolation` (chỉ bắt SĐT/liên hệ). Không có từ điển spam/nhạy cảm. | ⚠️ |
| HĐ8 | QTV xem danh sách chờ duyệt | Trang admin có lọc theo `moderationStatus` | ✅ |
| HĐ9 | Phê duyệt / Yêu cầu sửa / Chặn vi phạm | `POST /api/admin/classes/:id/moderate` có `Đã duyệt`, `Yêu cầu sửa`, `Từ chối`, `Cảnh báo tài khoản` | ✅ |
| HĐ10 | Chuyển "Đã duyệt" | Có | ✅ |
| HĐ11 | Phụ huynh **nhận** yêu cầu sửa, sửa và gửi lại → **quay về HĐ7** | Không gửi thông báo cho phụ huynh khi bị yêu cầu sửa. `PATCH /resubmit` chỉ cho sửa 2 trường và **không chạy lại bước quét HĐ7**. Không lưu phiên bản cũ. | ⚠️ |
| HĐ12 | Công khai, **mở cửa sổ ứng tuyển** | `applicationDeadline` được đặt **lúc tạo bài** (+72h), không phải lúc duyệt → bài duyệt muộn bị mất thời gian ứng tuyển. | ⚠️ |
| HĐ13 | **Chặn** tài khoản vi phạm, ghi hồ sơ vi phạm | Nhánh "Cảnh báo tài khoản" mặc định mức `Cảnh báo`, không phải `Chặn`; có ghi `violations`. | ⚠️ |

### 2.2.2 Đăng ký & duyệt hồ sơ gia sư

| HĐ | Yêu cầu | Code hiện tại | Đánh giá |
|---|---|---|---|
| HĐ1 | Đăng ký tài khoản gia sư | Có, kèm OTP email | ✅ |
| HĐ2 | Nhập học vấn, chuyên môn, môn/khối, **kinh nghiệm**, học phí; tải **CCCD + bằng cấp/chứng chỉ** | Có trường trường/ngành/môn/khối/học phí. **Không có trường kinh nghiệm**; bằng cấp chỉ là chuỗi `credentials`, **không tải được tệp bằng cấp**. | ⚠️ |
| HĐ3 | Kiểm tra đầy đủ/hợp lệ + OCR đối chiếu CCCD | OCR thật bằng Gemini, so tên/ngày sinh/số CCCD. `PATCH /tutors/profile` **không kiểm tra hồ sơ đủ hay chưa**. | ⚠️ |
| HĐ4 | Thiếu → HĐ5; OCR lệch → HĐ6; hợp lệ → **HĐ7 (QTV thẩm định)** | OCR khớp thì set **`Đã xác minh` luôn**, bỏ qua QTV. | ❌ sai luồng |
| HĐ5/HĐ6 | Bổ sung / chụp lại → HĐ3 | Có trạng thái `Cần bổ sung` và gửi lại ảnh | ✅ |
| HĐ7–HĐ8 | QTV thẩm định, Phê duyệt / **Từ chối kèm lý do** | `ocr-review` chỉ có `Đã xác minh` / `Cần bổ sung`; không có trạng thái **Từ chối**. | ⚠️ |
| HĐ9 | Kích hoạt "Đã xác minh", cho phép ứng tuyển | Có, `apply` chặn khi chưa xác minh | ✅ |
| HĐ10 | Nhận lý do từ chối, sửa, nộp lại → HĐ3 | Có thông báo + ghi chú; không lưu lịch sử các lần nộp. | ⚠️ |

### 2.2.3 Ứng tuyển, chọn gia sư, thanh toán phí nhận lớp

| HĐ | Yêu cầu | Code hiện tại | Đánh giá |
|---|---|---|---|
| HĐ1 | Tìm lớp | Có, chỉ hiện bài đã duyệt | ✅ |
| HĐ2 | Ứng tuyển: thư giới thiệu, **học phí đề xuất** | Có `intro`, `availableSlots`; **không có học phí đề xuất**. | ⚠️ |
| HĐ3 | **Tối đa 5 ứng viên** (BR03), **tính matchScore** | **Không giới hạn số ứng viên.** `matchScore: 92` và các điểm tiêu chí **ghi cứng** cho mọi người. | ❌ |
| HĐ4 | Xếp hạng theo match + **uy tín** (BR04) | Không có công thức xếp hạng; điểm giống nhau nên xếp hạng vô nghĩa. | ❌ |
| HĐ5–HĐ6 | Phụ huynh xem & chọn **một** gia sư | Code cho chọn **tối đa 3** gia sư có thứ tự ưu tiên — khác tài liệu. | ⚠️ cần thống nhất |
| HĐ7–HĐ8 | Gửi yêu cầu, **gia sư Xác nhận / Từ chối** (từ chối → PH chọn lại) | **Không có bước gia sư xác nhận/từ chối.** Chọn xong là chuyển thẳng `Được chọn` → chờ thanh toán. Không có API từ chối; hết hạn không tự chuyển sang ứng viên kế tiếp. | ❌ |
| HĐ9 | Phí = **30–35% học phí tháng đầu** (BR01) | Phí **cố định 250.000đ** (`config.placementFee`). | ❌ |
| HĐ10 | Kiểm tra qua cổng: **webhook, idempotency, đối soát** | Gia sư tự bấm `POST /payments/confirm` (sandbox). Không có webhook, không có khóa idempotency, không đối soát; phiên thanh toán ở RAM. | ❌ |
| HĐ11 | Thành công → **ký quỹ**, ghép lớp, mở khóa liên hệ; thất bại → mở lại lựa chọn | Có mở khóa SĐT khi thanh toán. **Không có trạng thái ký quỹ**; thất bại/hết hạn **không** mở lại lựa chọn. | ⚠️ |
| HĐ12 | Xem liên hệ, sang dạy thử (`classReferralContracts`) | Có xem SĐT; **không có thực thể hợp đồng giới thiệu lớp**. | ⚠️ |

### 2.2.4 Dạy thử & quản lý lớp học

| HĐ | Yêu cầu | Code hiện tại | Đánh giá |
|---|---|---|---|
| HĐ1–HĐ2 | Mở trao đổi, nhắn tin | Có tin nhắn thời gian thực + cảnh báo lộ liên hệ | ✅ |
| HĐ3 | **Một trong hai bên** đề xuất ngày dạy thử | Chỉ **gia sư** đề xuất được (`requireAuth(['tutor'])`). | ⚠️ |
| HĐ4–HĐ6 | Hiện cho bên kia, **hai bên xác nhận**; không đồng ý → đề xuất lại/ghi lý do | Chỉ phụ huynh phản hồi; đề xuất mới **ghi đè** cũ (mất lịch sử). | ⚠️ |
| HĐ7–HĐ8 | Dạy thử, gia sư ghi nhật ký | Có `trial-logs`. **Không kiểm tra gia sư có phải người được giao lớp** → gia sư bất kỳ ghi được vào lớp người khác. | ⚠️ lỗi phân quyền |
| HĐ9–HĐ11 | Hai bên xác nhận tiếp tục / không; hệ thống kiểm tra | Có `post-trial-confirm`, tự chuyển `Dạy chính thức` / `Chờ xử lý`. **Không kiểm tra người gửi có thuộc lớp** đó. | ⚠️ lỗi phân quyền |
| HĐ12 | Chuyển "Đang dạy chính thức" | Có | ✅ |
| HĐ13–HĐ14 | **Tạo & lưu lịch học chính thức** | **Không có.** | ❌ |
| HĐ15 | Nhật ký buổi học chính thức, **PH xác nhận buổi học** | **Không có** (chỉ có nhật ký dạy thử). | ❌ |
| HĐ16 | Ghi nhận "Không tiếp tục"/"Chờ xử lý" | Có `Chờ xử lý` | ✅ |
| HĐ17 | Bắt buộc nhập lý do | Có danh sách lý do, nhưng server **không bắt buộc** lý do khi chọn "Không tiếp tục". | ⚠️ |
| HĐ18 | Phân loại **7 nhóm** lý do | Chỉ có cờ `involvesOtherParty` trên 8 lý do; không có 7 nhóm. | ⚠️ |
| HĐ19–HĐ21 | Lý do liên quan bên kia → yêu cầu & gửi minh chứng | Chỉ lưu `evidenceNote`, **tên tệp** (không tải tệp thật); khiếu nại (`disputes`) là luồng riêng, không gắn với xác nhận sau dạy thử. | ⚠️ |
| HĐ22 | Lưu hồ sơ xử lý (lý do, minh chứng, thời gian, người gửi, trạng thái) | Phân tán trong `parentConfirmation`, `tutorConfirmation`, `disputes`. | ⚠️ |
| HĐ23–HĐ24 | QTV đánh giá, chọn hướng xử lý (hủy, hoàn, giữ cọc, cảnh cáo, vi phạm, hỗ trợ tìm GS khác) | `settle` có Hoàn tiền / Không hoàn / Hủy lớp / Mở lại lớp. Cảnh cáo/vi phạm phải làm ở màn khác, không gắn với kết luận. | ⚠️ |
| HĐ25 | Cập nhật "Đã hủy"/"Kết thúc sau dạy thử" | Có `Đã hủy`, `Đã kết thúc` | ✅ |
| HĐ26 | Hoàn tiền / giữ cọc | Chỉ đổi trạng thái chuỗi, không có phiếu hoàn tiền, không gọi cổng thanh toán. | ⚠️ |
| HĐ27 | Ghi nhận vi phạm | Có qua `accounts/:id/restriction` | ✅ |
| HĐ28 | **Thông báo kết quả** cho 2 bên | `settle` và `disputes/resolve` **không gửi thông báo**. | ❌ |
| HĐ29 | Đánh giá sau dạy thử / chính thức / hủy | Có `POST /reviews`, nhưng không kiểm tra người đánh giá có thuộc lớp, không chặn đánh giá trùng, không phân giai đoạn. | ⚠️ |
| HĐ30 | **Tự động** cập nhật điểm uy tín / **điểm tích lũy** | Uy tín chỉ đổi khi QTV nhập tay `reputationDelta`; **không có điểm tích lũy**. | ❌ |
| HĐ31 | Lưu toàn bộ lịch sử | `auditLogs` có cho một số thao tác; nhiều thao tác (xác nhận sau dạy thử, đánh giá, đề xuất lịch, nhật ký) **không ghi log**. | ⚠️ |

### Lỗi chung khác

- **Thông báo gửi theo vai trò, không theo người** (`pushNotification(targetRole…)`): khi một phụ huynh có gia sư ứng tuyển, **mọi phụ huynh** đều thấy thông báo đó.
- `currentAdminName` dùng chung → nhật ký kiểm toán không ghi đúng QTV nào thao tác.
- Mã lớp/biên nhận sinh từ `length + 1` → dễ trùng khi xóa/ghi đồng thời.

### Tổng hợp

| Quy trình | ✅ | ⚠️ | ❌ |
|---|---|---|---|
| 2.2.1 Đăng & duyệt bài | 3 | 4 | 0 |
| 2.2.2 Hồ sơ gia sư | 3 | 4 | 1 |
| 2.2.3 Ứng tuyển & thanh toán | 1 | 4 | 5 |
| 2.2.4 Dạy thử & quản lý lớp | 5 | 12 | 4 |

**Kết luận:** giao diện và luồng chính đã có, nhưng phần lõi nghiệp vụ của **quy trình 2.2.3**
(giới hạn 5 ứng viên, tính điểm phù hợp, gia sư xác nhận nhận lớp, phí 30–35%, webhook/ký quỹ) và
**nửa sau quy trình 2.2.4** (lịch chính thức, nhật ký buổi học chính thức, thông báo kết quả, điểm uy tín tự động)
**chưa đáp ứng**. Bước OCR khớp được duyệt luôn mà không qua QTV cũng lệch tài liệu.

---

## 3. CSDL đề xuất (`database/schema.sql`)

PostgreSQL 15+, 49 bảng, chia theo quy trình. Mỗi bảng có ghi chú HĐ tương ứng.

| Nhóm | Bảng chính | Phục vụ |
|---|---|---|
| A. Người dùng | `users`, `auth_otps`, `user_sessions`, `students`, `subjects`, `grade_levels`, `districts`, `system_configs` | Đăng ký, tham số BR01/BR03 |
| B. 2.2.1 | `post_requests`, `post_revisions`, `moderation_keywords`, `post_auto_checks`, `post_moderation_decisions` | HĐ7–HĐ13, có lịch sử từng lần gửi lại |
| C. 2.2.2 | `tutor_profiles`, `tutor_teaching_scopes`, `tutor_districts`, `tutor_availability`, `tutor_documents`, `tutor_identifications`, `tutor_profile_reviews` | HĐ2–HĐ10, mỗi lần OCR/duyệt là 1 bản ghi |
| D. 2.2.3 | `tutor_applications`, `application_match_criteria`, `class_offers`, `payment_transactions`, `payment_webhook_events`, `class_referral_contracts` | HĐ2–HĐ12, ký quỹ, idempotency |
| E. 2.2.4 (lớp) | `class_messages`, `trial_schedule_proposals`, `trial_schedule_responses`, `official_schedules`, `official_schedule_slots`, `lesson_sessions`, `post_trial_decisions` | HĐ1–HĐ15 |
| F. 2.2.4 (xử lý) | `rejection_reason_categories`, `rejection_reasons`, `class_cases`, `case_evidence_requests`, `case_evidences`, `case_resolutions`, `case_resolution_actions`, `refunds`, `violations`, `account_restrictions`, `reviews`, `reputation_events`, `notifications`, `status_history`, `audit_logs` | HĐ16–HĐ31 |

### Quy tắc nghiệp vụ được CSDL tự bảo vệ

| Quy tắc | Cách thực hiện |
|---|---|
| BR01 phí 30–35% | `CHECK (fee_rate BETWEEN 0.300 AND 0.350)` trên `class_offers` |
| BR02 chỉ mở liên hệ khi đã thanh toán | Trigger `t_check_contract_payment`: hợp đồng chỉ tạo được khi giao dịch `succeeded` + `escrow = held`; view `v_unlocked_contacts` |
| BR03 tối đa 5 ứng viên, chỉ GS đã xác minh | Trigger `t_check_application` (khóa dòng bài đăng để tránh vượt khi nộp đồng thời) |
| BR04 xếp hạng | `rank_score` + view `v_ranked_applicants` |
| Một lớp chỉ 1 lời mời đang hiệu lực | Partial unique index `uq_active_offer` |
| Không ghi nhận thanh toán 2 lần | `idempotency_key UNIQUE`, `uq_offer_paid`, `UNIQUE (gateway, event_id)` cho webhook |
| HĐ11 (2.2.4) tự chuyển trạng thái | Trigger `t_after_post_trial_decision`: đủ 2 bên → `official` hoặc `pending_resolution`, ghi `status_history` |
| HĐ17 bắt buộc lý do | `CHECK (continue_class OR reason_id IS NOT NULL OR reason_text IS NOT NULL)` |
| HĐ29 không đánh giá trùng | `UNIQUE (contract_id, reviewer_id, stage)` |
| HĐ30 điểm uy tín tự động | Sổ cái `reputation_events` + trigger cập nhật `users.reputation_score`, `reward_points` |
| 1 CCCD chỉ 1 tài khoản gia sư | `tutor_profiles.verified_id_hash UNIQUE` (lưu hash, không lưu số rõ) |

### Đã kiểm thử

Chạy `schema.sql` + `seed.sql` trên PostgreSQL (PGlite): tạo đủ 49 bảng, kịch bản mẫu đi hết 4 quy trình
và lớp tự chuyển sang `official`. Các ca vi phạm bị chặn đúng: ứng viên thứ 6, phí 40%, từ chối không lý do, đánh giá trùng.

### Sơ đồ quan hệ (rút gọn)

```mermaid
erDiagram
  users ||--o{ post_requests : "đăng"
  users ||--|| tutor_profiles : "là gia sư"
  tutor_profiles ||--o{ tutor_documents : "tải lên"
  tutor_profiles ||--o{ tutor_identifications : "OCR"
  tutor_profiles ||--o{ tutor_profile_reviews : "QTV duyệt"
  post_requests ||--o{ post_revisions : "phiên bản"
  post_revisions ||--o{ post_auto_checks : "quét HĐ7"
  post_revisions ||--o{ post_moderation_decisions : "QTV quyết định"
  post_requests ||--o{ tutor_applications : "nhận ≤5"
  tutor_applications ||--o{ class_offers : "mời nhận lớp"
  class_offers ||--o{ payment_transactions : "thanh toán"
  payment_transactions ||--o{ payment_webhook_events : "webhook"
  class_offers ||--|| class_referral_contracts : "ghép lớp"
  class_referral_contracts ||--o{ trial_schedule_proposals : "đề xuất lịch"
  trial_schedule_proposals ||--o{ trial_schedule_responses : "2 bên xác nhận"
  class_referral_contracts ||--o{ lesson_sessions : "nhật ký buổi học"
  class_referral_contracts ||--o{ post_trial_decisions : "2 bên quyết định"
  class_referral_contracts ||--o{ official_schedules : "lịch chính thức"
  class_referral_contracts ||--o{ class_cases : "hồ sơ xử lý"
  class_cases ||--o{ case_evidences : "minh chứng"
  class_cases ||--|| case_resolutions : "kết luận"
  case_resolutions ||--o{ case_resolution_actions : "hành động"
  payment_transactions ||--o{ refunds : "hoàn tiền"
  class_referral_contracts ||--o{ reviews : "đánh giá"
  users ||--o{ reputation_events : "điểm uy tín"
  users ||--o{ violations : "vi phạm"
```

---

## 4. Đã sửa trong code (cập nhật sau đối chiếu)

Mọi điểm ⚠️/❌ ở mục 2 đã được xử lý ở server (`server.ts`, `server/workflow.ts`, `server/payments.ts`, `server/db.ts`),
kiểu dữ liệu (`src/types/tikteach.ts`), store (`src/store/TikTeachContext.tsx`) và các trang giao diện.
Dữ liệu cũ được nâng cấp tự động khi khởi động (`schemaVersion = 2`, hàm `migrateState`).

| Quy trình | Thay đổi chính |
|---|---|
| 2.2.1 | Quét từ khóa spam/nhạy cảm/lừa đảo (QTV chỉnh được trong cấu hình) và lưu kết quả `autoCheck`; gửi lại bài thì quét lại, tăng `revision`, lưu `moderationHistory`; cửa sổ ứng tuyển mở **lúc duyệt**; nhánh **Chặn vi phạm** chặn bài + hạn chế/chặn tài khoản, ghi vi phạm, trừ uy tín; thông báo lý do cho phụ huynh. |
| 2.2.2 | Thêm trình độ, số năm/mô tả kinh nghiệm, **tải tệp bằng cấp/chứng chỉ** (lưu đĩa, xem qua `/api/files/:id` có kiểm quyền); kiểm tra hồ sơ đủ trước OCR (thiếu → `Cần bổ sung` + danh sách trường thiếu); OCR khớp → **`Chờ thẩm định`** (QTV duyệt), thêm **`Từ chối`** bắt buộc lý do; lưu lịch sử từng lần nộp. |
| 2.2.3 | Học phí đề xuất; **tối đa 5 ứng viên**; `matchScore` tính thật (môn, khối, khu vực/online, học phí, lịch, kinh nghiệm); xếp hạng **0,7 × match + 0,3 × uy tín**; phụ huynh chọn **1** gia sư → tạo **lời mời** (`ClassOffer`), gia sư **xác nhận/từ chối** trong hạn (từ chối/hết hạn → mở lại lựa chọn); phí = **30–35% học phí tháng đầu**; **webhook** ký HMAC-SHA256, chống trùng theo `eventId`, đối soát số tiền; phiên thanh toán lưu bền; **ký quỹ** (held → released/refunded); chỉ mở liên hệ sau khi thanh toán. |
| 2.2.4 | Cả hai bên đề xuất/phản hồi lịch dạy thử, giữ lịch sử đề xuất; kiểm quyền thành viên lớp ở mọi API lớp học; **lịch học chính thức** (đề xuất/đồng ý); **nhật ký buổi học chính thức + phụ huynh xác nhận**; "Không tiếp tục" bắt buộc lý do, server tự phân **7 nhóm**, mở hồ sơ xử lý yêu cầu minh chứng có hạn; tải minh chứng thật; QTV kết luận kèm hình thức hoàn tiền, số tiền, bên có lỗi, mức xử phạt, và **thông báo cho 2 bên**; đánh giá theo **giai đoạn**, chống trùng; **điểm uy tín và điểm tích lũy tự động** (sổ `reputationEvents`). |
| Chung | Thông báo gửi theo **từng tài khoản**; nhật ký kiểm toán ghi đúng người thao tác; state trả về được **lọc theo người xem** (ẩn SĐT/email, ảnh CCCD, bài chưa duyệt của người khác…); tác vụ nền tự xử lý hết hạn (lời mời, thanh toán, tự xác nhận dạy thử, hạn minh chứng). |

Bổ sung thêm:
- Minh chứng hiển thị **tên tệp thật**, người tải và dung lượng (server trả `evidenceFiles` chỉ cho các bên của lớp và QTV, không lộ đường dẫn đĩa).
- Ảnh đại diện gia sư được **tải lên server** (JPG/PNG/WebP ≤ 2 MB, xem công khai qua `/api/avatars/:id`, ảnh cũ tự xóa).
- Gia sư đổi được **họ tên** khi chưa nộp xác minh; đã xác minh / đang chờ thẩm định thì khóa vì họ tên phải khớp CCCD.
- Gia sư thấy số hồ sơ đã nhận của lớp (`x/5`).

**Kiểm thử:** `npx tsc --noEmit` sạch, `npm run build` đạt; kịch bản API đi hết 4 quy trình (65 kiểm tra) đều đạt.

### Còn lại (chưa làm, cần quyết định)

1. Tầng dữ liệu đã chạy được trên PostgreSQL/Supabase (đặt `DATABASE_URL`, xem `database/HUONG_DAN_SUPABASE.md`) và tệp trên Supabase Storage; dữ liệu nằm trong **30 bảng quan hệ** có kiểu, khóa ngoại, CHECK, chỉ mục và 4 view báo cáo (`database/tikteach_relational.sql`, đặc tả ở `server/relational/spec.ts`).
2. Cổng thanh toán vẫn là sandbox — cần tích hợp cổng thật và đặt `PAYMENT_WEBHOOK_SECRET` trên môi trường chạy thật.
3. Tệp đính kèm tin nhắn vẫn lưu base64 trong state.
4. `.data/` (chứa băm mật khẩu) đang nằm trong git — nên `git rm --cached -r .data`, thêm vào `.gitignore` và đổi mật khẩu demo (`DEMO_PASSWORD`).
