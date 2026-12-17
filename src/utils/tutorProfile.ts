import type { TutorProfile } from '../types/tikteach';

export const MIN_TUTOR_FEE = 50_000;
export const PROPOSED_TUTOR_FEE_ERROR = 'Học phí đề xuất phải là số nguyên từ 50.000 đ/buổi.';
export const TUTOR_FEE_ERROR = 'Học phí mong muốn phải là số nguyên từ 50.000 đ/buổi.';

export function isValidTutorFee(value: number): boolean {
  return Number.isSafeInteger(value) && value >= MIN_TUTOR_FEE;
}

export function checkTutorCompleteness(tutor: TutorProfile): string[] {
  const missing: string[] = [];
  if (!tutor.university?.trim()) missing.push('Trường học / nơi đào tạo');
  if (!tutor.major?.trim()) missing.push('Chuyên ngành');
  if (!tutor.subjects?.length) missing.push('Môn dạy');
  if (!tutor.grades?.length) missing.push('Khối/lớp dạy');
  if (!isValidTutorFee(tutor.expectedFee)) missing.push('Học phí mong muốn');
  if (tutor.experienceYears === undefined && !tutor.experienceText?.trim() && !tutor.bio?.trim()) {
    missing.push('Kinh nghiệm giảng dạy');
  }
  if (!tutor.documents?.length && !tutor.credentials?.trim()) {
    missing.push('Bằng cấp / chứng chỉ / thẻ sinh viên (tải tệp lên)');
  }
  return missing;
}
