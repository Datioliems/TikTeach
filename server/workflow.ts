import { MAX_PLACEMENT_FEE_RATE, MIN_PLACEMENT_FEE_RATE } from '../src/utils/placementFee';
import { isTutorPreference, MIN_CLASS_FEE, validClassSchedule } from '../src/utils/classSchedule';
/**
 * Logic nghiệp vụ thuần (không phụ thuộc Express) cho 4 quy trình TikTeach.
 * Mọi hàm ở đây chỉ đọc/ghi trên TikTeachState truyền vào để dễ kiểm thử.
 */
import {
  ClassApplication,
  ClassOffer,
  ClassPosting,
  MatchCriterion,
  PostAutoCheck,
  RejectReasonCategory,
  RejectReasonOption,
  SystemConfig,
  TikTeachState,
  TutorProfile,
} from '../src/types/tikteach';

export const SCHEMA_VERSION = 2;

/* ---------------------------------------------------------------------------
 * Cấu hình mặc định
 * ------------------------------------------------------------------------- */
export const DEFAULT_MODERATION_KEYWORDS: NonNullable<SystemConfig['moderationKeywords']> = [
  { keyword: 'kiếm tiền online', category: 'spam' },
  { keyword: 'việc nhẹ lương cao', category: 'spam' },
  { keyword: 'khóa học miễn phí', category: 'spam' },
  { keyword: 'click link', category: 'spam' },
  { keyword: 'chuyển khoản trước', category: 'lừa đảo' },
  { keyword: 'đặt cọc ngoài', category: 'lừa đảo' },
  { keyword: 'thanh toán ngoài hệ thống', category: 'lừa đảo' },
  { keyword: 'cá độ', category: 'nhạy cảm' },
  { keyword: 'cờ bạc', category: 'nhạy cảm' },
  { keyword: 'chỉ nhận gia sư đẹp', category: 'nhạy cảm' },
  { keyword: 'qua đêm', category: 'nhạy cảm' },
];

/** HĐ18 (2.2.4): ánh xạ lý do mặc định → 7 nhóm */
const REASON_CATEGORY_HINTS: { pattern: RegExp; category: RejectReasonCategory }[] = [
  { pattern: /phương pháp|chuyên môn|không đúng thông tin hồ sơ|kiến thức/i, category: 'Không phù hợp chuyên môn' },
  { pattern: /lịch|giờ học|khoảng cách|di chuyển/i, category: 'Không phù hợp lịch học' },
  { pattern: /học phí|thanh toán|tiền/i, category: 'Vấn đề thanh toán' },
  { pattern: /thái độ|tôn trọng|thô lỗ/i, category: 'Vấn đề thái độ' },
  { pattern: /không đến|không liên hệ|đúng giờ|bùng|vắng/i, category: 'Lỗi từ bên còn lại' },
  { pattern: /cá nhân|gia đình|kế hoạch|sinh hoạt/i, category: 'Thay đổi nhu cầu cá nhân' },
];

export const DEFAULT_CONFIG_EXTRAS: Required<
  Pick<
    SystemConfig,
    | 'placementFeeRate'
    | 'maxApplicants'
    | 'applicationWindowHours'
    | 'offerResponseHours'
    | 'evidenceDeadlineHours'
    | 'rankWeightMatch'
    | 'moderationKeywords'
  >
> = {
  placementFeeRate: MIN_PLACEMENT_FEE_RATE,
  maxApplicants: 5,
  applicationWindowHours: 72,
  offerResponseHours: 12,
  evidenceDeadlineHours: 72,
  rankWeightMatch: 0.7,
  moderationKeywords: DEFAULT_MODERATION_KEYWORDS,
};

export function cfg<K extends keyof typeof DEFAULT_CONFIG_EXTRAS>(
  config: SystemConfig,
  key: K
): (typeof DEFAULT_CONFIG_EXTRAS)[K] {
  const v = config[key];
  return (v === undefined || v === null ? DEFAULT_CONFIG_EXTRAS[key] : v) as (typeof DEFAULT_CONFIG_EXTRAS)[K];
}

export const hoursFromNowIso = (hours: number) => new Date(Date.now() + hours * 3600 * 1000).toISOString();

/** Sinh mã tăng dần theo số lớn nhất đã có (không dựa vào length → không trùng khi xóa) */
export function nextCode(prefix: string, existing: (string | undefined)[], pad = 2): string {
  let max = 0;
  for (const code of existing) {
    if (!code || !code.startsWith(prefix)) continue;
    const n = Number(code.slice(prefix.length));
    if (Number.isFinite(n) && n > max) max = n;
  }
  return `${prefix}${String(max + 1).padStart(pad, '0')}`;
}

export function newId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

/* ---------------------------------------------------------------------------
 * 2.2.1 HĐ7 — quét nội dung bài đăng
 * ------------------------------------------------------------------------- */
const normalize = (text: string) => text.toLowerCase().normalize('NFC').replace(/\s+/g, ' ');

export function scanPostContent(
  texts: string[],
  keywords: NonNullable<SystemConfig['moderationKeywords']>,
  revision: number
): PostAutoCheck {
  const haystack = normalize(texts.join(' \n '));
  const flags = keywords
    .filter((k) => k.keyword.trim() && haystack.includes(normalize(k.keyword)))
    .map((k) => ({ category: k.category, keyword: k.keyword }));
  return { revision, passed: flags.length === 0, flags, checkedAt: new Date().toISOString() };
}

export function validatePostFields(body: Record<string, unknown>): string[] {
  const missing: string[] = [];
  const need = (key: string, label: string) => {
    if (body[key] === undefined || body[key] === null || String(body[key]).trim() === '') missing.push(label);
  };
  need('subject', 'Môn học');
  need('grade', 'Lớp');
  if (typeof body.district !== 'string' || !body.district.trim() || body.district.trim().length > 100) {
    missing.push('Khu vực (từ 1 đến 100 ký tự)');
  }
  if (body.scheduleSlots === undefined) {
    need('scheduleText', 'Lịch học mong muốn');
  } else if (!validClassSchedule(body.scheduleSlots) || body.scheduleSlots.length !== Number(body.sessionsPerWeek)) {
    missing.push('Lịch học cần có ngày và giờ hợp lệ cho từng buổi');
  }
  if (body.tutorPreference !== undefined && !isTutorPreference(body.tutorPreference)) missing.push('Loại gia sư');
  need('requirements', 'Yêu cầu với gia sư');
  const fee = Number(body.feePerSession);
  if (!Number.isSafeInteger(fee) || fee < MIN_CLASS_FEE) missing.push('Học phí/buổi (tối thiểu 100.000 đ)');
  const spw = Number(body.sessionsPerWeek);
  if (!Number.isInteger(spw) || spw < 1 || spw > 14) missing.push('Số buổi/tuần (1–14)');
  return missing;
}

/* ---------------------------------------------------------------------------
 * 2.2.2 HĐ3 — kiểm tra hồ sơ gia sư đầy đủ
 * ------------------------------------------------------------------------- */
export { checkTutorCompleteness } from '../src/utils/tutorProfile';

/* ---------------------------------------------------------------------------
 * 2.2.3 HĐ3–HĐ4 — matchScore (BR03) và xếp hạng (BR04)
 * ------------------------------------------------------------------------- */
const WEEKDAY_PATTERNS: { day: number; re: RegExp }[] = [
  { day: 2, re: /(thứ\s*(2|hai)|\bt2\b)/i },
  { day: 3, re: /(thứ\s*(3|ba)|\bt3\b)/i },
  { day: 4, re: /(thứ\s*(4|tư)|\bt4\b)/i },
  { day: 5, re: /(thứ\s*(5|năm)|\bt5\b)/i },
  { day: 6, re: /(thứ\s*(6|sáu)|\bt6\b)/i },
  { day: 7, re: /(thứ\s*(7|bảy)|\bt7\b)/i },
  { day: 8, re: /(chủ\s*nhật|\bcn\b)/i },
];

function extractWeekdays(text: string): Set<number> {
  const days = new Set<number>();
  // "thứ 3 và thứ 6", "T2, T4", "thứ 7 và Chủ nhật", "thứ 3 và 6"
  for (const { day, re } of WEEKDAY_PATTERNS) if (re.test(text)) days.add(day);
  const shorthand = text.match(/thứ\s*\d(\s*(,|và|-|\/)\s*\d)+/gi) || [];
  for (const group of shorthand) for (const d of group.match(/\d/g) || []) days.add(Number(d));
  return days;
}

const gradeNumber = (grade: string) => {
  const m = grade.match(/\d+/);
  return m ? Number(m[0]) : NaN;
};

export function computeMatch(
  tutor: TutorProfile,
  cls: ClassPosting,
  proposedFee: number,
  availableSlots: string[]
): { score: number; criteria: MatchCriterion[] } {
  const criteria: MatchCriterion[] = [];

  const subjectOk = tutor.subjects.includes(cls.subject);
  criteria.push({
    label: subjectOk ? `Đúng môn ${cls.subject}` : `Chưa đăng ký dạy môn ${cls.subject}`,
    points: subjectOk ? 30 : 0,
    detail: `Môn dạy: ${tutor.subjects.join(', ') || 'chưa khai báo'}`,
  });

  let gradePts = 0;
  if (tutor.grades.includes(cls.grade)) gradePts = 15;
  else {
    const target = gradeNumber(cls.grade);
    const near = tutor.grades.some((g) => Math.abs(gradeNumber(g) - target) <= 1);
    if (near) gradePts = 8;
  }
  criteria.push({
    label: gradePts === 15 ? `Dạy đúng ${cls.grade}` : gradePts ? `Dạy khối gần ${cls.grade}` : `Không dạy ${cls.grade}`,
    points: gradePts,
    detail: `Khối dạy: ${tutor.grades.join(', ') || 'chưa khai báo'}`,
  });

  let locPts = 5;
  let locDetail = `Khu vực nhận dạy: ${tutor.districts.join(', ') || 'chưa khai báo'}`;
  if (cls.mode === 'Trực tuyến') {
    locPts = 20;
    locDetail = 'Lớp trực tuyến, không phụ thuộc khu vực';
  } else if (tutor.districts.includes(cls.district) || tutor.homeDistrict === cls.district) {
    locPts = 20;
  }
  criteria.push({ label: locPts === 20 ? 'Khu vực phù hợp' : 'Khác khu vực ưu tiên', points: locPts, detail: locDetail });

  let feePts = 0;
  const ratio = proposedFee / cls.feePerSession;
  if (ratio <= 1) feePts = 15;
  else if (ratio <= 1.1) feePts = 10;
  else if (ratio <= 1.2) feePts = 5;
  criteria.push({
    label: `Học phí đề xuất ${proposedFee.toLocaleString('vi-VN')} đ/buổi`,
    points: feePts,
    detail: `Phụ huynh dự kiến ${cls.feePerSession.toLocaleString('vi-VN')} đ/buổi`,
  });

  const classDays = extractWeekdays(cls.scheduleText);
  const slotDays = extractWeekdays(availableSlots.join(', '));
  let schedPts = 5;
  if (classDays.size && slotDays.size) {
    const overlap = [...slotDays].filter((d) => classDays.has(d)).length;
    schedPts = Math.round((10 * overlap) / classDays.size);
  }
  criteria.push({
    label: 'Mức khớp lịch học',
    points: Math.min(10, schedPts),
    detail: availableSlots.length ? `Khung rảnh: ${availableSlots.join(', ')}` : 'Chưa chọn khung giờ',
  });

  const expPts = Math.min(10, (tutor.completedClasses || 0) + Math.round((tutor.experienceYears || 0) * 2));
  criteria.push({
    label: 'Kinh nghiệm',
    points: expPts,
    detail: `${tutor.completedClasses || 0} lớp hoàn thành · ${tutor.experienceYears ?? 0} năm kinh nghiệm`,
  });

  const score = criteria.reduce((sum, c) => sum + c.points, 0);
  return { score: Math.max(0, Math.min(100, score)), criteria };
}

export function computeRankScore(matchScore: number, reputation: number, weightMatch: number): number {
  return Math.round((weightMatch * matchScore + (1 - weightMatch) * reputation) * 10) / 10;
}

/** Cập nhật rankScore/rankNo cho toàn bộ hồ sơ của một lớp */
export function rerankApplications(state: TikTeachState, classId: string): void {
  const weight = cfg(state.config, 'rankWeightMatch');
  const tutorById = new Map(state.tutors.map((t) => [t.id, t]));
  const apps = state.applications.filter((a) => a.classId === classId);
  for (const app of apps) {
    const rep = tutorById.get(app.tutorId)?.reputationScore ?? 0;
    app.rankScore = computeRankScore(app.matchScore, rep, weight);
  }
  const ranked = [...apps].sort(
    (a, b) => (b.rankScore ?? 0) - (a.rankScore ?? 0) || a.createdAt.localeCompare(b.createdAt)
  );
  ranked.forEach((a, idx) => {
    a.rankNo = idx + 1;
    a.priorityOrder = idx + 1;
  });
}

/** BR01: phí nhận lớp = tỷ lệ × học phí tháng đầu, làm tròn nghìn, không thấp hơn mức tối thiểu */
export function computePlacementFee(
  cls: ClassPosting,
  app: ClassApplication | undefined,
  config: SystemConfig
): { feeRate: number; monthlyFeeBase: number; feeAmount: number } {
  const rate = Math.min(MAX_PLACEMENT_FEE_RATE, Math.max(MIN_PLACEMENT_FEE_RATE, cfg(config, 'placementFeeRate')));
  const perSession = app?.proposedFee || cls.feePerSession;
  const monthlyFeeBase = perSession * cls.sessionsPerWeek * 4;
  const raw = Math.round((monthlyFeeBase * rate) / 1000) * 1000;
  return { feeRate: rate, monthlyFeeBase, feeAmount: Math.max(config.placementFee || 0, raw) };
}

export function activeOfferForClass(state: TikTeachState, classId: string): ClassOffer | undefined {
  return (state.offers || []).find(
    (o) => o.classId === classId && (o.status === 'Chờ gia sư phản hồi' || o.status === 'Chờ thanh toán')
  );
}

/* ---------------------------------------------------------------------------
 * 2.2.4 HĐ18–HĐ19 — phân loại lý do từ chối
 * ------------------------------------------------------------------------- */
export function categorizeReason(
  reasonLabel: string,
  options: RejectReasonOption[]
): { category: RejectReasonCategory; involvesOtherParty: boolean } {
  const opt = options.find((o) => o.label === reasonLabel);
  if (opt) {
    return {
      category: opt.category || guessCategory(opt.label, opt.involvesOtherParty),
      involvesOtherParty: opt.involvesOtherParty,
    };
  }
  const category = guessCategory(reasonLabel, false);
  return {
    category,
    involvesOtherParty: ['Lỗi từ bên còn lại', 'Vấn đề thái độ', 'Vấn đề thanh toán'].includes(category),
  };
}

function guessCategory(label: string, involvesOtherParty: boolean): RejectReasonCategory {
  const hit = REASON_CATEGORY_HINTS.find((h) => h.pattern.test(label));
  if (hit) {
    // lý do liên quan bên kia nhưng khớp nhóm "cá nhân" → coi là lỗi bên còn lại
    if (involvesOtherParty && hit.category === 'Thay đổi nhu cầu cá nhân') return 'Lỗi từ bên còn lại';
    return hit.category;
  }
  return involvesOtherParty ? 'Lỗi từ bên còn lại' : 'Lý do khác';
}

/** HĐ30: quy đổi số sao → điểm uy tín */
export function ratingToReputationDelta(rating: number): number {
  return ({ 5: 2, 4: 1, 3: 0, 2: -1, 1: -2 } as Record<number, number>)[rating] ?? 0;
}

/* ---------------------------------------------------------------------------
 * Nâng cấp dữ liệu cũ (file JSON trước khi sửa quy trình)
 * ------------------------------------------------------------------------- */
export function migrateState(state: TikTeachState): TikTeachState {
  if ((state.schemaVersion || 1) >= SCHEMA_VERSION) return state;

  const c = state.config;
  for (const key of Object.keys(DEFAULT_CONFIG_EXTRAS) as (keyof typeof DEFAULT_CONFIG_EXTRAS)[]) {
    if (c[key] === undefined) (c as unknown as Record<string, unknown>)[key] = DEFAULT_CONFIG_EXTRAS[key];
  }
  for (const list of [c.parentRejectReasons, c.tutorRejectReasons]) {
    for (const r of list) r.category ??= guessCategory(r.label, r.involvesOtherParty);
  }

  state.offers ??= [];
  state.officialSchedules ??= [];
  state.reputationEvents ??= [];

  for (const acc of state.accounts) acc.rewardPoints ??= 0;

  for (const t of state.tutors) {
    t.documents ??= [];
    t.submissionNo ??= t.ocrStatus === 'Chờ xử lý' ? 0 : 1;
    t.verificationHistory ??= [];
    t.experienceYears ??= t.completedClasses ? Math.min(5, Math.ceil(t.completedClasses / 2)) : 0;
    if (t.ocrStatus === 'Đã xác minh') t.verifiedAt ??= t.ocrExtractedAt || new Date().toISOString();
  }

  const tutorById = new Map(state.tutors.map((t) => [t.id, t]));
  for (const cls of state.classes) {
    cls.revision ??= 1;
    cls.maxApplicants ??= cfg(c, 'maxApplicants');
    if (cls.moderationStatus === 'Đã duyệt') {
      cls.approvedAt ??= cls.approvalDeadline;
      cls.applicationOpenAt ??= cls.approvedAt;
    }
    cls.moderationHistory ??= [{ revision: 1, at: cls.createdAt, actor: cls.parentName, action: 'Gửi bài' }];
  }

  for (const app of state.applications) {
    const tutor = tutorById.get(app.tutorId);
    const cls = state.classes.find((x) => x.id === app.classId);
    app.proposedFee ??= tutor?.expectedFee || cls?.feePerSession;
    if (tutor && cls) {
      const m = computeMatch(tutor, cls, app.proposedFee || cls.feePerSession, app.availableSlots);
      app.matchScore = m.score;
      app.matchCriteria = m.criteria;
    }
    if (!app.status) {
      if (cls?.assignedTutorId === app.tutorId && cls.unlockedAt) app.status = 'Đã nhận lớp';
      else if (cls?.assignedTutorId === app.tutorId) app.status = 'Được mời nhận lớp';
      else if (cls?.assignedTutorId) app.status = 'Không được chọn';
      else app.status = 'Đã nộp';
    }
  }
  for (const cls of state.classes) rerankApplications(state, cls.id);

  // Lớp đã chọn gia sư nhưng chưa thanh toán → tạo lời mời nhận lớp tương ứng
  for (const cls of state.classes) {
    if (!cls.assignedTutorId || cls.unlockedAt || !['Được chọn', 'Chờ thanh toán'].includes(cls.status)) continue;
    const app = state.applications.find((a) => a.classId === cls.id && a.tutorId === cls.assignedTutorId);
    if (!app) continue;
    const fee = computePlacementFee(cls, app, c);
    const offer: ClassOffer = {
      id: newId('offer'),
      classId: cls.id,
      applicationId: app.id,
      tutorId: app.tutorId,
      roundNo: 1,
      status: 'Chờ gia sư phản hồi',
      sentAt: cls.createdAt,
      respondDeadline: cls.paymentDeadline || hoursFromNowIso(cfg(c, 'offerResponseHours')),
      ...fee,
    };
    state.offers.push(offer);
    cls.activeOfferId = offer.id;
    cls.status = 'Được chọn';
    cls.paymentDeadline = undefined;
  }

  for (const tx of state.transactions) {
    if (tx.escrowStatus) continue;
    const cls = state.classes.find((x) => x.id === tx.classId);
    if (tx.status === 'Đã hoàn tiền') tx.escrowStatus = 'Đã hoàn';
    else if (cls && ['Dạy chính thức', 'Đã kết thúc'].includes(cls.status)) tx.escrowStatus = 'Đã giải ngân';
    else tx.escrowStatus = 'Đang ký quỹ';
  }

  for (const s of state.trialSchedules) {
    s.proposedByRole ??= 'tutor';
    s.tutorStatus ??= 'Đã xác nhận';
  }
  for (const log of state.trialLogs) {
    log.sessionType ??= 'Dạy thử';
    log.parentConfirmation ??= 'Chờ xác nhận';
  }
  for (const d of state.disputes) {
    d.caseType ??= 'Khác';
    d.timeline ??= [{ at: d.createdAt, actor: d.reporterName, label: 'Mở hồ sơ' }];
  }

  state.schemaVersion = SCHEMA_VERSION;
  return state;
}
