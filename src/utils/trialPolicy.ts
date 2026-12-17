import type { ClassPosting, TransactionRecord, TrialSchedule } from '../types/tikteach';

export const DAY_MS = 86_400_000;
export const REFUND_DAYS = 14;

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
