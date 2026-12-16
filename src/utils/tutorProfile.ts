import type { TutorProfile } from '../types/tikteach';

export function checkTutorCompleteness(tutor: TutorProfile): string[] {
  const missing: string[] = [];
  if (!tutor.university?.trim()) missing.push('Trường học / nơi đào tạo');
  if (!tutor.major?.trim()) missing.push('Chuyên ngành');
  if (!tutor.subjects?.length) missing.push('Môn dạy');
  if (!tutor.grades?.length) missing.push('Khối/lớp dạy');
  if (!tutor.expectedFee || tutor.expectedFee < 50000) missing.push('Học phí mong muốn');
  if (tutor.experienceYears === undefined && !tutor.experienceText?.trim() && !tutor.bio?.trim()) {
    missing.push('Kinh nghiệm giảng dạy');
  }
  if (!tutor.documents?.length && !tutor.credentials?.trim()) {
    missing.push('Bằng cấp / chứng chỉ / thẻ sinh viên (tải tệp lên)');
  }
  return missing;
}
