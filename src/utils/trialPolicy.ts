import type { ClassPosting, TransactionRecord, TrialLog, TrialSchedule } from '../types/tikteach';

export const DAY_MS = 86_400_000;
export const REFUND_DAYS = 14;

export function isConfirmedSide(status?: string): boolean {
  return status === 'Đã xác nhận' || status === 'Đã tự xác nhận';
}

export function trialLogBlockReason(
  classStatus: ClassPosting['status'],
  schedule?: Pick<TrialSchedule, 'parentStatus' | 'tutorStatus' | 'superseded'>
): string | undefined {
  if (!schedule || schedule.superseded) return 'Hãy lưu lịch dạy thử trước khi ghi nhật ký.';
  if (schedule.parentStatus === 'Từ chối' || schedule.tutorStatus === 'Từ chối') {
    return 'Lịch dạy thử đã bị từ chối. Hãy thống nhất và gửi lịch mới.';
  }
  if (classStatus !== 'Chờ dạy thử') return 'Lớp không ở giai đoạn dạy thử.';
  if (!isConfirmedSide(schedule.parentStatus)) {
    return 'Nhật ký sẽ mở khi phụ huynh xác nhận hoặc hệ thống tự xác nhận lịch theo mốc 24 giờ.';
  }
  if (!isConfirmedSide(schedule.tutorStatus)) return 'Gia sư cần xác nhận lịch trước khi ghi nhật ký.';
}

export function hasCompletedTrial(cls: ClassPosting, logs: TrialLog[]): boolean {
  const unlockedAt = cls.unlockedAt;
  return Boolean(unlockedAt && logs.some((log) =>
    log.classId === cls.id && (log.sessionType || 'Dạy thử') === 'Dạy thử' && log.completed &&
    (log.createdAt ? log.createdAt >= unlockedAt : cls.settlementDecision?.outcome !== 'Mở lại lớp')
  ));
}

export function trialStart(date: string, time: string): number {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return NaN;
  const start = Date.parse(date + 'T' + time + ':00+07:00');
  if (!Number.isFinite(start) || new Date(start + 7 * 3_600_000).toISOString().slice(0, 10) !== date) return NaN;
  return start;
}

export function trialExceedsProtection(unlockedAt: string, date: string, time: string): boolean {
  return trialStart(date, time) - Date.parse(unlockedAt) > REFUND_DAYS * DAY_MS;
}

export function refundBlockReason(
  cls: Pick<ClassPosting, 'id' | 'unlockedAt'>,
  schedules: TrialSchedule[],
  tx?: TransactionRecord,
  now = Date.now()
): string | undefined {
  const unlockedAt = Date.parse(cls.unlockedAt || '');
  const thisPlacement = schedules.filter((schedule) =>
    schedule.classId === cls.id && Date.parse(schedule.proposedAt) >= unlockedAt
  );
  const active = thisPlacement.find((schedule) => !schedule.superseded);
  if (active && cls.unlockedAt && trialExceedsProtection(cls.unlockedAt, active.date, active.time)) {
    return 'Lịch dạy thử cách thời điểm mở liên hệ quá 14 ngày. Phí nhận lớp không đủ điều kiện hoàn.';
  }
  const firstScheduledAt = Math.min(...thisPlacement.map((schedule) => Date.parse(schedule.proposedAt)));
  // A timely request remains eligible while the administrator reviews it.
  const requestedAt = tx?.refundTimeline?.find((step) => step.label === 'Gia sư gửi yêu cầu hoàn tiền')?.time;
  if ((requestedAt ? Date.parse(requestedAt) : now) > firstScheduledAt + REFUND_DAYS * DAY_MS) {
    return 'Đã quá 14 ngày kể từ khi ghi lịch dạy thử lần đầu. Phí nhận lớp không đủ điều kiện hoàn.';
  }
}
