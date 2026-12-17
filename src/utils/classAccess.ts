import type { ClassPosting, ReviewRecord, TikTeachState, TrialLog } from '../types/tikteach';

export function isClassParticipant(state: Pick<TikTeachState, 'currentRole' | 'currentParentId' | 'currentTutorId'>, cls: ClassPosting): boolean {
  return (state.currentRole === 'parent' && Boolean(state.currentParentId) && cls.parentId === state.currentParentId) ||
    (state.currentRole === 'tutor' && Boolean(state.currentTutorId) && cls.assignedTutorId === state.currentTutorId);
}

export function reviewStages(cls: ClassPosting, logs: TrialLog[]): NonNullable<ReviewRecord['stage']>[] {
  const stages: NonNullable<ReviewRecord['stage']>[] = [];
  if (logs.some((log) => log.classId === cls.id && (log.sessionType || 'Dạy thử') === 'Dạy thử')) stages.push('Sau dạy thử');
  if (cls.status === 'Đã kết thúc' || (cls.status === 'Dạy chính thức' && logs.some((log) =>
    log.classId === cls.id && log.sessionType === 'Chính thức' && log.parentConfirmation === 'Đã xác nhận'
  ))) stages.push('Sau khi học chính thức');
  if (['Đã hủy', 'Kết thúc sau dạy thử'].includes(cls.status)) stages.push('Sau khi hủy lớp');
  return stages;
}
