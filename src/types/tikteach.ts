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
  | 'Đã kết thúc';

export type ModerationStatus = 'Chờ duyệt' | 'Đã duyệt' | 'Yêu cầu sửa' | 'Từ chối';

export type OcrStatus =
  | 'Chờ xử lý'
  | 'Đã xác minh'
  | 'Cần bổ sung'
  | 'Chuyển kiểm duyệt thủ công';

export type AccountRestriction = 'Bình thường' | 'Cảnh báo' | 'Tạm hạn chế' | 'Chặn';

export interface AccountRecord {
  id: string;
  role: Exclude<UserRole, 'guest'>;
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
}

export interface MatchCriterion {
  label: string;
  points: number;
  detail: string;
}

export interface ClassApplication {
  id: string;
  classId: string;
  tutorId: string;
  intro: string;
  availableSlots: string[];
  createdAt: string;
  matchScore: number;
  matchCriteria: MatchCriterion[];
  priorityOrder?: number;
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
}

export interface TrialLog {
  id: string;
  classId: string;
  sessionDate: string;
  durationMinutes: number;
  content: string;
  tutorComment: string;
  completed: boolean;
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
    outcome: 'Hoàn tiền' | 'Không hoàn tiền' | 'Hủy lớp' | 'Mở lại lớp';
    note: string;
    decidedBy: string;
    decidedAt: string;
    over14DayException?: boolean;
  };
  parentConfirmation: SideConfirmation;
  tutorConfirmation: SideConfirmation;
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
}

export interface DisputeRecord {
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

export interface SystemConfig {
  placementFee: number;
  paymentDeadlineHours: number;
  trialWarningDays: number;
  maxUploadMb: number;
  parentRejectReasons: { label: string; involvesOtherParty: boolean }[];
  tutorRejectReasons: { label: string; involvesOtherParty: boolean }[];
}

export interface TikTeachState {
  currentRole: UserRole;
  currentAccountId?: string | null;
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
  draftPost: {
    step: number;
    subject: string;
    grade: string;
    district: string;
    mode: 'Trực tiếp' | 'Trực tuyến';
    scheduleText: string;
    sessionsPerWeek: number;
    feePerSession: number;
    requirements: string;
    studentNote: string;
  };
}
