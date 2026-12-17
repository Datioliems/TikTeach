export type UserRole = 'guest' | 'parent' | 'tutor' | 'admin';

export type ViewSimMode = 'normal' | 'loading' | 'empty' | 'error' | 'success';

export type ClassStatus =
  | 'Đang tuyển'
  | 'Đã ứng tuyển'
  | 'Được chọn'
  | 'Chờ thanh toán'
  | 'Đã mở thông tin'
  | 'Chờ dạy thử'
  | 'Dạy chính thức'
  | 'Chờ xử lý'
  | 'Đã hủy'
  | 'Kết thúc sau dạy thử'
  | 'Đã kết thúc';

export type ModerationStatus = 'Chờ duyệt' | 'Đã duyệt' | 'Yêu cầu sửa' | 'Từ chối' | 'Bị chặn';

/**
 * Quy trình 2.2.2:
 * - 'Chờ xử lý'                 : chưa nộp hồ sơ xác minh
 * - 'Cần bổ sung'               : HĐ4 → HĐ5/HĐ6 (thiếu thông tin hoặc OCR không khớp)
 * - 'Chờ thẩm định'             : HĐ4 → HĐ7 (hồ sơ đủ, OCR khớp, chờ QTV)
 * - 'Chuyển kiểm duyệt thủ công': OCR lỗi dịch vụ, QTV đối chiếu thủ công (vẫn là HĐ7)
 * - 'Đã xác minh'               : HĐ9
 * - 'Từ chối'                   : HĐ8 → HĐ10 (kèm lý do, gia sư sửa và nộp lại)
 */
export type OcrStatus =
  | 'Chờ xử lý'
  | 'Đã xác minh'
  | 'Cần bổ sung'
  | 'Chờ thẩm định'
  | 'Chuyển kiểm duyệt thủ công'
  | 'Từ chối';

export type RejectReasonCategory =
  | 'Không phù hợp chuyên môn'
  | 'Không phù hợp lịch học'
  | 'Thay đổi nhu cầu cá nhân'
  | 'Lỗi từ bên còn lại'
  | 'Vấn đề thái độ'
  | 'Vấn đề thanh toán'
  | 'Lý do khác';

export type AccountRestriction = 'Bình thường' | 'Cảnh báo' | 'Tạm hạn chế' | 'Chặn';

export type SettlementOutcome =
  | 'Hoàn tiền'
  | 'Không hoàn tiền'
  | 'Hủy lớp'
  | 'Mở lại lớp'
  | 'Kết thúc sau dạy thử'
  | 'Tiếp tục dạy chính thức';

export type RefundMode = 'Hoàn 100%' | 'Hoàn một phần' | 'Giữ phí' | 'Không áp dụng';

export interface AccountRecord {
  id: string;
  role: Exclude<UserRole, 'guest'>;
  authProvider?: 'google';
  fullName: string;
  email: string;
  phone: string;
  restriction: AccountRestriction;
  restrictionReason?: string;
  reputationScore: number;
  reputationFactors: string[];
  violations: { id: string; date: string; note: string; level: string }[];
  notifyEmail: boolean;
  notifySms: boolean;
  notifyInApp: boolean;
  emailVerified?: boolean;
  lastLoginAt?: string;
  /** HĐ30 (2.2.4): điểm tích lũy */
  rewardPoints?: number;
}

/** Tệp tải lên (lưu trên đĩa, chỉ giữ siêu dữ liệu trong state) */
export interface StoredFileRef {
  id: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  uploadedAt: string;
}

/** Minh chứng của lớp — server tính theo người xem khi trả state, không lưu trong DB JSON */
export interface EvidenceFileRef extends StoredFileRef {
  classId: string;
  uploaderAccountId: string;
}

export interface TutorDocument extends StoredFileRef {
  docType: 'Bằng cấp' | 'Chứng chỉ' | 'Thẻ sinh viên' | 'Bảng điểm' | 'Khác';
  title: string;
}

export interface TutorVerificationEvent {
  submissionNo: number;
  at: string;
  actor: string;
  step: 'Nộp hồ sơ' | 'Kiểm tra tự động' | 'OCR' | 'QTV phê duyệt' | 'QTV từ chối' | 'QTV yêu cầu bổ sung';
  result: string;
  note?: string;
}

export interface TutorProfile {
  id: string;
  userId: string;
  fullName: string;
  avatarUrl: string;
  university: string;
  major: string;
  studyYear: string;
  subjects: string[];
  grades: string[];
  districts: string[];
  availability: string[];
  expectedFee: number;
  bio: string;
  credentials: string;
  ocrStatus: OcrStatus;
  ocrNote?: string;
  maskedCccd: string;
  ocrFields: {
    field: string;
    declared: string;
    extracted: string;
    matched: boolean;
  }[];
  reputationScore: number;
  completedClasses: number;
  reputationBreakdown: { label: string; score: string }[];
  restriction: AccountRestriction;
  isBusyElsewhere?: boolean;
  homeDistrict?: string;
  frontImageUrl?: string;
  backImageUrl?: string;
  ocrExtractedAt?: string;
  ocrConfidenceNote?: string;
  /** HĐ2 (2.2.2) */
  educationLevel?: string;
  experienceYears?: number;
  experienceText?: string;
  documents?: TutorDocument[];
  /** HĐ3: các mục còn thiếu khi kiểm tra tự động */
  profileMissingFields?: string[];
  submissionNo?: number;
  verificationHistory?: TutorVerificationEvent[];
  rejectionReason?: string;
  verifiedAt?: string;
  verifiedBy?: string;
  avgRating?: number;
}

export interface MatchCriterion {
  label: string;
  points: number;
  detail: string;
}

export type ApplicationStatus =
  | 'Đã nộp'
  | 'Được mời nhận lớp'
  | 'Đã nhận lời'
  | 'Từ chối lời mời'
  | 'Hết hạn phản hồi'
  | 'Không được chọn'
  | 'Đã nhận lớp';

export interface ClassApplication {
  id: string;
  classId: string;
  tutorId: string;
  intro: string;
  availableSlots: string[];
  createdAt: string;
  /** HĐ3 (2.2.3) — BR03: điểm phù hợp 0–100 do hệ thống tính */
  matchScore: number;
  matchCriteria: MatchCriterion[];
  priorityOrder?: number;
  /** HĐ2: học phí đề xuất (đ/buổi) */
  proposedFee?: number;
  /** HĐ4 — BR04: điểm xếp hạng = trọng số × matchScore + trọng số × điểm uy tín */
  rankScore?: number;
  rankNo?: number;
  status?: ApplicationStatus;
}

/** HĐ6–HĐ11 (2.2.3): yêu cầu nhận lớp gửi tới gia sư được chọn */
export interface ClassOffer {
  id: string;
  classId: string;
  applicationId: string;
  tutorId: string;
  roundNo: number;
  status: 'Chờ gia sư phản hồi' | 'Chờ thanh toán' | 'Đã thanh toán' | 'Gia sư từ chối' | 'Hết hạn phản hồi' | 'Quá hạn thanh toán' | 'Đã hủy';
  sentAt: string;
  respondDeadline: string;
  respondedAt?: string;
  declineReason?: string;
  paymentDeadline?: string;
  /** BR01: 30–35% học phí tháng đầu */
  feeRate: number;
  monthlyFeeBase: number;
  feeAmount: number;
}

export interface OfficialScheduleSlot {
  weekday: number; // 1 = Thứ 2 … 7 = Chủ nhật
  start: string; // HH:mm
  end: string; // HH:mm
}

/** HĐ13–HĐ14 (2.2.4) */
export interface OfficialSchedule {
  id: string;
  classId: string;
  version: number;
  startDate: string; // YYYY-MM-DD
  slots: OfficialScheduleSlot[];
  sessionsPerWeek: number;
  mode: 'Trực tiếp' | 'Trực tuyến';
  location: string;
  note?: string;
  proposedByRole: 'parent' | 'tutor';
  proposedAt: string;
  parentAgreedAt?: string;
  tutorAgreedAt?: string;
  status: 'Chờ xác nhận' | 'Đã chốt' | 'Bị từ chối' | 'Đã thay thế';
  rejectReason?: string;
}

export interface ReputationEvent {
  id: string;
  accountId: string;
  delta: number;
  points: number;
  reason: string;
  classId?: string;
  createdAt: string;
}

export interface TrialSchedule {
  id: string;
  classId: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  mode: 'Trực tiếp' | 'Trực tuyến';
  location: string;
  proposedAt: string;
  autoConfirmAt: string;
  isOver14Days: boolean;
  tutorRiskAckAt?: string;
  parentRiskAckAt?: string;
  parentStatus: 'Chờ phản hồi' | 'Đã xác nhận' | 'Đã tự xác nhận' | 'Từ chối';
  rejectReason?: string;
  /** HĐ3–HĐ6 (2.2.4): gia sư ghi lịch, phụ huynh phản hồi */
  proposedByRole?: 'parent' | 'tutor';
  tutorStatus?: 'Chờ phản hồi' | 'Đã xác nhận' | 'Đã tự xác nhận' | 'Từ chối';
  /** 'Đã thay thế' khi có đề xuất mới; lịch hiện hành luôn ở đầu mảng */
  superseded?: boolean;
  trialSessions?: number;
  note?: string;
}

export interface TrialLog {
  id: string;
  classId: string;
  sessionDate: string;
  durationMinutes: number;
  content: string;
  tutorComment: string;
  completed: boolean;
  /** HĐ8 & HĐ15 (2.2.4): nhật ký dạy thử hoặc buổi học chính thức */
  sessionType?: 'Dạy thử' | 'Chính thức';
  parentConfirmation?: 'Chờ xác nhận' | 'Đã xác nhận' | 'Có phản hồi';
  parentFeedback?: string;
  confirmedAt?: string;
  createdAt?: string;
}

export interface SideConfirmation {
  submitted: boolean;
  decision?: 'Tiếp tục' | 'Không tiếp tục';
  reason?: string;
  otherReasonText?: string;
  involvesOtherParty?: boolean;
  evidenceNote?: string;
  evidenceFileName?: string;
  submittedAt?: string;
  /** HĐ18: nhóm lý do do hệ thống phân loại */
  reasonCategory?: RejectReasonCategory;
  evidenceFileIds?: string[];
}

export interface PostAutoCheck {
  revision: number;
  passed: boolean;
  flags: { category: 'spam' | 'nhạy cảm' | 'lừa đảo'; keyword: string }[];
  checkedAt: string;
}

export interface PostModerationEvent {
  revision: number;
  at: string;
  actor: string;
  action: 'Gửi bài' | 'Gửi lại' | 'Phê duyệt' | 'Yêu cầu sửa' | 'Từ chối' | 'Chặn vi phạm';
  reason?: string;
  snapshot?: { scheduleText: string; requirements: string; studentNote: string; feePerSession: number };
}

export type TutorPreference = 'Không giới hạn' | 'Học sinh' | 'Sinh viên' | 'Giáo viên';

export interface ClassScheduleSlot {
  weekday: number;
  start: string;
  end: string;
}

export interface ClassPosting {
  id: string;
  code: string;
  parentId: string;
  parentName: string;
  subject: string;
  grade: string;
  district: string;
  mode: 'Trực tiếp' | 'Trực tuyến';
  scheduleText: string;
  scheduleSlots?: ClassScheduleSlot[];
  tutorPreference?: TutorPreference;
  sessionsPerWeek: number;
  feePerSession: number;
  requirements: string;
  studentNote: string;
  status: ClassStatus;
  moderationStatus: ModerationStatus;
  moderationReason?: string;
  createdAt: string;
  approvalDeadline: string;
  applicationDeadline: string;
  selectedTutorIds: string[];
  assignedTutorId?: string;
  paymentDeadline?: string;
  unlockedAt?: string;
  // Protected phone stored separately; UI must only read when unlockedAt exists
  protectedParentPhoneRef?: string;
  cancelReason?: string;
  settlementDecision?: {
    outcome: SettlementOutcome;
    note: string;
    decidedBy: string;
    decidedAt: string;
    over14DayException?: boolean;
    /** HĐ23–HĐ27 (2.2.4) */
    refundMode?: RefundMode;
    refundAmount?: number;
    atFault?: 'parent' | 'tutor' | 'none';
    penaltyLevel?: AccountRestriction;
    authenticity?: string;
  };
  parentConfirmation: SideConfirmation;
  tutorConfirmation: SideConfirmation;
  /** 2.2.1 */
  revision?: number;
  autoCheck?: PostAutoCheck;
  moderationHistory?: PostModerationEvent[];
  approvedAt?: string;
  applicationOpenAt?: string;
  maxApplicants?: number;
  /** Số hồ sơ đã nhận — server tính khi trả state, không lưu */
  applicantCount?: number;
  /** 2.2.3: gia sư đang nhận lời mời hiện hành */
  activeOfferId?: string;
  /** 2.2.4 */
  officialStartedAt?: string;
  caseId?: string;
}

export interface TransactionRecord {
  id: string;
  receiptCode: string;
  classId: string;
  classTitle: string;
  tutorId: string;
  tutorName: string;
  amount: number;
  method: 'Chuyển khoản VietQR' | 'Ví điện tử' | 'Thẻ nội địa';
  status: 'Thành công' | 'Đang hoàn tiền' | 'Đã hoàn tiền' | 'Thất bại';
  paidAt: string;
  refundEligible: boolean;
  refundStatus?: 'Chưa yêu cầu' | 'Đang xem xét' | 'Đã hoàn tiền' | 'Từ chối hoàn tiền';
  refundReason?: string;
  refundTimeline?: { time: string; label: string }[];
  transferCode?: string;
  qrPayload?: string;
  qrDataUrl?: string;
  /** HĐ10–HĐ11 (2.2.3) */
  offerId?: string;
  escrowStatus?: 'Đang ký quỹ' | 'Đã giải ngân' | 'Đã hoàn' | 'Giữ lại theo chính sách';
  gatewayTxnId?: string;
  reconciledAt?: string;
  refundedAmount?: number;
}

export interface DisputeRecord {
  proposedTrial?: string;
  placementTutorId?: string | null;
  id: string;
  classId: string;
  classCode: string;
  reporterRole: 'parent' | 'tutor';
  reporterName: string;
  category: string;
  description: string;
  evidenceFiles: string[];
  status: 'Đang mở' | 'Cần bổ sung thông tin' | 'Đã giải quyết';
  adminRequestNote?: string;
  supplementNote?: string;
  resolution?: {
    verdict: string;
    authenticity: string;
    decidedBy: string;
    decidedAt: string;
  };
  createdAt: string;
  /** HĐ16–HĐ22 (2.2.4): hồ sơ xử lý lớp học */
  caseType?: 'Sau dạy thử' | 'Trong quá trình học' | 'Thanh toán' | 'Khác';
  reporterAccountId?: string;
  reasonCategory?: RejectReasonCategory;
  requiresEvidence?: boolean;
  evidenceDeadline?: string;
  evidenceFileIds?: string[];
  timeline?: { at: string; actor: string; label: string }[];
}

export interface ReviewRecord {
  id: string;
  classId: string;
  classTitle: string;
  fromRole: 'parent' | 'tutor';
  fromName: string;
  targetTutorId?: string;
  targetName: string;
  rating: number;
  comment: string;
  createdAt: string;
  /** HĐ29 (2.2.4) */
  stage?: 'Sau dạy thử' | 'Sau khi học chính thức' | 'Sau khi hủy lớp';
  fromAccountId?: string;
  targetAccountId?: string;
}

export interface AppNotification {
  id: string;
  targetRole: Exclude<UserRole, 'guest'>;
  title: string;
  actor: string;
  actionRequired: string;
  deadlineText?: string;
  linkTo: string;
  read: boolean;
  createdAt: string;
  channelsDelivered?: ('in-app' | 'email' | 'sms')[];
  /** Gửi tới đúng một tài khoản; không có = gửi cho mọi tài khoản cùng vai trò (chỉ dùng cho QTV) */
  targetAccountId?: string;
}

export interface ClassMessage {
  id: string;
  classId: string;
  senderRole: 'parent' | 'tutor';
  senderName: string;
  content: string;
  createdAt: string;
  attachmentName?: string;
  attachmentUrl?: string;
  readBy?: string[];
  policyWarning?: string;
}

export interface AuditLog {
  id: string;
  actor: string;
  actorRole: string;
  action: string;
  target: string;
  detail: string;
  createdAt: string;
}

export interface RejectReasonOption {
  label: string;
  involvesOtherParty: boolean;
  category?: RejectReasonCategory;
}

export interface SystemConfig {
  /** Phí tối thiểu (đ) — chặn dưới khi học phí quá thấp */
  placementFee: number;
  /** BR01: tỷ lệ phí nhận lớp trên học phí tháng đầu (0,30–0,35) */
  placementFeeRate?: number;
  paymentDeadlineHours: number;
  trialWarningDays: number;
  maxUploadMb: number;
  parentRejectReasons: RejectReasonOption[];
  tutorRejectReasons: RejectReasonOption[];
  /** BR03 */
  maxApplicants?: number;
  /** HĐ12 (2.2.1): độ dài cửa sổ ứng tuyển tính từ lúc duyệt */
  applicationWindowHours?: number;
  /** HĐ8 (2.2.3): hạn gia sư phản hồi yêu cầu nhận lớp */
  offerResponseHours?: number;
  /** HĐ20 (2.2.4): hạn gửi minh chứng */
  evidenceDeadlineHours?: number;
  /** BR04: trọng số xếp hạng */
  rankWeightMatch?: number;
  /** HĐ7 (2.2.1): từ khóa spam / nhạy cảm / lừa đảo */
  moderationKeywords?: { keyword: string; category: 'spam' | 'nhạy cảm' | 'lừa đảo' }[];
}

export interface TikTeachState {
  paymentModes?: Record<string, 'sandbox' | 'sepay-test' | 'vietqr' | 'unavailable'>;
  currentRole: UserRole;
  viewerAccountId?: string;
  currentAccountId?: string | null;
  hasPeerCustomerAccount?: boolean;
  currentParentId: string;
  currentTutorId: string;
  currentAdminName: string;
  postLoginRedirect: string | null;
  accounts: AccountRecord[];
  tutors: TutorProfile[];
  classes: ClassPosting[];
  applications: ClassApplication[];
  trialSchedules: TrialSchedule[];
  trialLogs: TrialLog[];
  transactions: TransactionRecord[];
  disputes: DisputeRecord[];
  reviews: ReviewRecord[];
  notifications: AppNotification[];
  messages: ClassMessage[];
  auditLogs: AuditLog[];
  config: SystemConfig;
  offers?: ClassOffer[];
  officialSchedules?: OfficialSchedule[];
  reputationEvents?: ReputationEvent[];
  schemaVersion?: number;
  /** Chỉ có trong state trả về: siêu dữ liệu minh chứng của các lớp người xem tham gia */
  evidenceFiles?: EvidenceFileRef[];
  draftPost: {
    step: number;
    subject: string;
    grade: string;
    district: string;
    mode: 'Trực tiếp' | 'Trực tuyến';
    scheduleText: string;
    scheduleSlots?: ClassScheduleSlot[];
    tutorPreference?: TutorPreference;
    sessionsPerWeek: number;
    feePerSession: number;
    requirements: string;
    studentNote: string;
  };
}
