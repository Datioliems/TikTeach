import type { ClassScheduleSlot, TutorPreference } from '../types/tikteach';

export const CLASS_TUTOR_PREFERENCES = ['Không giới hạn', 'Học sinh', 'Sinh viên', 'Giáo viên'] as const satisfies readonly TutorPreference[];
export const SCHOOL_GRADES = Array.from({ length: 12 }, (_, i) => "Lớp " + (i + 1));
export const CLASS_WEEKDAYS = ['Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy', 'Chủ nhật'];
export const MIN_CLASS_FEE = 100_000;

export function isTutorPreference(value: unknown): value is TutorPreference {
  return CLASS_TUTOR_PREFERENCES.some((item) => item === value);
}

export function validClassSchedule(value: unknown): value is ClassScheduleSlot[] {
  const isTime = (time: unknown): time is string =>
    typeof time === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(time);
  if (!Array.isArray(value) || value.length < 1 || value.length > 7) return false;
  return value.every((slot) => slot && Number.isInteger(slot.weekday) && slot.weekday >= 1 && slot.weekday <= 7 &&
    isTime(slot.start) && isTime(slot.end) && slot.start < slot.end) &&
    new Set(value.map((slot) => slot.weekday)).size === value.length;
}

export function formatClassSchedule(slots: ClassScheduleSlot[]) {
  return [...slots].sort((a, b) => a.weekday - b.weekday)
    .map(({ weekday, start, end }) => CLASS_WEEKDAYS[weekday - 1] + ' ' + start + '–' + end).join(', ');
}
