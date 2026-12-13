/**
 * Đặc tả CSDL quan hệ của TikTeach (nguồn duy nhất cho cả DDL lẫn ánh xạ đối tượng ↔ dòng).
 *
 * - Mỗi tập dữ liệu trong state là một bảng có cột kiểu rõ ràng, khóa chính, khóa ngoại, CHECK, chỉ mục.
 * - Mảng con có cấu trúc (lịch sử kiểm duyệt, tiêu chí chấm điểm, khung giờ học, ...) là bảng con
 *   (parent_id, seq) xóa theo dây chuyền.
 * - Đối tượng 1–1 nhỏ (xác nhận sau dạy thử, kết luận xử lý, ...) là cột jsonb.
 * - Mọi bảng có cột `extra jsonb`: giữ trường chưa có cột hoặc giá trị sai kiểu, để ghi/đọc không mất dữ liệu.
 */

export type ColType =
  | 'text'
  | 'int' // integer
  | 'bigint' // tiền (đ)
  | 'num' // double precision
  | 'bool'
  | 'ts' // timestamptz (chuỗi ISO)
  | 'date' // YYYY-MM-DD
  | 'text[]'
  | 'jsonb';

export interface ColSpec {
  /** tên cột (snake_case) */
  col: string;
  /** tên trường trong đối tượng (camelCase) */
  field: string;
  type: ColType;
  /** giá trị hợp lệ (CHECK) */
  values?: readonly (string | number)[];
  /** khoảng hợp lệ (CHECK) */
  min?: number;
  max?: number;
  /** khóa ngoại tới bảng (cột id) */
  ref?: string;
  /** cần chỉ mục */
  index?: boolean;
  comment?: string;
}

export interface ChildSpec {
  table: string;
  /** trường mảng trong đối tượng cha */
  field: string;
  /** trường luôn có (mảng bắt buộc): không có dòng con ⇒ đọc lại là [] */
  always?: boolean;
  cols: ColSpec[];
  comment?: string;
}

export interface TableSpec {
  table: string;
  cols: ColSpec[];
  children?: ChildSpec[];
  /** cột sinh tự động từ jsonb, chỉ để truy vấn/báo cáo (không ghi) */
  generated?: { col: string; type: 'text' | 'bigint'; expr: string }[];
  comment: string;
}

const MODE = ['Trực tiếp', 'Trực tuyến'] as const;
const SIDE = ['parent', 'tutor'] as const;
const ROLE = ['parent', 'tutor', 'admin'] as const;
const RESTRICTION = ['Bình thường', 'Cảnh báo', 'Tạm hạn chế', 'Chặn'] as const;
const CLASS_STATUS = [
  'Đang tuyển', 'Đã ứng tuyển', 'Được chọn', 'Chờ thanh toán', 'Đã mở thông tin', 'Chờ dạy thử',
  'Dạy chính thức', 'Chờ xử lý', 'Đã hủy', 'Kết thúc sau dạy thử', 'Đã kết thúc',
] as const;
const MODERATION = ['Chờ duyệt', 'Đã duyệt', 'Yêu cầu sửa', 'Từ chối', 'Bị chặn'] as const;
const OCR = ['Chờ xử lý', 'Đã xác minh', 'Cần bổ sung', 'Chờ thẩm định', 'Chuyển kiểm duyệt thủ công', 'Từ chối'] as const;
const REASON_CATEGORY = [
  'Không phù hợp chuyên môn', 'Không phù hợp lịch học', 'Thay đổi nhu cầu cá nhân', 'Lỗi từ bên còn lại',
  'Vấn đề thái độ', 'Vấn đề thanh toán', 'Lý do khác',
] as const;
const SIDE_STATUS = ['Chờ phản hồi', 'Đã xác nhận', 'Đã tự xác nhận', 'Từ chối'] as const;

const id = (comment?: string): ColSpec => ({ col: 'id', field: 'id', type: 'text', comment });

export const TABLES: TableSpec[] = [
  {
    table: 'accounts',
    comment: 'Tài khoản (phụ huynh, gia sư, quản trị viên)',
    cols: [
      id(),
      { col: 'role', field: 'role', type: 'text', values: ROLE, index: true },
      { col: 'full_name', field: 'fullName', type: 'text' },
      { col: 'email', field: 'email', type: 'text', index: true },
      { col: 'phone', field: 'phone', type: 'text' },
      { col: 'restriction', field: 'restriction', type: 'text', values: RESTRICTION },
      { col: 'restriction_reason', field: 'restrictionReason', type: 'text' },
      { col: 'reputation_score', field: 'reputationScore', type: 'num' },
      { col: 'reputation_factors', field: 'reputationFactors', type: 'text[]' },
      { col: 'reward_points', field: 'rewardPoints', type: 'int', comment: 'HĐ30 (2.2.4): điểm tích lũy' },
      { col: 'notify_email', field: 'notifyEmail', type: 'bool' },
      { col: 'notify_sms', field: 'notifySms', type: 'bool' },
      { col: 'notify_in_app', field: 'notifyInApp', type: 'bool' },
      { col: 'email_verified', field: 'emailVerified', type: 'bool' },
      { col: 'last_login_at', field: 'lastLoginAt', type: 'ts' },
    ],
    children: [
      {
        table: 'account_violations',
        field: 'violations', always: true,
        comment: 'Hồ sơ vi phạm của tài khoản (HĐ13 2.2.1, HĐ27 2.2.4)',
        cols: [
          { col: 'violation_id', field: 'id', type: 'text' },
          { col: 'violation_date', field: 'date', type: 'text' },
          { col: 'note', field: 'note', type: 'text' },
          { col: 'level', field: 'level', type: 'text' },
        ],
      },
    ],
  },
  {
    table: 'tutors',
    comment: 'Hồ sơ gia sư (quy trình 2.2.2)',
    cols: [
      id(),
      { col: 'user_id', field: 'userId', type: 'text', ref: 'accounts', index: true },
      { col: 'full_name', field: 'fullName', type: 'text' },
      { col: 'avatar_url', field: 'avatarUrl', type: 'text' },
      { col: 'university', field: 'university', type: 'text' },
      { col: 'major', field: 'major', type: 'text' },
      { col: 'study_year', field: 'studyYear', type: 'text' },
      { col: 'education_level', field: 'educationLevel', type: 'text' },
      { col: 'experience_years', field: 'experienceYears', type: 'num', min: 0 },
      { col: 'experience_text', field: 'experienceText', type: 'text' },
      { col: 'subjects', field: 'subjects', type: 'text[]' },
      { col: 'grades', field: 'grades', type: 'text[]' },
      { col: 'districts', field: 'districts', type: 'text[]' },
      { col: 'home_district', field: 'homeDistrict', type: 'text' },
      { col: 'availability', field: 'availability', type: 'text[]' },
      { col: 'expected_fee', field: 'expectedFee', type: 'bigint', min: 0 },
      { col: 'bio', field: 'bio', type: 'text' },
      { col: 'credentials', field: 'credentials', type: 'text' },
      { col: 'ocr_status', field: 'ocrStatus', type: 'text', values: OCR, index: true },
      { col: 'ocr_note', field: 'ocrNote', type: 'text' },
      { col: 'ocr_extracted_at', field: 'ocrExtractedAt', type: 'ts' },
      { col: 'ocr_confidence_note', field: 'ocrConfidenceNote', type: 'text' },
      { col: 'masked_cccd', field: 'maskedCccd', type: 'text' },
      { col: 'front_image_url', field: 'frontImageUrl', type: 'text' },
      { col: 'back_image_url', field: 'backImageUrl', type: 'text' },
      { col: 'profile_missing_fields', field: 'profileMissingFields', type: 'text[]' },
      { col: 'submission_no', field: 'submissionNo', type: 'int', min: 0 },
      { col: 'rejection_reason', field: 'rejectionReason', type: 'text' },
      { col: 'verified_at', field: 'verifiedAt', type: 'ts' },
      { col: 'verified_by', field: 'verifiedBy', type: 'text' },
      { col: 'reputation_score', field: 'reputationScore', type: 'num' },
      { col: 'reputation_breakdown', field: 'reputationBreakdown', type: 'jsonb' },
      { col: 'completed_classes', field: 'completedClasses', type: 'int', min: 0 },
      { col: 'avg_rating', field: 'avgRating', type: 'num' },
      { col: 'restriction', field: 'restriction', type: 'text', values: RESTRICTION },
      { col: 'is_busy_elsewhere', field: 'isBusyElsewhere', type: 'bool' },
    ],
    children: [
      {
        table: 'tutor_ocr_fields',
        field: 'ocrFields', always: true,
        comment: 'Kết quả đối chiếu OCR từng trường (HĐ3 2.2.2)',
        cols: [
          { col: 'field_name', field: 'field', type: 'text' },
          { col: 'declared', field: 'declared', type: 'text' },
          { col: 'extracted', field: 'extracted', type: 'text' },
          { col: 'matched', field: 'matched', type: 'bool' },
        ],
      },
      {
        table: 'tutor_documents',
        field: 'documents',
        comment: 'Bằng cấp / chứng chỉ đã tải lên (HĐ2 2.2.2)',
        cols: [
          { col: 'file_id', field: 'id', type: 'text', ref: 'stored_files' },
          { col: 'doc_type', field: 'docType', type: 'text', values: ['Bằng cấp', 'Chứng chỉ', 'Thẻ sinh viên', 'Bảng điểm', 'Khác'] },
          { col: 'title', field: 'title', type: 'text' },
          { col: 'file_name', field: 'fileName', type: 'text' },
          { col: 'mime_type', field: 'mimeType', type: 'text' },
          { col: 'size_bytes', field: 'sizeBytes', type: 'bigint', min: 0 },
          { col: 'uploaded_at', field: 'uploadedAt', type: 'ts' },
        ],
      },
      {
        table: 'tutor_verification_events',
        field: 'verificationHistory',
        comment: 'Lịch sử các lần nộp và thẩm định hồ sơ (HĐ7–HĐ10 2.2.2)',
        cols: [
          { col: 'submission_no', field: 'submissionNo', type: 'int' },
          { col: 'at', field: 'at', type: 'ts' },
          { col: 'actor', field: 'actor', type: 'text' },
          { col: 'step', field: 'step', type: 'text', values: ['Nộp hồ sơ', 'Kiểm tra tự động', 'OCR', 'QTV phê duyệt', 'QTV từ chối', 'QTV yêu cầu bổ sung'] },
          { col: 'result', field: 'result', type: 'text' },
          { col: 'note', field: 'note', type: 'text' },
        ],
      },
    ],
  },
  {
    table: 'classes',
    comment: 'Bài đăng tìm gia sư / lớp học (quy trình 2.2.1, 2.2.3, 2.2.4)',
    cols: [
      id(),
      { col: 'code', field: 'code', type: 'text', index: true },
      { col: 'parent_id', field: 'parentId', type: 'text', ref: 'accounts', index: true },
      { col: 'parent_name', field: 'parentName', type: 'text' },
      { col: 'subject', field: 'subject', type: 'text', index: true },
      { col: 'grade', field: 'grade', type: 'text' },
      { col: 'district', field: 'district', type: 'text', index: true },
      { col: 'mode', field: 'mode', type: 'text', values: MODE },
      { col: 'schedule_text', field: 'scheduleText', type: 'text' },
      { col: 'sessions_per_week', field: 'sessionsPerWeek', type: 'int', min: 1, max: 14 },
      { col: 'fee_per_session', field: 'feePerSession', type: 'bigint', min: 0 },
      { col: 'requirements', field: 'requirements', type: 'text' },
      { col: 'student_note', field: 'studentNote', type: 'text' },
      { col: 'status', field: 'status', type: 'text', values: CLASS_STATUS, index: true },
      { col: 'moderation_status', field: 'moderationStatus', type: 'text', values: MODERATION, index: true },
      { col: 'moderation_reason', field: 'moderationReason', type: 'text' },
      { col: 'revision', field: 'revision', type: 'int', min: 1 },
      { col: 'auto_check', field: 'autoCheck', type: 'jsonb', comment: 'HĐ7 (2.2.1): kết quả quét từ khóa' },
      { col: 'created_at', field: 'createdAt', type: 'ts', index: true },
      { col: 'approval_deadline', field: 'approvalDeadline', type: 'ts' },
      { col: 'approved_at', field: 'approvedAt', type: 'ts' },
      { col: 'application_open_at', field: 'applicationOpenAt', type: 'ts' },
      { col: 'application_deadline', field: 'applicationDeadline', type: 'ts' },
      { col: 'max_applicants', field: 'maxApplicants', type: 'int', min: 1, comment: 'BR03' },
      { col: 'selected_tutor_ids', field: 'selectedTutorIds', type: 'text[]' },
      { col: 'assigned_tutor_id', field: 'assignedTutorId', type: 'text', ref: 'tutors', index: true },
      { col: 'active_offer_id', field: 'activeOfferId', type: 'text', ref: 'offers' },
      { col: 'payment_deadline', field: 'paymentDeadline', type: 'ts' },
      { col: 'unlocked_at', field: 'unlockedAt', type: 'ts', comment: 'BR02: thời điểm mở khóa liên hệ' },
      { col: 'protected_parent_phone_ref', field: 'protectedParentPhoneRef', type: 'text' },
      { col: 'official_started_at', field: 'officialStartedAt', type: 'ts' },
      { col: 'parent_confirmation', field: 'parentConfirmation', type: 'jsonb', comment: 'HĐ9 (2.2.4)' },
      { col: 'tutor_confirmation', field: 'tutorConfirmation', type: 'jsonb', comment: 'HĐ10 (2.2.4)' },
      { col: 'case_id', field: 'caseId', type: 'text', ref: 'disputes' },
      { col: 'cancel_reason', field: 'cancelReason', type: 'text' },
      { col: 'settlement_decision', field: 'settlementDecision', type: 'jsonb', comment: 'HĐ24–HĐ27 (2.2.4): kết luận xử lý' },
    ],
    generated: [
      { col: 'settlement_outcome', type: 'text', expr: "settlement_decision->>'outcome'" },
      { col: 'monthly_fee_base', type: 'bigint', expr: 'fee_per_session * sessions_per_week * 4' },
    ],
    children: [
      {
        table: 'class_moderation_events',
        field: 'moderationHistory',
        comment: 'Lịch sử gửi / kiểm duyệt bài đăng (HĐ6–HĐ13 2.2.1)',
        cols: [
          { col: 'revision', field: 'revision', type: 'int' },
          { col: 'at', field: 'at', type: 'ts' },
          { col: 'actor', field: 'actor', type: 'text' },
          { col: 'action', field: 'action', type: 'text', values: ['Gửi bài', 'Gửi lại', 'Phê duyệt', 'Yêu cầu sửa', 'Từ chối', 'Chặn vi phạm'] },
          { col: 'reason', field: 'reason', type: 'text' },
          { col: 'snapshot', field: 'snapshot', type: 'jsonb' },
        ],
      },
    ],
  },
  {
    table: 'applications',
    comment: 'Hồ sơ ứng tuyển (HĐ2–HĐ4 2.2.3)',
    cols: [
      id(),
      { col: 'class_id', field: 'classId', type: 'text', ref: 'classes', index: true },
      { col: 'tutor_id', field: 'tutorId', type: 'text', ref: 'tutors', index: true },
      { col: 'intro', field: 'intro', type: 'text' },
      { col: 'available_slots', field: 'availableSlots', type: 'text[]' },
      { col: 'proposed_fee', field: 'proposedFee', type: 'bigint', min: 0 },
      { col: 'match_score', field: 'matchScore', type: 'num', min: 0, max: 100, comment: 'BR03' },
      { col: 'rank_score', field: 'rankScore', type: 'num', comment: 'BR04' },
      { col: 'rank_no', field: 'rankNo', type: 'int', min: 1 },
      { col: 'priority_order', field: 'priorityOrder', type: 'int' },
      { col: 'status', field: 'status', type: 'text', values: ['Đã nộp', 'Được mời nhận lớp', 'Đã nhận lời', 'Từ chối lời mời', 'Hết hạn phản hồi', 'Không được chọn', 'Đã nhận lớp'] },
      { col: 'created_at', field: 'createdAt', type: 'ts' },
    ],
    children: [
      {
        table: 'application_match_criteria',
        field: 'matchCriteria', always: true,
        comment: 'Điểm từng tiêu chí phù hợp (môn, khối, khu vực, học phí, lịch, kinh nghiệm)',
        cols: [
          { col: 'label', field: 'label', type: 'text' },
          { col: 'points', field: 'points', type: 'num' },
          { col: 'detail', field: 'detail', type: 'text' },
        ],
      },
    ],
  },
  {
    table: 'offers',
    comment: 'Lời mời nhận lớp gửi gia sư được chọn (HĐ7–HĐ11 2.2.3)',
    cols: [
      id(),
      { col: 'class_id', field: 'classId', type: 'text', ref: 'classes', index: true },
      { col: 'application_id', field: 'applicationId', type: 'text', ref: 'applications' },
      { col: 'tutor_id', field: 'tutorId', type: 'text', ref: 'tutors', index: true },
      { col: 'round_no', field: 'roundNo', type: 'int', min: 1 },
      { col: 'status', field: 'status', type: 'text', values: ['Chờ gia sư phản hồi', 'Chờ thanh toán', 'Đã thanh toán', 'Gia sư từ chối', 'Hết hạn phản hồi', 'Quá hạn thanh toán', 'Đã hủy'], index: true },
      { col: 'sent_at', field: 'sentAt', type: 'ts' },
      { col: 'respond_deadline', field: 'respondDeadline', type: 'ts' },
      { col: 'responded_at', field: 'respondedAt', type: 'ts' },
      { col: 'decline_reason', field: 'declineReason', type: 'text' },
      { col: 'payment_deadline', field: 'paymentDeadline', type: 'ts' },
      { col: 'fee_rate', field: 'feeRate', type: 'num', min: 0.3, max: 0.35, comment: 'BR01' },
      { col: 'monthly_fee_base', field: 'monthlyFeeBase', type: 'bigint', min: 0 },
      { col: 'fee_amount', field: 'feeAmount', type: 'bigint', min: 0 },
    ],
  },
  {
    table: 'trial_schedules',
    comment: 'Đề xuất / xác nhận lịch dạy thử (HĐ3–HĐ6 2.2.4)',
    cols: [
      id(),
      { col: 'class_id', field: 'classId', type: 'text', ref: 'classes', index: true },
      { col: 'trial_date', field: 'date', type: 'date' },
      { col: 'trial_time', field: 'time', type: 'text' },
      { col: 'mode', field: 'mode', type: 'text', values: MODE },
      { col: 'location', field: 'location', type: 'text' },
      { col: 'trial_sessions', field: 'trialSessions', type: 'int', min: 1 },
      { col: 'note', field: 'note', type: 'text' },
      { col: 'proposed_by_role', field: 'proposedByRole', type: 'text', values: SIDE },
      { col: 'proposed_at', field: 'proposedAt', type: 'ts' },
      { col: 'auto_confirm_at', field: 'autoConfirmAt', type: 'ts' },
      { col: 'is_over_14_days', field: 'isOver14Days', type: 'bool' },
      { col: 'tutor_risk_ack_at', field: 'tutorRiskAckAt', type: 'ts' },
      { col: 'parent_risk_ack_at', field: 'parentRiskAckAt', type: 'ts' },
      { col: 'parent_status', field: 'parentStatus', type: 'text', values: SIDE_STATUS },
      { col: 'tutor_status', field: 'tutorStatus', type: 'text', values: SIDE_STATUS },
      { col: 'reject_reason', field: 'rejectReason', type: 'text' },
      { col: 'superseded', field: 'superseded', type: 'bool' },
    ],
  },
  {
    table: 'trial_logs',
    comment: 'Nhật ký buổi dạy thử và buổi học chính thức (HĐ8, HĐ15 2.2.4)',
    cols: [
      id(),
      { col: 'class_id', field: 'classId', type: 'text', ref: 'classes', index: true },
      { col: 'session_type', field: 'sessionType', type: 'text', values: ['Dạy thử', 'Chính thức'] },
      { col: 'session_date', field: 'sessionDate', type: 'text' },
      { col: 'duration_minutes', field: 'durationMinutes', type: 'int', min: 0 },
      { col: 'content', field: 'content', type: 'text' },
      { col: 'tutor_comment', field: 'tutorComment', type: 'text' },
      { col: 'completed', field: 'completed', type: 'bool' },
      { col: 'parent_confirmation', field: 'parentConfirmation', type: 'text', values: ['Chờ xác nhận', 'Đã xác nhận', 'Có phản hồi'] },
      { col: 'parent_feedback', field: 'parentFeedback', type: 'text' },
      { col: 'confirmed_at', field: 'confirmedAt', type: 'ts' },
      { col: 'created_at', field: 'createdAt', type: 'ts' },
    ],
  },
  {
    table: 'official_schedules',
    comment: 'Lịch học chính thức (HĐ13–HĐ14 2.2.4)',
    cols: [
      id(),
      { col: 'class_id', field: 'classId', type: 'text', ref: 'classes', index: true },
      { col: 'version', field: 'version', type: 'int', min: 1 },
      { col: 'start_date', field: 'startDate', type: 'date' },
      { col: 'sessions_per_week', field: 'sessionsPerWeek', type: 'int', min: 1 },
      { col: 'mode', field: 'mode', type: 'text', values: MODE },
      { col: 'location', field: 'location', type: 'text' },
      { col: 'note', field: 'note', type: 'text' },
      { col: 'proposed_by_role', field: 'proposedByRole', type: 'text', values: SIDE },
      { col: 'proposed_at', field: 'proposedAt', type: 'ts' },
      { col: 'parent_agreed_at', field: 'parentAgreedAt', type: 'ts' },
      { col: 'tutor_agreed_at', field: 'tutorAgreedAt', type: 'ts' },
      { col: 'status', field: 'status', type: 'text', values: ['Chờ xác nhận', 'Đã chốt', 'Bị từ chối', 'Đã thay thế'] },
      { col: 'reject_reason', field: 'rejectReason', type: 'text' },
    ],
    children: [
      {
        table: 'official_schedule_slots',
        field: 'slots', always: true,
        comment: 'Khung giờ trong tuần của lịch chính thức',
        cols: [
          { col: 'weekday', field: 'weekday', type: 'int', min: 1, max: 7, comment: '1 = Thứ 2 … 7 = Chủ nhật' },
          { col: 'start_time', field: 'start', type: 'text' },
          { col: 'end_time', field: 'end', type: 'text' },
        ],
      },
    ],
  },
  {
    table: 'transactions',
    comment: 'Giao dịch phí nhận lớp, ký quỹ, hoàn tiền (HĐ9–HĐ11 2.2.3, HĐ26 2.2.4)',
    cols: [
      id(),
      { col: 'receipt_code', field: 'receiptCode', type: 'text' },
      { col: 'class_id', field: 'classId', type: 'text', ref: 'classes', index: true },
      { col: 'class_title', field: 'classTitle', type: 'text' },
      { col: 'tutor_id', field: 'tutorId', type: 'text', ref: 'tutors', index: true },
      { col: 'tutor_name', field: 'tutorName', type: 'text' },
      { col: 'offer_id', field: 'offerId', type: 'text', ref: 'offers' },
      { col: 'amount', field: 'amount', type: 'bigint', min: 0 },
      { col: 'method', field: 'method', type: 'text', values: ['Chuyển khoản VietQR', 'Ví điện tử', 'Thẻ nội địa'] },
      { col: 'status', field: 'status', type: 'text', values: ['Thành công', 'Đang hoàn tiền', 'Đã hoàn tiền', 'Thất bại'], index: true },
      { col: 'paid_at', field: 'paidAt', type: 'ts', index: true },
      { col: 'escrow_status', field: 'escrowStatus', type: 'text', values: ['Đang ký quỹ', 'Đã giải ngân', 'Đã hoàn', 'Giữ lại theo chính sách'] },
      { col: 'gateway_txn_id', field: 'gatewayTxnId', type: 'text' },
      { col: 'reconciled_at', field: 'reconciledAt', type: 'ts' },
      { col: 'transfer_code', field: 'transferCode', type: 'text' },
      { col: 'qr_payload', field: 'qrPayload', type: 'text' },
      { col: 'qr_data_url', field: 'qrDataUrl', type: 'text' },
      { col: 'refund_eligible', field: 'refundEligible', type: 'bool' },
      { col: 'refund_status', field: 'refundStatus', type: 'text', values: ['Chưa yêu cầu', 'Đang xem xét', 'Đã hoàn tiền', 'Từ chối hoàn tiền'] },
      { col: 'refund_reason', field: 'refundReason', type: 'text' },
      { col: 'refunded_amount', field: 'refundedAmount', type: 'bigint', min: 0 },
    ],
    children: [
      {
        table: 'transaction_refund_events',
        field: 'refundTimeline',
        comment: 'Các mốc xử lý hoàn tiền',
        cols: [
          { col: 'event_time', field: 'time', type: 'text' },
          { col: 'label', field: 'label', type: 'text' },
        ],
      },
    ],
  },
  {
    table: 'disputes',
    comment: 'Hồ sơ xử lý lớp học / khiếu nại (HĐ16–HĐ28 2.2.4)',
    cols: [
      id(),
      { col: 'class_id', field: 'classId', type: 'text', ref: 'classes', index: true },
      { col: 'class_code', field: 'classCode', type: 'text' },
      { col: 'case_type', field: 'caseType', type: 'text', values: ['Sau dạy thử', 'Trong quá trình học', 'Thanh toán', 'Khác'] },
      { col: 'reporter_role', field: 'reporterRole', type: 'text', values: SIDE },
      { col: 'reporter_account_id', field: 'reporterAccountId', type: 'text', ref: 'accounts', index: true },
      { col: 'reporter_name', field: 'reporterName', type: 'text' },
      { col: 'category', field: 'category', type: 'text' },
      { col: 'reason_category', field: 'reasonCategory', type: 'text', values: REASON_CATEGORY, comment: 'HĐ18: 7 nhóm lý do' },
      { col: 'description', field: 'description', type: 'text' },
      { col: 'requires_evidence', field: 'requiresEvidence', type: 'bool' },
      { col: 'evidence_deadline', field: 'evidenceDeadline', type: 'ts' },
      { col: 'evidence_file_ids', field: 'evidenceFileIds', type: 'text[]' },
      { col: 'evidence_files', field: 'evidenceFiles', type: 'text[]', comment: 'tên tệp cũ (bản trước)' },
      { col: 'status', field: 'status', type: 'text', values: ['Đang mở', 'Cần bổ sung thông tin', 'Đã giải quyết'], index: true },
      { col: 'admin_request_note', field: 'adminRequestNote', type: 'text' },
      { col: 'supplement_note', field: 'supplementNote', type: 'text' },
      { col: 'resolution', field: 'resolution', type: 'jsonb' },
      { col: 'created_at', field: 'createdAt', type: 'ts' },
    ],
    children: [
      {
        table: 'dispute_timeline',
        field: 'timeline',
        comment: 'Dòng thời gian của hồ sơ xử lý',
        cols: [
          { col: 'at', field: 'at', type: 'ts' },
          { col: 'actor', field: 'actor', type: 'text' },
          { col: 'label', field: 'label', type: 'text' },
        ],
      },
    ],
  },
  {
    table: 'reviews',
    comment: 'Đánh giá theo giai đoạn (HĐ29 2.2.4)',
    cols: [
      id(),
      { col: 'class_id', field: 'classId', type: 'text', ref: 'classes', index: true },
      { col: 'class_title', field: 'classTitle', type: 'text' },
      { col: 'stage', field: 'stage', type: 'text', values: ['Sau dạy thử', 'Sau khi học chính thức', 'Sau khi hủy lớp'] },
      { col: 'from_role', field: 'fromRole', type: 'text', values: SIDE },
      { col: 'from_account_id', field: 'fromAccountId', type: 'text', ref: 'accounts' },
      { col: 'from_name', field: 'fromName', type: 'text' },
      { col: 'target_tutor_id', field: 'targetTutorId', type: 'text', ref: 'tutors', index: true },
      { col: 'target_account_id', field: 'targetAccountId', type: 'text', ref: 'accounts', index: true },
      { col: 'target_name', field: 'targetName', type: 'text' },
      { col: 'rating', field: 'rating', type: 'int', min: 1, max: 5 },
      { col: 'comment', field: 'comment', type: 'text' },
      { col: 'created_at', field: 'createdAt', type: 'ts' },
    ],
  },
  {
    table: 'reputation_events',
    comment: 'Sổ cái điểm uy tín / điểm tích lũy (HĐ30 2.2.4)',
    cols: [
      id(),
      { col: 'account_id', field: 'accountId', type: 'text', ref: 'accounts', index: true },
      { col: 'class_id', field: 'classId', type: 'text', ref: 'classes' },
      { col: 'delta', field: 'delta', type: 'num' },
      { col: 'points', field: 'points', type: 'num' },
      { col: 'reason', field: 'reason', type: 'text' },
      { col: 'created_at', field: 'createdAt', type: 'ts' },
    ],
  },
  {
    table: 'notifications',
    comment: 'Thông báo trong ứng dụng',
    cols: [
      id(),
      { col: 'target_role', field: 'targetRole', type: 'text', values: ROLE },
      { col: 'target_account_id', field: 'targetAccountId', type: 'text', ref: 'accounts', index: true },
      { col: 'title', field: 'title', type: 'text' },
      { col: 'actor', field: 'actor', type: 'text' },
      { col: 'action_required', field: 'actionRequired', type: 'text' },
      { col: 'deadline_text', field: 'deadlineText', type: 'text' },
      { col: 'link_to', field: 'linkTo', type: 'text' },
      { col: 'is_read', field: 'read', type: 'bool' },
      { col: 'channels_delivered', field: 'channelsDelivered', type: 'text[]' },
      { col: 'created_at', field: 'createdAt', type: 'ts', index: true },
    ],
  },
  {
    table: 'messages',
    comment: 'Tin nhắn trong lớp (HĐ2 2.2.4)',
    cols: [
      id(),
      { col: 'class_id', field: 'classId', type: 'text', ref: 'classes', index: true },
      { col: 'sender_role', field: 'senderRole', type: 'text', values: SIDE },
      { col: 'sender_name', field: 'senderName', type: 'text' },
      { col: 'content', field: 'content', type: 'text' },
      { col: 'attachment_name', field: 'attachmentName', type: 'text' },
      { col: 'attachment_url', field: 'attachmentUrl', type: 'text' },
      { col: 'read_by', field: 'readBy', type: 'text[]' },
      { col: 'policy_warning', field: 'policyWarning', type: 'text' },
      { col: 'created_at', field: 'createdAt', type: 'ts' },
    ],
  },
  {
    table: 'audit_logs',
    comment: 'Nhật ký kiểm toán (HĐ31 2.2.4)',
    cols: [
      id(),
      { col: 'actor', field: 'actor', type: 'text' },
      { col: 'actor_role', field: 'actorRole', type: 'text' },
      { col: 'action', field: 'action', type: 'text' },
      { col: 'target', field: 'target', type: 'text' },
      { col: 'detail', field: 'detail', type: 'text' },
      { col: 'created_at', field: 'createdAt', type: 'ts', index: true },
    ],
  },
  /* ------------------------ Dữ liệu bí mật (chỉ server) ------------------------ */
  {
    table: 'auth_credentials',
    comment: 'Mật khẩu đã băm (scrypt) — khóa = mã tài khoản',
    cols: [
      id(),
      { col: 'account_id', field: 'accountId', type: 'text', ref: 'accounts' },
      { col: 'password_hash', field: 'passwordHash', type: 'text' },
      { col: 'email_verified', field: 'emailVerified', type: 'bool' },
    ],
  },
  {
    table: 'auth_otps',
    comment: 'Mã OTP xác thực email / đặt lại mật khẩu',
    cols: [
      id(),
      { col: 'code', field: 'code', type: 'text' },
      { col: 'email', field: 'email', type: 'text' },
      { col: 'purpose', field: 'purpose', type: 'text', values: ['reset-password', 'verify-email'] },
      { col: 'expires_at_ms', field: 'expiresAt', type: 'bigint' },
      { col: 'attempts', field: 'attempts', type: 'int', min: 0 },
    ],
  },
  {
    table: 'payment_intents',
    comment: 'Phiên thanh toán (khóa idempotency = id phiên)',
    cols: [
      id(),
      { col: 'class_id', field: 'classId', type: 'text', ref: 'classes', index: true },
      { col: 'class_code', field: 'classCode', type: 'text' },
      { col: 'tutor_id', field: 'tutorId', type: 'text', ref: 'tutors' },
      { col: 'offer_id', field: 'offerId', type: 'text', ref: 'offers' },
      { col: 'amount', field: 'amount', type: 'bigint', min: 0 },
      { col: 'method', field: 'method', type: 'text' },
      { col: 'transfer_code', field: 'transferCode', type: 'text', index: true },
      { col: 'bank_name', field: 'bankName', type: 'text' },
      { col: 'bank_account_number', field: 'bankAccountNumber', type: 'text' },
      { col: 'bank_account_name', field: 'bankAccountName', type: 'text' },
      { col: 'qr_payload', field: 'qrPayload', type: 'text' },
      { col: 'qr_data_url', field: 'qrDataUrl', type: 'text' },
      { col: 'confirmation_otp', field: 'confirmationOtp', type: 'text' },
      { col: 'status', field: 'status', type: 'text', values: ['pending', 'paid', 'failed', 'expired'] },
      { col: 'failure_reason', field: 'failureReason', type: 'text' },
      { col: 'gateway_txn_id', field: 'gatewayTxnId', type: 'text' },
      { col: 'created_at', field: 'createdAt', type: 'ts' },
      { col: 'expires_at', field: 'expiresAt', type: 'ts' },
    ],
  },
  {
    table: 'payment_webhook_events',
    comment: 'Nhật ký webhook cổng thanh toán (HĐ10 2.2.3, chống xử lý trùng)',
    cols: [
      id(),
      { col: 'event_id', field: 'eventId', type: 'text', index: true },
      { col: 'intent_id', field: 'intentId', type: 'text' },
      { col: 'transfer_code', field: 'transferCode', type: 'text' },
      { col: 'status', field: 'status', type: 'text', values: ['PAID', 'FAILED'] },
      { col: 'amount', field: 'amount', type: 'bigint' },
      { col: 'gateway_txn_id', field: 'gatewayTxnId', type: 'text' },
      { col: 'result', field: 'result', type: 'text', values: ['applied', 'duplicate', 'rejected'] },
      { col: 'note', field: 'note', type: 'text' },
      { col: 'received_at', field: 'receivedAt', type: 'ts' },
    ],
  },
  {
    table: 'stored_files',
    comment: 'Siêu dữ liệu tệp; nội dung nằm trong Supabase Storage (bucket riêng tư)',
    cols: [
      id(),
      { col: 'purpose', field: 'purpose', type: 'text', values: ['cccd', 'tutor-document', 'evidence', 'message', 'avatar'], index: true },
      { col: 'owner_account_id', field: 'ownerAccountId', type: 'text', ref: 'accounts', index: true },
      { col: 'tutor_id', field: 'tutorId', type: 'text', ref: 'tutors' },
      { col: 'class_id', field: 'classId', type: 'text', ref: 'classes' },
      { col: 'file_name', field: 'fileName', type: 'text' },
      { col: 'mime_type', field: 'mimeType', type: 'text' },
      { col: 'size_bytes', field: 'sizeBytes', type: 'bigint', min: 0 },
      { col: 'sha256', field: 'sha256', type: 'text' },
      { col: 'storage_key', field: 'diskName', type: 'text' },
      { col: 'uploaded_at', field: 'uploadedAt', type: 'ts' },
    ],
  },
];

/** Bảng cấu hình chung (config, draftPost, schemaVersion, ...): khóa → giá trị jsonb */
export const META_TABLE = 'app_meta';

/** Bảng báo cáo (view) — chỉ đọc, phục vụ thống kê/đối chiếu trên Supabase */
export const VIEWS: { name: string; comment: string; sql: string }[] = [
  {
    name: 'v_class_overview',
    comment: 'Tổng quan lớp: phụ huynh, gia sư được giao, số ứng viên, phí tháng đầu',
    sql: `select c.code, c.subject, c.grade, c.district, c.mode, c.status, c.moderation_status,
       c.fee_per_session, c.sessions_per_week, c.monthly_fee_base,
       p.full_name as parent_name, t.full_name as tutor_name,
       (select count(*) from %s.applications a where a.class_id = c.id) as applicant_count,
       c.max_applicants, c.created_at, c.approved_at, c.unlocked_at, c.settlement_outcome, c.id as class_id
  from %s.classes c
  left join %s.accounts p on p.id = c.parent_id
  left join %s.tutors t on t.id = c.assigned_tutor_id`,
  },
  {
    name: 'v_ranked_applicants',
    comment: 'BR04: ứng viên xếp hạng theo rank_score trong từng lớp',
    sql: `select c.code as class_code, a.rank_no, t.full_name as tutor_name, a.match_score, t.reputation_score,
       a.rank_score, a.proposed_fee, a.status, a.created_at, a.class_id, a.tutor_id
  from %s.applications a
  join %s.classes c on c.id = a.class_id
  join %s.tutors t on t.id = a.tutor_id`,
  },
  {
    name: 'v_revenue_by_month',
    comment: 'Doanh thu phí nhận lớp theo tháng (giờ Việt Nam)',
    sql: `select date_trunc('month', paid_at at time zone 'Asia/Ho_Chi_Minh')::date as month,
       count(*) filter (where status <> 'Thất bại') as paid_count,
       coalesce(sum(amount) filter (where status <> 'Thất bại'), 0) as gross_amount,
       coalesce(sum(refunded_amount), 0) as refunded_amount,
       coalesce(sum(amount) filter (where escrow_status = 'Đang ký quỹ'), 0) as in_escrow
  from %s.transactions
 group by 1`,
  },
  {
    name: 'v_tutor_verification_queue',
    comment: 'Hàng chờ thẩm định hồ sơ gia sư (HĐ7 2.2.2)',
    sql: `select t.id as tutor_id, t.full_name, a.email, t.ocr_status, t.submission_no, t.profile_missing_fields,
       (select count(*) from %s.tutor_documents d where d.parent_id = t.id) as document_count
  from %s.tutors t
  left join %s.accounts a on a.id = t.user_id
 where t.ocr_status in ('Chờ thẩm định', 'Chuyển kiểm duyệt thủ công', 'Cần bổ sung')`,
  },
];

export const SQL_TYPE: Record<ColType, string> = {
  text: 'text',
  int: 'integer',
  bigint: 'bigint',
  num: 'double precision',
  bool: 'boolean',
  ts: 'timestamptz',
  date: 'date',
  'text[]': 'text[]',
  jsonb: 'jsonb',
};
