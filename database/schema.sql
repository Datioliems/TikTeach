-- =============================================================================
-- TikTeach — Lược đồ CSDL quan hệ (PostgreSQL 15+)
-- Thiết kế bám theo 4 quy trình nghiệp vụ trong tài liệu PTTKHT:
--   2.2.1 Đăng bài & kiểm duyệt bài đăng          → mục [B]
--   2.2.2 Đăng ký & duyệt hồ sơ gia sư (OCR)       → mục [C]
--   2.2.3 Ứng tuyển, chọn gia sư, thanh toán phí  → mục [D]
--   2.2.4 Dạy thử, quản lý lớp, xử lý từ chối      → mục [E], [F]
-- Mỗi bảng ghi chú "HĐx" = hoạt động trong bảng quy trình mà nó phục vụ.
-- Thay thế cho file JSON .data/tikteach-db.json hiện tại.
-- =============================================================================

BEGIN;

CREATE EXTENSION IF NOT EXISTS pgcrypto;   -- gen_random_uuid()
CREATE EXTENSION IF NOT EXISTS citext;     -- email không phân biệt hoa/thường

-- -----------------------------------------------------------------------------
-- [0] KIỂU LIỆT KÊ (ENUM) — chuẩn hóa trạng thái thay cho chuỗi tiếng Việt tự do
-- -----------------------------------------------------------------------------
CREATE TYPE user_role            AS ENUM ('parent', 'tutor', 'admin');
CREATE TYPE account_status       AS ENUM ('active', 'warned', 'restricted', 'blocked');
CREATE TYPE learning_mode        AS ENUM ('offline', 'online');

-- 2.2.1: Chờ duyệt → Đã duyệt / Yêu cầu chỉnh sửa / Bị chặn
CREATE TYPE post_moderation_status AS ENUM (
  'draft', 'pending_review', 'revision_requested', 'approved', 'blocked'
);
-- Vòng đời tuyển dụng của bài đăng sau khi đã duyệt
CREATE TYPE post_recruit_status AS ENUM (
  'not_open', 'open', 'selecting', 'matched', 'closed', 'expired', 'cancelled'
);

-- 2.2.2: hồ sơ gia sư
CREATE TYPE tutor_verification_status AS ENUM (
  'draft',               -- đang nhập
  'submitted',           -- HĐ3: chờ hệ thống kiểm tra
  'incomplete',          -- HĐ4→HĐ5: thiếu/không hợp lệ
  'ocr_mismatch',        -- HĐ4→HĐ6: OCR không khớp
  'pending_admin',       -- HĐ7: chờ QTV thẩm định
  'verified',            -- HĐ9: Đã xác minh
  'rejected'             -- HĐ10: bị từ chối kèm lý do
);
CREATE TYPE tutor_document_type AS ENUM (
  'cccd_front', 'cccd_back', 'degree', 'certificate', 'student_card', 'transcript', 'other'
);
CREATE TYPE ocr_result AS ENUM ('matched', 'mismatched', 'unreadable', 'service_error');

-- 2.2.3
CREATE TYPE application_status AS ENUM (
  'submitted', 'offered', 'accepted', 'declined', 'offer_expired', 'not_selected', 'withdrawn'
);
CREATE TYPE offer_status   AS ENUM ('pending', 'accepted', 'declined', 'expired', 'cancelled', 'paid');
CREATE TYPE payment_method AS ENUM ('vietqr', 'ewallet', 'domestic_card');
CREATE TYPE payment_status AS ENUM ('pending', 'succeeded', 'failed', 'expired', 'refunded', 'partially_refunded');
CREATE TYPE escrow_status  AS ENUM ('none', 'held', 'released', 'refunded', 'forfeited');

-- 2.2.4: trạng thái lớp sau khi ghép (hợp đồng giới thiệu lớp)
CREATE TYPE class_status AS ENUM (
  'awaiting_schedule',     -- HĐ1: mở trao đổi lịch
  'trial_scheduled',       -- HĐ6: lịch dạy thử đã xác lập
  'trial_done',            -- HĐ8: đã ghi nhật ký dạy thử
  'awaiting_decision',     -- HĐ9–10
  'official',              -- HĐ12: Đang dạy chính thức
  'not_continued',         -- HĐ16: Không tiếp tục sau dạy thử
  'pending_resolution',    -- HĐ16: Chờ xử lý
  'cancelled',             -- HĐ25: Đã hủy
  'ended_after_trial',     -- HĐ25: Kết thúc sau dạy thử
  'completed'              -- lớp kết thúc bình thường
);
CREATE TYPE party_role       AS ENUM ('parent', 'tutor');
CREATE TYPE proposal_status  AS ENUM ('proposed', 'accepted', 'rejected', 'superseded', 'cancelled');
CREATE TYPE session_type     AS ENUM ('trial', 'official');
CREATE TYPE session_confirm  AS ENUM ('pending', 'confirmed', 'disputed', 'auto_confirmed');
CREATE TYPE case_status      AS ENUM ('awaiting_evidence', 'under_review', 'resolved', 'closed');
CREATE TYPE case_type        AS ENUM ('post_trial_rejection', 'in_class_issue', 'payment_issue', 'report');
CREATE TYPE resolution_action AS ENUM (
  'cancel_class', 'refund_full', 'refund_partial', 'keep_deposit',
  'warning', 'record_violation', 'restrict_account', 'block_account',
  'rematch_support', 'continue_class'
);
CREATE TYPE violation_level  AS ENUM ('minor', 'warning', 'serious', 'critical');
CREATE TYPE notify_channel   AS ENUM ('in_app', 'email', 'sms');

-- -----------------------------------------------------------------------------
-- [A] NGƯỜI DÙNG, XÁC THỰC, DANH MỤC
-- -----------------------------------------------------------------------------
CREATE TABLE users (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  role             user_role      NOT NULL,
  full_name        VARCHAR(120)   NOT NULL,
  email            CITEXT         NOT NULL UNIQUE,
  phone            VARCHAR(15)    UNIQUE,              -- dữ liệu nhạy cảm: chỉ lộ khi đã mở khóa (BR02)
  password_hash    TEXT           NOT NULL,
  email_verified   BOOLEAN        NOT NULL DEFAULT FALSE,
  status           account_status NOT NULL DEFAULT 'active',
  status_reason    TEXT,
  reputation_score NUMERIC(5,2)   NOT NULL DEFAULT 80 CHECK (reputation_score BETWEEN 0 AND 100), -- HĐ30 (cache)
  reward_points    INTEGER        NOT NULL DEFAULT 0 CHECK (reward_points >= 0),                    -- HĐ30 điểm tích lũy
  notify_email     BOOLEAN        NOT NULL DEFAULT TRUE,
  notify_sms       BOOLEAN        NOT NULL DEFAULT FALSE,
  notify_in_app    BOOLEAN        NOT NULL DEFAULT TRUE,
  last_login_at    TIMESTAMPTZ,
  created_at       TIMESTAMPTZ    NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ    NOT NULL DEFAULT now()
);

CREATE TABLE auth_otps (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  purpose     VARCHAR(30) NOT NULL CHECK (purpose IN ('verify_email', 'reset_password', 'payment_step_up')),
  code_hash   TEXT NOT NULL,
  attempts    SMALLINT NOT NULL DEFAULT 0 CHECK (attempts <= 5),
  expires_at  TIMESTAMPTZ NOT NULL,
  used_at     TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE user_sessions (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash  TEXT NOT NULL UNIQUE,
  expires_at  TIMESTAMPTZ NOT NULL,
  revoked_at  TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Học sinh thuộc phụ huynh ("Phụ huynh/Học sinh" trong quy trình 2.2.4)
CREATE TABLE students (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_id   UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  full_name   VARCHAR(120) NOT NULL,
  grade_id    SMALLINT,
  note        TEXT,
  user_id     UUID UNIQUE REFERENCES users(id),     -- nếu học sinh có tài khoản riêng
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE subjects     (id SMALLSERIAL PRIMARY KEY, name VARCHAR(60) NOT NULL UNIQUE);
CREATE TABLE grade_levels (id SMALLSERIAL PRIMARY KEY, name VARCHAR(40) NOT NULL UNIQUE, sort_order SMALLINT NOT NULL);
CREATE TABLE districts    (id SMALLSERIAL PRIMARY KEY, name VARCHAR(60) NOT NULL UNIQUE, city VARCHAR(60) NOT NULL DEFAULT 'Hà Nội',
                           lat NUMERIC(9,6), lng NUMERIC(9,6));
ALTER TABLE students ADD CONSTRAINT fk_students_grade FOREIGN KEY (grade_id) REFERENCES grade_levels(id);

-- Tham số nghiệp vụ (BR01: 30–35%, BR03: tối đa 5 ứng viên, các hạn chót…)
CREATE TABLE system_configs (
  key         VARCHAR(60) PRIMARY KEY,
  value       JSONB NOT NULL,
  description TEXT,
  updated_by  UUID REFERENCES users(id),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- -----------------------------------------------------------------------------
-- [B] QUY TRÌNH 2.2.1 — ĐĂNG BÀI TÌM GIA SƯ & KIỂM DUYỆT (postRequests)
-- -----------------------------------------------------------------------------
CREATE TABLE post_requests (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code                  VARCHAR(20) NOT NULL UNIQUE,             -- TT-2026-0001
  parent_id             UUID NOT NULL REFERENCES users(id),
  student_id            UUID REFERENCES students(id),
  subject_id            SMALLINT NOT NULL REFERENCES subjects(id),
  grade_id              SMALLINT NOT NULL REFERENCES grade_levels(id),
  district_id           SMALLINT REFERENCES districts(id),
  mode                  learning_mode NOT NULL,
  address_detail        TEXT,                                    -- bảo mật, chỉ lộ sau khi mở khóa
  schedule_text         TEXT NOT NULL,
  sessions_per_week     SMALLINT NOT NULL CHECK (sessions_per_week BETWEEN 1 AND 14),
  minutes_per_session   SMALLINT NOT NULL DEFAULT 90,
  fee_per_session       INTEGER  NOT NULL CHECK (fee_per_session >= 50000),
  est_monthly_fee       INTEGER GENERATED ALWAYS AS (fee_per_session * sessions_per_week * 4) STORED, -- cơ sở tính BR01
  requirements          TEXT NOT NULL,
  student_note          TEXT,
  moderation_status     post_moderation_status NOT NULL DEFAULT 'pending_review',  -- HĐ7
  recruit_status        post_recruit_status    NOT NULL DEFAULT 'not_open',
  current_revision      SMALLINT NOT NULL DEFAULT 1,
  review_deadline       TIMESTAMPTZ,                             -- SLA duyệt 24h
  approved_at           TIMESTAMPTZ,
  application_open_at   TIMESTAMPTZ,                             -- HĐ12: mở cửa sổ ứng tuyển KHI duyệt
  application_close_at  TIMESTAMPTZ,
  max_applicants        SMALLINT NOT NULL DEFAULT 5 CHECK (max_applicants BETWEEN 1 AND 5), -- BR03
  applicant_count       SMALLINT NOT NULL DEFAULT 0,
  close_reason          TEXT,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (recruit_status = 'not_open' OR moderation_status = 'approved'),
  CHECK (application_close_at IS NULL OR application_close_at > application_open_at)
);
CREATE INDEX idx_posts_public ON post_requests (recruit_status, subject_id, grade_id, district_id)
  WHERE moderation_status = 'approved';
CREATE INDEX idx_posts_queue  ON post_requests (review_deadline) WHERE moderation_status = 'pending_review';

-- HĐ11: mỗi lần phụ huynh sửa & gửi lại → 1 phiên bản (giữ lịch sử để so sánh)
CREATE TABLE post_revisions (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id      UUID NOT NULL REFERENCES post_requests(id) ON DELETE CASCADE,
  revision_no  SMALLINT NOT NULL,
  snapshot     JSONB NOT NULL,                  -- toàn bộ nội dung bài tại thời điểm gửi
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (post_id, revision_no)
);

-- HĐ7: từ điển từ khóa spam / nhạy cảm / lộ liên hệ
CREATE TABLE moderation_keywords (
  id         SERIAL PRIMARY KEY,
  pattern    TEXT NOT NULL,                     -- từ khóa hoặc regex
  is_regex   BOOLEAN NOT NULL DEFAULT FALSE,
  category   VARCHAR(20) NOT NULL CHECK (category IN ('spam', 'sensitive', 'contact_leak', 'scam')),
  severity   SMALLINT NOT NULL DEFAULT 1 CHECK (severity BETWEEN 1 AND 3),  -- 3 = chặn ngay
  is_active  BOOLEAN NOT NULL DEFAULT TRUE,
  UNIQUE (pattern, category)
);

-- HĐ7: kết quả quét tự động cho từng phiên bản
CREATE TABLE post_auto_checks (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id          UUID NOT NULL REFERENCES post_requests(id) ON DELETE CASCADE,
  revision_no      SMALLINT NOT NULL,
  passed           BOOLEAN NOT NULL,
  missing_fields   TEXT[] NOT NULL DEFAULT '{}',
  matched_keywords JSONB NOT NULL DEFAULT '[]',  -- [{keyword_id, category, excerpt}]
  checked_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  FOREIGN KEY (post_id, revision_no) REFERENCES post_revisions(post_id, revision_no)
);

-- HĐ8–HĐ13: quyết định của QTV
CREATE TABLE post_moderation_decisions (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id      UUID NOT NULL REFERENCES post_requests(id) ON DELETE CASCADE,
  revision_no  SMALLINT NOT NULL,
  admin_id     UUID NOT NULL REFERENCES users(id),
  decision     VARCHAR(20) NOT NULL CHECK (decision IN ('approve', 'request_revision', 'block')),
  reason       TEXT,                                            -- "Lý do chỉnh sửa" (HĐ11)
  decided_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (decision = 'approve' OR reason IS NOT NULL),
  FOREIGN KEY (post_id, revision_no) REFERENCES post_revisions(post_id, revision_no)
);

-- -----------------------------------------------------------------------------
-- [C] QUY TRÌNH 2.2.2 — HỒ SƠ GIA SƯ & XÁC THỰC (tutorProfiles, tutorIdentifications)
-- -----------------------------------------------------------------------------
CREATE TABLE tutor_profiles (
  user_id              UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  avatar_url           TEXT,
  education_level      VARCHAR(40),                 -- Sinh viên / Cử nhân / Thạc sĩ / Giáo viên
  university           VARCHAR(160),
  major                VARCHAR(120),
  study_year           VARCHAR(20),
  experience_years     NUMERIC(3,1) NOT NULL DEFAULT 0 CHECK (experience_years >= 0),
  experience_text      TEXT,
  bio                  TEXT,
  expected_fee         INTEGER CHECK (expected_fee > 0),   -- học phí mong muốn/buổi
  home_district_id     SMALLINT REFERENCES districts(id),
  verification_status  tutor_verification_status NOT NULL DEFAULT 'draft',
  submission_no        SMALLINT NOT NULL DEFAULT 0,       -- số lần nộp (HĐ5/6/10 → HĐ3)
  verified_at          TIMESTAMPTZ,
  verified_by          UUID REFERENCES users(id),
  verified_id_hash     TEXT UNIQUE,                 -- 1 CCCD chỉ gắn 1 tài khoản gia sư (chống tạo nhiều tài khoản)
  completed_classes    INTEGER NOT NULL DEFAULT 0,
  avg_rating           NUMERIC(3,2) CHECK (avg_rating BETWEEN 1 AND 5),
  is_available         BOOLEAN NOT NULL DEFAULT TRUE,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (verification_status <> 'verified' OR (verified_at IS NOT NULL AND verified_by IS NOT NULL))
);

-- Môn/khối dạy (n-n) — thay cho mảng subjects[] grades[] tách rời, cho phép tính matchScore chính xác
CREATE TABLE tutor_teaching_scopes (
  tutor_id   UUID     NOT NULL REFERENCES tutor_profiles(user_id) ON DELETE CASCADE,
  subject_id SMALLINT NOT NULL REFERENCES subjects(id),
  grade_id   SMALLINT NOT NULL REFERENCES grade_levels(id),
  PRIMARY KEY (tutor_id, subject_id, grade_id)
);
CREATE TABLE tutor_districts (
  tutor_id    UUID     NOT NULL REFERENCES tutor_profiles(user_id) ON DELETE CASCADE,
  district_id SMALLINT NOT NULL REFERENCES districts(id),
  PRIMARY KEY (tutor_id, district_id)
);
CREATE TABLE tutor_availability (
  id         SERIAL PRIMARY KEY,
  tutor_id   UUID NOT NULL REFERENCES tutor_profiles(user_id) ON DELETE CASCADE,
  weekday    SMALLINT NOT NULL CHECK (weekday BETWEEN 1 AND 7),
  start_time TIME NOT NULL,
  end_time   TIME NOT NULL CHECK (end_time > start_time)
);

-- HĐ2: CCCD + bằng cấp/chứng chỉ (lưu file ở object storage, CSDL chỉ giữ khóa)
CREATE TABLE tutor_documents (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tutor_id       UUID NOT NULL REFERENCES tutor_profiles(user_id) ON DELETE CASCADE,
  submission_no  SMALLINT NOT NULL,
  doc_type       tutor_document_type NOT NULL,
  title          VARCHAR(160),                    -- tên bằng/chứng chỉ
  storage_key    TEXT NOT NULL,                   -- KHÔNG lưu base64 trong CSDL
  mime_type      VARCHAR(60) NOT NULL,
  size_bytes     INTEGER NOT NULL CHECK (size_bytes <= 10485760),
  sha256         CHAR(64) NOT NULL,
  is_valid       BOOLEAN,                         -- kết quả HĐ3/HĐ7
  invalid_reason TEXT,
  uploaded_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_tutor_docs ON tutor_documents (tutor_id, submission_no);

-- HĐ3–HĐ4: mỗi lần chạy OCR là một bản ghi (lịch sử thử lại HĐ6)
CREATE TABLE tutor_identifications (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tutor_id           UUID NOT NULL REFERENCES tutor_profiles(user_id) ON DELETE CASCADE,
  submission_no      SMALLINT NOT NULL,
  front_document_id  UUID NOT NULL REFERENCES tutor_documents(id),
  back_document_id   UUID REFERENCES tutor_documents(id),
  declared_full_name VARCHAR(120) NOT NULL,
  declared_dob       DATE,
  id_number_hash     TEXT NOT NULL,               -- băm có salt, không lưu số CCCD rõ
  id_number_masked   VARCHAR(20) NOT NULL,        -- 0012******89
  extracted_full_name VARCHAR(120),
  extracted_dob      DATE,
  extracted_id_masked VARCHAR(20),
  name_matched       BOOLEAN,
  dob_matched        BOOLEAN,
  id_matched         BOOLEAN,
  image_quality      VARCHAR(20),
  confidence         NUMERIC(4,3),
  result             ocr_result NOT NULL,
  provider           VARCHAR(30) NOT NULL DEFAULT 'gemini',
  raw_response       JSONB,
  processed_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_ident_tutor ON tutor_identifications (tutor_id, processed_at DESC);

-- HĐ7–HĐ10: quyết định thẩm định của QTV
CREATE TABLE tutor_profile_reviews (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tutor_id      UUID NOT NULL REFERENCES tutor_profiles(user_id) ON DELETE CASCADE,
  submission_no SMALLINT NOT NULL,
  admin_id      UUID NOT NULL REFERENCES users(id),
  decision      VARCHAR(20) NOT NULL CHECK (decision IN ('approve', 'reject', 'request_supplement')),
  reason        TEXT,                                          -- "Lý do từ chối"
  checklist     JSONB NOT NULL DEFAULT '{}',                   -- các mục đã đối chiếu
  decided_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (decision = 'approve' OR reason IS NOT NULL)
);

-- -----------------------------------------------------------------------------
-- [D] QUY TRÌNH 2.2.3 — ỨNG TUYỂN, CHỌN GIA SƯ, THANH TOÁN PHÍ NHẬN LỚP
-- -----------------------------------------------------------------------------
CREATE TABLE tutor_applications (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id             UUID NOT NULL REFERENCES post_requests(id) ON DELETE CASCADE,
  tutor_id            UUID NOT NULL REFERENCES tutor_profiles(user_id),
  cover_letter        TEXT NOT NULL,                             -- HĐ2 thư giới thiệu
  proposed_fee        INTEGER NOT NULL CHECK (proposed_fee > 0), -- HĐ2 học phí đề xuất
  available_slots     JSONB NOT NULL DEFAULT '[]',
  match_score         NUMERIC(5,2) NOT NULL CHECK (match_score BETWEEN 0 AND 100),  -- HĐ3 (BR03)
  reputation_snapshot NUMERIC(5,2) NOT NULL,                     -- điểm uy tín tại thời điểm nộp
  rank_score          NUMERIC(6,2) NOT NULL,                     -- HĐ4 (BR04) = w1*match + w2*uy tín
  rank_no             SMALLINT,
  status              application_status NOT NULL DEFAULT 'submitted',
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (post_id, tutor_id)
);
CREATE INDEX idx_app_rank ON tutor_applications (post_id, rank_score DESC);

-- Chi tiết các tiêu chí tạo nên matchScore (giải thích được cho phụ huynh)
CREATE TABLE application_match_criteria (
  application_id UUID NOT NULL REFERENCES tutor_applications(id) ON DELETE CASCADE,
  criterion      VARCHAR(40) NOT NULL,     -- subject_grade, district, fee, schedule, experience, verified
  points         NUMERIC(5,2) NOT NULL,
  max_points     NUMERIC(5,2) NOT NULL,
  detail         TEXT,
  PRIMARY KEY (application_id, criterion)
);

-- HĐ6–HĐ8: yêu cầu nhận lớp gửi tới gia sư được chọn (có thể nhiều vòng nếu bị từ chối)
CREATE TABLE class_offers (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id          UUID NOT NULL REFERENCES post_requests(id),
  application_id   UUID NOT NULL REFERENCES tutor_applications(id),
  round_no         SMALLINT NOT NULL,
  status           offer_status NOT NULL DEFAULT 'pending',
  sent_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  respond_deadline TIMESTAMPTZ NOT NULL,
  responded_at     TIMESTAMPTZ,
  decline_reason   TEXT,
  payment_deadline TIMESTAMPTZ,                  -- đặt khi gia sư xác nhận (HĐ8→HĐ9)
  fee_rate         NUMERIC(4,3) CHECK (fee_rate BETWEEN 0.300 AND 0.350),     -- BR01
  fee_amount       INTEGER CHECK (fee_amount > 0),
  UNIQUE (post_id, round_no)
);
-- Mỗi bài đăng chỉ có tối đa 1 lời mời đang hiệu lực
CREATE UNIQUE INDEX uq_active_offer ON class_offers (post_id) WHERE status IN ('pending', 'accepted');

-- HĐ9–HĐ11: giao dịch thanh toán (transactions)
CREATE TABLE payment_transactions (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  receipt_code     VARCHAR(30) NOT NULL UNIQUE,
  offer_id         UUID NOT NULL REFERENCES class_offers(id),
  tutor_id         UUID NOT NULL REFERENCES users(id),
  amount           INTEGER NOT NULL CHECK (amount > 0),
  method           payment_method NOT NULL,
  gateway          VARCHAR(30) NOT NULL,                 -- vnpay / momo / payos / sandbox
  gateway_txn_id   VARCHAR(80) UNIQUE,
  transfer_code    VARCHAR(40) UNIQUE,                   -- nội dung chuyển khoản VietQR
  idempotency_key  VARCHAR(80) NOT NULL UNIQUE,          -- HĐ10 chống ghi nhận trùng
  status           payment_status NOT NULL DEFAULT 'pending',
  escrow           escrow_status  NOT NULL DEFAULT 'none',  -- HĐ11 ký quỹ phí
  expires_at       TIMESTAMPTZ NOT NULL,
  paid_at          TIMESTAMPTZ,
  reconciled_at    TIMESTAMPTZ,                          -- HĐ10 đối soát
  failure_reason   TEXT,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (status <> 'succeeded' OR paid_at IS NOT NULL)
);
CREATE UNIQUE INDEX uq_offer_paid ON payment_transactions (offer_id) WHERE status = 'succeeded';

-- HĐ10: nhật ký webhook từ cổng thanh toán
CREATE TABLE payment_webhook_events (
  id               BIGSERIAL PRIMARY KEY,
  gateway          VARCHAR(30) NOT NULL,
  event_id         VARCHAR(100) NOT NULL,
  transaction_id   UUID REFERENCES payment_transactions(id),
  payload          JSONB NOT NULL,
  signature_valid  BOOLEAN NOT NULL,
  processed_at     TIMESTAMPTZ,
  process_result   VARCHAR(30),                          -- applied / duplicate / rejected
  received_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (gateway, event_id)
);

-- HĐ12: Hợp đồng giới thiệu lớp = "lớp học" sau ghép, trung tâm của quy trình 2.2.4
CREATE TABLE class_referral_contracts (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code                VARCHAR(20) NOT NULL UNIQUE,
  post_id             UUID NOT NULL UNIQUE REFERENCES post_requests(id),
  offer_id            UUID NOT NULL UNIQUE REFERENCES class_offers(id),
  transaction_id      UUID NOT NULL UNIQUE REFERENCES payment_transactions(id),
  parent_id           UUID NOT NULL REFERENCES users(id),
  tutor_id            UUID NOT NULL REFERENCES users(id),
  agreed_fee_per_session INTEGER NOT NULL,
  contact_unlocked_at TIMESTAMPTZ NOT NULL,              -- BR02: chỉ tạo khi thanh toán thành công
  trial_deadline      TIMESTAMPTZ,                       -- vd. 10–14 ngày kể từ mở khóa
  status              class_status NOT NULL DEFAULT 'awaiting_schedule',
  official_started_at TIMESTAMPTZ,
  ended_at            TIMESTAMPTZ,
  end_reason          TEXT,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (parent_id <> tutor_id)
);
CREATE INDEX idx_contract_parent ON class_referral_contracts (parent_id, status);
CREATE INDEX idx_contract_tutor  ON class_referral_contracts (tutor_id, status);

-- -----------------------------------------------------------------------------
-- [E] QUY TRÌNH 2.2.4 — TRAO ĐỔI LỊCH, DẠY THỬ, LỚP CHÍNH THỨC
-- -----------------------------------------------------------------------------
-- HĐ2: tin nhắn trao đổi trong lớp
CREATE TABLE class_messages (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  contract_id     UUID NOT NULL REFERENCES class_referral_contracts(id) ON DELETE CASCADE,
  sender_id       UUID NOT NULL REFERENCES users(id),
  content         TEXT NOT NULL,
  attachment_key  TEXT,
  policy_warning  TEXT,                                  -- cảnh báo lộ liên hệ / ngoài nền tảng
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_msg_contract ON class_messages (contract_id, created_at);
CREATE TABLE class_message_reads (
  message_id UUID NOT NULL REFERENCES class_messages(id) ON DELETE CASCADE,
  user_id    UUID NOT NULL REFERENCES users(id),
  read_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (message_id, user_id)
);

-- HĐ3–HĐ4: đề xuất lịch dạy thử — CẢ HAI bên đều có thể đề xuất, giữ lịch sử
CREATE TABLE trial_schedule_proposals (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  contract_id      UUID NOT NULL REFERENCES class_referral_contracts(id) ON DELETE CASCADE,
  proposed_by      UUID NOT NULL REFERENCES users(id),
  proposer_role    party_role NOT NULL,
  trial_date       DATE NOT NULL,
  start_time       TIME NOT NULL,
  duration_minutes SMALLINT NOT NULL DEFAULT 90,
  mode             learning_mode NOT NULL,
  location         TEXT,
  trial_sessions   SMALLINT NOT NULL DEFAULT 1 CHECK (trial_sessions BETWEEN 1 AND 3),
  note             TEXT,
  exceeds_window   BOOLEAN NOT NULL DEFAULT FALSE,       -- vượt mốc cảnh báo (vd. 14 ngày)
  risk_ack_at      TIMESTAMPTZ,
  status           proposal_status NOT NULL DEFAULT 'proposed',
  auto_confirm_at  TIMESTAMPTZ,
  proposed_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX uq_open_proposal ON trial_schedule_proposals (contract_id)
  WHERE status IN ('proposed', 'accepted');

-- HĐ5–HĐ6: xác nhận của từng bên (bên đề xuất mặc nhiên đồng ý)
CREATE TABLE trial_schedule_responses (
  proposal_id   UUID NOT NULL REFERENCES trial_schedule_proposals(id) ON DELETE CASCADE,
  responder_id  UUID NOT NULL REFERENCES users(id),
  responder_role party_role NOT NULL,
  agreed        BOOLEAN NOT NULL,
  reason        TEXT,                                    -- lý do không thống nhất
  responded_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (proposal_id, responder_role),
  CHECK (agreed OR reason IS NOT NULL)
);

-- HĐ13–HĐ14: lịch học chính thức
CREATE TABLE official_schedules (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  contract_id        UUID NOT NULL REFERENCES class_referral_contracts(id) ON DELETE CASCADE,
  version_no         SMALLINT NOT NULL DEFAULT 1,
  start_date         DATE NOT NULL,
  sessions_per_week  SMALLINT NOT NULL CHECK (sessions_per_week BETWEEN 1 AND 14),
  mode               learning_mode NOT NULL,
  location           TEXT,
  fee_per_session    INTEGER NOT NULL,
  proposed_by        UUID NOT NULL REFERENCES users(id),
  parent_agreed_at   TIMESTAMPTZ,
  tutor_agreed_at    TIMESTAMPTZ,
  is_active          BOOLEAN NOT NULL DEFAULT FALSE,     -- TRUE khi cả 2 đã đồng ý
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (contract_id, version_no),
  CHECK (NOT is_active OR (parent_agreed_at IS NOT NULL AND tutor_agreed_at IS NOT NULL))
);
CREATE UNIQUE INDEX uq_active_schedule ON official_schedules (contract_id) WHERE is_active;
CREATE TABLE official_schedule_slots (
  id          SERIAL PRIMARY KEY,
  schedule_id UUID NOT NULL REFERENCES official_schedules(id) ON DELETE CASCADE,
  weekday     SMALLINT NOT NULL CHECK (weekday BETWEEN 1 AND 7),
  start_time  TIME NOT NULL,
  end_time    TIME NOT NULL CHECK (end_time > start_time)
);

-- HĐ7–HĐ8 & HĐ15: nhật ký buổi học (dạy thử + chính thức) và xác nhận của phụ huynh
CREATE TABLE lesson_sessions (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  contract_id        UUID NOT NULL REFERENCES class_referral_contracts(id) ON DELETE CASCADE,
  type               session_type NOT NULL,
  trial_proposal_id  UUID REFERENCES trial_schedule_proposals(id),
  schedule_id        UUID REFERENCES official_schedules(id),
  session_date       DATE NOT NULL,
  started_at         TIME,
  duration_minutes   SMALLINT NOT NULL CHECK (duration_minutes > 0),
  content_taught     TEXT NOT NULL,
  tutor_comment      TEXT,
  completed          BOOLEAN NOT NULL DEFAULT TRUE,
  logged_by          UUID NOT NULL REFERENCES users(id),
  parent_confirmation session_confirm NOT NULL DEFAULT 'pending',
  parent_feedback    TEXT,
  confirmed_at       TIMESTAMPTZ,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK ((type = 'trial'    AND trial_proposal_id IS NOT NULL) OR
         (type = 'official' AND schedule_id      IS NOT NULL))
);
CREATE INDEX idx_sessions_contract ON lesson_sessions (contract_id, session_date);

-- HĐ18: danh mục lý do từ chối theo 7 nhóm
CREATE TABLE rejection_reason_categories (
  code                VARCHAR(30) PRIMARY KEY,
  name                VARCHAR(120) NOT NULL,
  involves_other_party BOOLEAN NOT NULL,                -- HĐ19: TRUE → bắt buộc minh chứng
  sort_order          SMALLINT NOT NULL
);
CREATE TABLE rejection_reasons (
  id            SERIAL PRIMARY KEY,
  category_code VARCHAR(30) NOT NULL REFERENCES rejection_reason_categories(code),
  applies_to    party_role,                              -- NULL = cả hai bên
  label         VARCHAR(200) NOT NULL,
  is_active     BOOLEAN NOT NULL DEFAULT TRUE
);

-- HĐ9–HĐ11 & HĐ17: quyết định sau dạy thử của mỗi bên
CREATE TABLE post_trial_decisions (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  contract_id     UUID NOT NULL REFERENCES class_referral_contracts(id) ON DELETE CASCADE,
  party           party_role NOT NULL,
  user_id         UUID NOT NULL REFERENCES users(id),
  continue_class  BOOLEAN NOT NULL,
  reason_id       INTEGER REFERENCES rejection_reasons(id),
  reason_text     TEXT,
  decided_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (contract_id, party),
  CHECK (continue_class OR reason_id IS NOT NULL OR reason_text IS NOT NULL)
);

-- -----------------------------------------------------------------------------
-- [F] XỬ LÝ HỒ SƠ, HOÀN TIỀN, VI PHẠM, ĐÁNH GIÁ, ĐIỂM UY TÍN (HĐ16–HĐ31)
-- -----------------------------------------------------------------------------
-- HĐ22: hồ sơ xử lý lớp học (gom cả khiếu nại trong lúc học — HĐ15)
CREATE TABLE class_cases (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code             VARCHAR(20) NOT NULL UNIQUE,
  contract_id      UUID NOT NULL REFERENCES class_referral_contracts(id),
  type             case_type NOT NULL,
  opened_by        UUID REFERENCES users(id),             -- NULL = hệ thống tự mở
  reason_category  VARCHAR(30) REFERENCES rejection_reason_categories(code),
  requires_evidence BOOLEAN NOT NULL DEFAULT FALSE,       -- kết quả HĐ19
  status           case_status NOT NULL DEFAULT 'under_review',
  evidence_deadline TIMESTAMPTZ,
  opened_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  closed_at        TIMESTAMPTZ
);
CREATE INDEX idx_cases_open ON class_cases (status) WHERE status <> 'closed';

-- HĐ20: yêu cầu bổ sung minh chứng
CREATE TABLE case_evidence_requests (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id      UUID NOT NULL REFERENCES class_cases(id) ON DELETE CASCADE,
  requested_from UUID NOT NULL REFERENCES users(id),
  requested_by UUID REFERENCES users(id),                 -- NULL = hệ thống
  note         TEXT NOT NULL,
  deadline     TIMESTAMPTZ NOT NULL,
  fulfilled_at TIMESTAMPTZ,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- HĐ21: minh chứng (ảnh tin nhắn, lịch sử trao đổi, ghi chú buổi học, biên nhận, mô tả)
CREATE TABLE case_evidences (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id        UUID NOT NULL REFERENCES class_cases(id) ON DELETE CASCADE,
  request_id     UUID REFERENCES case_evidence_requests(id),
  submitted_by   UUID NOT NULL REFERENCES users(id),
  evidence_type  VARCHAR(20) NOT NULL CHECK (evidence_type IN
                 ('screenshot', 'chat_history', 'lesson_note', 'payment_receipt', 'description', 'other')),
  description    TEXT,
  storage_key    TEXT,
  ref_message_id UUID REFERENCES class_messages(id),
  ref_session_id UUID REFERENCES lesson_sessions(id),
  submitted_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (description IS NOT NULL OR storage_key IS NOT NULL)
);

-- HĐ23–HĐ24: kết luận của QTV
CREATE TABLE case_resolutions (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id         UUID NOT NULL UNIQUE REFERENCES class_cases(id),
  admin_id        UUID NOT NULL REFERENCES users(id),
  authenticity    VARCHAR(20) NOT NULL CHECK (authenticity IN ('verified', 'partially_verified', 'unverified', 'false_claim')),
  at_fault_party  party_role,                            -- NULL = không bên nào lỗi
  summary         TEXT NOT NULL,                         -- Biên bản xử lý
  decided_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
-- HĐ24–HĐ27: một kết luận có thể gồm nhiều hành động
CREATE TABLE case_resolution_actions (
  id             SERIAL PRIMARY KEY,
  resolution_id  UUID NOT NULL REFERENCES case_resolutions(id) ON DELETE CASCADE,
  action         resolution_action NOT NULL,
  target_user_id UUID REFERENCES users(id),
  amount         INTEGER CHECK (amount >= 0),
  note           TEXT,
  executed_at    TIMESTAMPTZ
);

-- HĐ26: phiếu xử lý giao dịch (hoàn tiền / giữ cọc)
CREATE TABLE refunds (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  transaction_id  UUID NOT NULL REFERENCES payment_transactions(id),
  case_id         UUID REFERENCES class_cases(id),
  requested_by    UUID REFERENCES users(id),
  amount          INTEGER NOT NULL CHECK (amount > 0),
  reason          TEXT NOT NULL,
  status          VARCHAR(20) NOT NULL DEFAULT 'requested'
                  CHECK (status IN ('requested', 'approved', 'rejected', 'processing', 'completed', 'failed')),
  gateway_ref     VARCHAR(80),
  approved_by     UUID REFERENCES users(id),
  processed_at    TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- HĐ13 (2.2.1) & HĐ27 (2.2.4): hồ sơ vi phạm
CREATE TABLE violations (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      UUID NOT NULL REFERENCES users(id),
  level        violation_level NOT NULL,
  source_type  VARCHAR(20) NOT NULL CHECK (source_type IN ('post', 'tutor_profile', 'class_case', 'message', 'payment')),
  source_id    UUID NOT NULL,
  description  TEXT NOT NULL,
  recorded_by  UUID REFERENCES users(id),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_violations_user ON violations (user_id, created_at DESC);

-- Lịch sử hạn chế / chặn tài khoản
CREATE TABLE account_restrictions (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES users(id),
  status      account_status NOT NULL,
  reason      TEXT NOT NULL,
  violation_id UUID REFERENCES violations(id),
  starts_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  ends_at     TIMESTAMPTZ,
  created_by  UUID NOT NULL REFERENCES users(id)
);

-- HĐ29: đánh giá (sau dạy thử / sau khi chính thức / sau hủy)
CREATE TABLE reviews (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  contract_id  UUID NOT NULL REFERENCES class_referral_contracts(id),
  reviewer_id  UUID NOT NULL REFERENCES users(id),
  reviewee_id  UUID NOT NULL REFERENCES users(id),
  stage        VARCHAR(20) NOT NULL CHECK (stage IN ('after_trial', 'after_official', 'after_cancel')),
  rating       SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment      TEXT,
  is_hidden    BOOLEAN NOT NULL DEFAULT FALSE,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (contract_id, reviewer_id, stage),
  CHECK (reviewer_id <> reviewee_id)
);

-- HĐ30: sổ cái điểm uy tín / điểm tích lũy (users.reputation_score là giá trị cộng dồn)
CREATE TABLE reputation_events (
  id             BIGSERIAL PRIMARY KEY,
  user_id        UUID NOT NULL REFERENCES users(id),
  reputation_delta NUMERIC(5,2) NOT NULL DEFAULT 0,
  points_delta   INTEGER NOT NULL DEFAULT 0,
  reason_code    VARCHAR(40) NOT NULL,     -- trial_on_time, class_official, review_5star, violation, no_show...
  source_type    VARCHAR(20) NOT NULL,
  source_id      UUID,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_rep_user ON reputation_events (user_id, created_at DESC);

-- HĐ28: thông báo gửi đến TỪNG NGƯỜI (không gửi theo vai trò)
CREATE TABLE notifications (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type          VARCHAR(40) NOT NULL,
  title         VARCHAR(200) NOT NULL,
  body          TEXT,
  action_required TEXT,
  link_to       TEXT,
  deadline_at   TIMESTAMPTZ,
  channels      notify_channel[] NOT NULL DEFAULT '{in_app}',
  read_at       TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_noti_unread ON notifications (user_id, created_at DESC) WHERE read_at IS NULL;

-- HĐ31: lịch sử chuyển trạng thái (bài đăng, hồ sơ GS, lớp, ca xử lý, giao dịch)
CREATE TABLE status_history (
  id           BIGSERIAL PRIMARY KEY,
  entity_type  VARCHAR(30) NOT NULL,
  entity_id    UUID NOT NULL,
  from_status  VARCHAR(40),
  to_status    VARCHAR(40) NOT NULL,
  changed_by   UUID REFERENCES users(id),          -- NULL = hệ thống / job hẹn giờ
  reason       TEXT,
  changed_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_status_hist ON status_history (entity_type, entity_id, changed_at);

-- HĐ31: nhật ký kiểm toán (gồm cả lượt xem ảnh CCCD, mở khóa SĐT)
CREATE TABLE audit_logs (
  id          BIGSERIAL PRIMARY KEY,
  actor_id    UUID REFERENCES users(id),
  actor_role  VARCHAR(20),
  action      VARCHAR(80) NOT NULL,
  entity_type VARCHAR(30) NOT NULL,
  entity_id   UUID,
  detail      JSONB NOT NULL DEFAULT '{}',
  ip_address  INET,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_audit_entity ON audit_logs (entity_type, entity_id);

-- =============================================================================
-- [G] RÀNG BUỘC NGHIỆP VỤ BẰNG TRIGGER
-- =============================================================================
CREATE OR REPLACE FUNCTION trg_touch_updated_at() RETURNS trigger AS $$
BEGIN NEW.updated_at := now(); RETURN NEW; END $$ LANGUAGE plpgsql;

CREATE TRIGGER t_users_touch     BEFORE UPDATE ON users                    FOR EACH ROW EXECUTE FUNCTION trg_touch_updated_at();
CREATE TRIGGER t_posts_touch     BEFORE UPDATE ON post_requests            FOR EACH ROW EXECUTE FUNCTION trg_touch_updated_at();
CREATE TRIGGER t_tutor_touch     BEFORE UPDATE ON tutor_profiles           FOR EACH ROW EXECUTE FUNCTION trg_touch_updated_at();
CREATE TRIGGER t_apps_touch      BEFORE UPDATE ON tutor_applications       FOR EACH ROW EXECUTE FUNCTION trg_touch_updated_at();
CREATE TRIGGER t_contract_touch  BEFORE UPDATE ON class_referral_contracts FOR EACH ROW EXECUTE FUNCTION trg_touch_updated_at();

-- BR03 (2.2.3 HĐ3): chỉ ứng tuyển khi bài đã duyệt, đang mở, chưa đủ 5 ứng viên,
-- và gia sư đã "Đã xác minh" + tài khoản không bị hạn chế (2.2.2 HĐ9)
CREATE OR REPLACE FUNCTION trg_check_application() RETURNS trigger AS $$
DECLARE p post_requests%ROWTYPE; tv tutor_verification_status; us account_status;
BEGIN
  SELECT * INTO p FROM post_requests WHERE id = NEW.post_id FOR UPDATE;
  IF p.moderation_status <> 'approved' OR p.recruit_status <> 'open'
     OR now() NOT BETWEEN p.application_open_at AND p.application_close_at THEN
    RAISE EXCEPTION 'Bài đăng không trong thời gian nhận ứng tuyển';
  END IF;
  IF p.applicant_count >= p.max_applicants THEN
    RAISE EXCEPTION 'Lớp đã đủ % ứng viên (BR03)', p.max_applicants;
  END IF;
  SELECT tp.verification_status, u.status INTO tv, us
    FROM tutor_profiles tp JOIN users u ON u.id = tp.user_id WHERE tp.user_id = NEW.tutor_id;
  IF tv IS DISTINCT FROM 'verified' THEN RAISE EXCEPTION 'Hồ sơ gia sư chưa được xác minh'; END IF;
  IF us IN ('restricted', 'blocked')  THEN RAISE EXCEPTION 'Tài khoản gia sư đang bị hạn chế'; END IF;
  UPDATE post_requests SET applicant_count = applicant_count + 1 WHERE id = NEW.post_id;
  RETURN NEW;
END $$ LANGUAGE plpgsql;
CREATE TRIGGER t_check_application BEFORE INSERT ON tutor_applications
  FOR EACH ROW EXECUTE FUNCTION trg_check_application();

-- BR02 (2.2.3 HĐ11): chỉ tạo hợp đồng/mở khóa liên hệ khi giao dịch thành công & đang ký quỹ
CREATE OR REPLACE FUNCTION trg_check_contract_payment() RETURNS trigger AS $$
DECLARE s payment_status; e escrow_status;
BEGIN
  SELECT status, escrow INTO s, e FROM payment_transactions WHERE id = NEW.transaction_id;
  IF s <> 'succeeded' OR e <> 'held' THEN
    RAISE EXCEPTION 'Chỉ mở khóa thông tin liên hệ khi thanh toán thành công và đã ký quỹ (BR02)';
  END IF;
  RETURN NEW;
END $$ LANGUAGE plpgsql;
CREATE TRIGGER t_check_contract_payment BEFORE INSERT ON class_referral_contracts
  FOR EACH ROW EXECUTE FUNCTION trg_check_contract_payment();

-- 2.2.4 HĐ11: khi đủ quyết định của 2 bên → tự chuyển trạng thái lớp
CREATE OR REPLACE FUNCTION trg_after_post_trial_decision() RETURNS trigger AS $$
DECLARE n INT; all_yes BOOLEAN; old_st class_status; new_st class_status;
BEGIN
  SELECT count(*), bool_and(continue_class) INTO n, all_yes
    FROM post_trial_decisions WHERE contract_id = NEW.contract_id;
  IF n = 2 THEN
    SELECT status INTO old_st FROM class_referral_contracts WHERE id = NEW.contract_id;
    new_st := CASE WHEN all_yes THEN 'official'::class_status ELSE 'pending_resolution'::class_status END;
    UPDATE class_referral_contracts
       SET status = new_st,
           official_started_at = CASE WHEN all_yes THEN now() ELSE official_started_at END
     WHERE id = NEW.contract_id;
    INSERT INTO status_history (entity_type, entity_id, from_status, to_status, reason)
    VALUES ('class', NEW.contract_id, old_st::text, new_st::text, 'Đủ xác nhận sau dạy thử của 2 bên');
  END IF;
  RETURN NEW;
END $$ LANGUAGE plpgsql;
CREATE TRIGGER t_after_post_trial_decision AFTER INSERT OR UPDATE ON post_trial_decisions
  FOR EACH ROW EXECUTE FUNCTION trg_after_post_trial_decision();

-- HĐ30: điểm uy tín được tính từ sổ cái, không sửa tay
CREATE OR REPLACE FUNCTION trg_apply_reputation() RETURNS trigger AS $$
BEGIN
  UPDATE users
     SET reputation_score = LEAST(100, GREATEST(0, reputation_score + NEW.reputation_delta)),
         reward_points    = GREATEST(0, reward_points + NEW.points_delta)
   WHERE id = NEW.user_id;
  RETURN NEW;
END $$ LANGUAGE plpgsql;
CREATE TRIGGER t_apply_reputation AFTER INSERT ON reputation_events
  FOR EACH ROW EXECUTE FUNCTION trg_apply_reputation();

-- Cập nhật điểm đánh giá trung bình của gia sư
CREATE OR REPLACE FUNCTION trg_refresh_tutor_rating() RETURNS trigger AS $$
BEGIN
  UPDATE tutor_profiles tp
     SET avg_rating = (SELECT round(avg(rating)::numeric, 2) FROM reviews
                        WHERE reviewee_id = tp.user_id AND NOT is_hidden)
   WHERE tp.user_id = NEW.reviewee_id;
  RETURN NEW;
END $$ LANGUAGE plpgsql;
CREATE TRIGGER t_refresh_tutor_rating AFTER INSERT OR UPDATE ON reviews
  FOR EACH ROW EXECUTE FUNCTION trg_refresh_tutor_rating();

-- =============================================================================
-- [H] VIEW HỖ TRỢ
-- =============================================================================
-- HĐ4 (BR04): danh sách ứng viên đã xếp hạng cho phụ huynh
CREATE VIEW v_ranked_applicants AS
SELECT a.post_id, a.id AS application_id, a.tutor_id, u.full_name,
       a.match_score, u.reputation_score, a.rank_score,
       rank() OVER (PARTITION BY a.post_id ORDER BY a.rank_score DESC, a.created_at) AS rank_no,
       a.proposed_fee, a.status, tp.avg_rating, tp.completed_classes
  FROM tutor_applications a
  JOIN users u           ON u.id = a.tutor_id
  JOIN tutor_profiles tp ON tp.user_id = a.tutor_id
 WHERE a.status NOT IN ('withdrawn');

-- Thông tin liên hệ CHỈ lộ qua hợp đồng đã mở khóa (BR02)
CREATE VIEW v_unlocked_contacts AS
SELECT c.id AS contract_id, c.tutor_id, c.parent_id,
       pu.full_name AS parent_name, pu.phone AS parent_phone, p.address_detail,
       tu.full_name AS tutor_name, tu.phone AS tutor_phone
  FROM class_referral_contracts c
  JOIN post_requests p ON p.id = c.post_id
  JOIN users pu ON pu.id = c.parent_id
  JOIN users tu ON tu.id = c.tutor_id
 WHERE c.contact_unlocked_at IS NOT NULL;

COMMIT;
