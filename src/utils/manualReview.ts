import type { TutorProfile } from '../types/tikteach';
import { normalizeOcrDate, NOT_DECLARED } from './ocrFields';

export const reviewLabels = ['Họ và tên', 'Ngày sinh', 'Số định danh'];
export const verdicts = ['Khớp', 'Sai lệch', 'Không đọc được', 'Đã xem trên ảnh, thiếu khai báo'];
export function canReviewIdentity(t: TutorProfile) {
  return ['Chờ thẩm định', 'Chuyển kiểm duyệt thủ công'].includes(t.ocrStatus) ||
    Boolean(t.frontImageUrl?.startsWith('/api/files/') && (
      t.ocrStatus === 'Chờ xử lý' ||
      (t.ocrStatus === 'Cần bổ sung' && t.verificationHistory?.at(-1)?.step === 'OCR')
    ));
}
export function reviewVersion(t: TutorProfile) {
  return [t.id, t.submissionNo || 0, t.ocrExtractedAt || '', t.frontImageUrl || '', t.fullName].join('|');
}
export function declarations(t: TutorProfile) {
  return reviewLabels.map((label, i) => i === 0 ? t.fullName :
    t.ocrFields.find(f => f.field === label)?.declared || NOT_DECLARED);
}
export function manualCheck(t: TutorProfile, review: any, approving: boolean) {
  if (!review || review.version !== reviewVersion(t)) return 'Hãy mở đúng phiên bản hồ sơ và đối chiếu lại.';
  const values = declarations(t);
  const { checks, name, dob } = review;
  if (!Array.isArray(checks) || checks.length !== 3 || checks.some(v => !verdicts.includes(v))) return 'Chọn kết quả cho cả ba trường.';
  if (checks.some((v,i) => v === verdicts[3] && values[i] !== NOT_DECLARED)) return 'Hồ sơ đã có thông tin khai báo.';
  if (!approving) return '';
  if (!t.frontImageUrl?.startsWith('/api/files/')) return 'Thiếu ảnh mặt trước.';
  if (checks.some((v,i) => v !== (values[i] === NOT_DECLARED ? verdicts[3] : verdicts[0]))) return 'Không thể duyệt khi có sai lệch hoặc ảnh không rõ.';
  const norm = (s:string) => s.normalize('NFC').trim().replace(/\s+/g,' ').toUpperCase();
  if (typeof name !== 'string' || !name.trim() || norm(name) !== norm(t.fullName)) return 'Họ tên đọc trên ảnh chưa khớp với hồ sơ.';
  if (typeof dob !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(dob) || !Number.isFinite(Date.parse(dob)) ||
      new Date(dob).toISOString().slice(0,10)!==dob || dob >= new Date().toISOString().slice(0,10)) return 'Nhập ngày sinh hợp lệ trên ảnh.';
  if (values[1] !== NOT_DECLARED && dob !== values[1].trim() &&
      normalizeOcrDate(values[1]) !== dob.split('-').reverse().join('/')) return 'Ngày sinh không khớp.';
  return '';
}
