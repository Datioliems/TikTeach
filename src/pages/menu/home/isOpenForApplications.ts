import type { ClassPosting } from '../../../types/tikteach';

export function isOpenForApplications(cls: ClassPosting, now: number, defaultLimit: number): boolean {
  return cls.moderationStatus === 'Đã duyệt'
    && (cls.status === 'Đang tuyển' || cls.status === 'Đã ứng tuyển')
    && (!cls.applicationOpenAt || Date.parse(cls.applicationOpenAt) <= now)
    && Date.parse(cls.applicationDeadline) >= now
    && (cls.applicantCount ?? 0) < (cls.maxApplicants || defaultLimit);
}
