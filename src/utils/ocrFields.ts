export const NOT_DECLARED = 'Chưa khai báo';
export const NOT_READ = 'Không đọc được';
export const MANUAL_COMPARISON = 'Chờ đối chiếu thủ công';

export function normalizeOcrDate(value: string): string {
  const match = value.trim().match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/);
  if (!match) return '';
  const [, day, month, year] = match;
  const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
  if (date.getUTCFullYear() !== Number(year) || date.getUTCMonth() + 1 !== Number(month) || date.getUTCDate() !== Number(day)) return '';
  return `${day.padStart(2, '0')}/${month.padStart(2, '0')}/${year}`;
}

export function getOcrComparisonLabel(row: { declared: string; extracted: string; matched: boolean }): string {
  if (row.declared === NOT_DECLARED) return NOT_DECLARED;
  if (row.extracted === MANUAL_COMPARISON) return MANUAL_COMPARISON;
  if (row.extracted === NOT_READ) return NOT_READ;
  return row.matched ? 'Khớp' : 'Không khớp';
}

function readLabeledValue(text: string, label: string): string {
  const pattern = new RegExp('^[ \\t]*(?:' + label + ')[ \\t]*:[ \\t]*([^\\r\\n]+)', 'imu');
  return text.match(pattern)?.[1].trim() || '';
}

export function parseStudentCardText(text: string) {
  if (!/thẻ\s+sinh\s+viên|student\s+(?:id|card)|mã\s+(?:số\s+)?sinh\s+viên|\bmssv\b/iu.test(text)) return null;
  return {
    fullName: readLabeledValue(text, 'họ(?: và)? tên|full name'),
    studentId: readLabeledValue(text, 'mã (?:số )?sinh viên|mssv|student id').match(/^[A-Z0-9][A-Z0-9.-]{3,29}\b/i)?.[0] || '',
    school: (readLabeledValue(text, 'trường|university') || text.match(/^(?:HỌC VIỆN|TRƯỜNG ĐẠI HỌC|ĐẠI HỌC)\s+[^\r\n]+/imu)?.[0] || '').trim(),
  };
}

export function parseIdentityText(text: string) {
  if (!/căn\s+cước|identity\s+card/iu.test(text)) return null;
  const dob = text.match(/(?:ngày sinh|date of birth)[^\r\n]*?(\d{1,2}[./-]\d{1,2}[./-]\d{4})/iu)?.[1] || '';
  return {
    dob: normalizeOcrDate(dob),
    id: text.match(/(?:^|[^\d])([0-9]{12})(?!\d)/m)?.[1] || '',
  };
}
