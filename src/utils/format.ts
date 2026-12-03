import { ClassStatus } from '../types/tikteach';

const vndFormatter = new Intl.NumberFormat('vi-VN');
const dateFormatter = new Intl.DateTimeFormat('vi-VN', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
});
const dateTimeFormatter = new Intl.DateTimeFormat('vi-VN', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

export function formatVnd(amount: number): string {
  return `${vndFormatter.format(Math.round(amount))} đ`;
}

export function formatNumberVi(value: number): string {
  return vndFormatter.format(value);
}

export function formatDateVi(isoOrDate: string): string {
  const date = new Date(isoOrDate);
  if (Number.isNaN(date.getTime())) return isoOrDate;
  return dateFormatter.format(date);
}

export function formatDateTimeVi(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return dateTimeFormatter.format(date);
}

export function getCountdownInfo(deadlineIso?: string): {
  text: string;
  isUrgent: boolean;
  isExpired: boolean;
} {
  if (!deadlineIso) {
    return { text: 'Không giới hạn', isUrgent: false, isExpired: false };
  }
  const diffMs = new Date(deadlineIso).getTime() - Date.now();
  if (diffMs <= 0) {
    return { text: 'Đã quá hạn', isUrgent: true, isExpired: true };
  }
  const totalMinutes = Math.floor(diffMs / 60000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;
  const isUrgent = diffMs < 4 * 60 * 60 * 1000;

  if (days > 0) {
    return {
      text: `Còn ${days} ngày ${hours} giờ`,
      isUrgent,
      isExpired: false,
    };
  }
  return {
    text: `Còn ${hours} giờ ${minutes} phút`,
    isUrgent,
    isExpired: false,
  };
}

export function daysBetween(isoStart: string, targetDateYmd: string): number {
  const start = new Date(isoStart);
  const target = new Date(`${targetDateYmd}T12:00:00`);
  const diff = target.getTime() - start.getTime();
  return Math.ceil(diff / (1000 * 60 * 60 * 24));
}

export function detectContactViolation(text: string): string | null {
  const phonePattern = /(0|\+?84)[\s.\-]*[35789][\s.\-]*(\d[\s.\-]*){8}/i;
  const socialPattern = /(zalo|facebook|fb\.com|messenger|t\.me|telegram|@gmail|instagram|tiktok\.com)/i;

  if (phonePattern.test(text)) {
    return 'Vui lòng không nhập số điện thoại vào mô tả. Thông tin liên hệ sẽ được mở riêng cho gia sư bạn chọn sau khi hoàn tất phí nhận lớp.';
  }
  if (socialPattern.test(text)) {
    return 'Vui lòng xóa liên kết hoặc tài khoản mạng xã hội (Zalo, Facebook, email...) để bài đăng được duyệt nhanh.';
  }
  return null;
}

export function maskPhone(phone: string): string {
  if (phone.length < 7) return '***';
  return `${phone.slice(0, 3)}••••${phone.slice(-3)}`;
}

export function maskCccd(cccd: string): string {
  if (cccd.length < 6) return '••••••••';
  return `${cccd.slice(0, 3)}•••••${cccd.slice(-4)}`;
}

export interface StatusVisualMeta {
  status: ClassStatus;
  group: 'neutral' | 'info' | 'success' | 'warning' | 'danger';
  primaryActionLabel: string;
  shape: 'circle' | 'square' | 'diamond' | 'triangle' | 'check' | 'x' | 'clock';
  containerClass: string;
}

export function getStatusMeta(status: ClassStatus): StatusVisualMeta {
  switch (status) {
    case 'Đang tuyển':
      return {
        status,
        group: 'neutral',
        primaryActionLabel: 'Ứng tuyển',
        shape: 'circle',
        containerClass: 'bg-[#ECEFED] text-[#0F241D] border-[#D8DFDC]',
      };
    case 'Đã ứng tuyển':
      return {
        status,
        group: 'neutral',
        primaryActionLabel: 'Chọn 1 gia sư phù hợp',
        shape: 'square',
        containerClass: 'bg-[#E8F2EE] text-[#0F241D] border-[#C1DBD1]',
      };
    case 'Được chọn':
      return {
        status,
        group: 'info',
        primaryActionLabel: 'Gia sư xác nhận nhận lớp',
        shape: 'diamond',
        containerClass: 'bg-[#FDF0EA] text-[#9A3412] border-[#F0C4B4]',
      };
    case 'Chờ thanh toán':
      return {
        status,
        group: 'info',
        primaryActionLabel: 'Thanh toán',
        shape: 'clock',
        containerClass: 'bg-[#FDF0EA] text-[#9A3412] border-[#E0633C]',
      };
    case 'Đã mở thông tin':
      return {
        status,
        group: 'info',
        primaryActionLabel: 'Ghi lịch dạy thử',
        shape: 'square',
        containerClass: 'bg-[#1B5E4A] text-white border-[#1B5E4A]',
      };
    case 'Chờ dạy thử':
      return {
        status,
        group: 'info',
        primaryActionLabel: 'Xác nhận / Từ chối lịch',
        shape: 'clock',
        containerClass: 'bg-[#E8F2EE] text-[#1B5E4A] border-[#1B5E4A]/40',
      };
    case 'Dạy chính thức':
      return {
        status,
        group: 'success',
        primaryActionLabel: 'Đánh giá',
        shape: 'check',
        containerClass: 'bg-[#EBF2FB] text-[#235699] border-[#235699]/45',
      };
    case 'Chờ xử lý':
      return {
        status,
        group: 'warning',
        primaryActionLabel: 'Quyết định hoàn tiền / hủy',
        shape: 'triangle',
        containerClass: 'bg-[#FDF0EA] text-[#9A3412] border-[#C84B28]',
      };
    case 'Đã hủy':
      return {
        status,
        group: 'danger',
        primaryActionLabel: 'Xem lý do, khiếu nại nếu cần',
        shape: 'x',
        containerClass: 'bg-[#FDECEC] text-[#C22E2E] border-[#C22E2E]/45',
      };
    case 'Kết thúc sau dạy thử':
      return {
        status,
        group: 'danger',
        primaryActionLabel: 'Xem kết quả xử lý, đánh giá',
        shape: 'x',
        containerClass: 'bg-[#FDECEC] text-[#C22E2E] border-[#C22E2E]/45',
      };
    case 'Đã kết thúc':
      return {
        status,
        group: 'success',
        primaryActionLabel: 'Đánh giá, xem điểm uy tín',
        shape: 'check',
        containerClass: 'bg-[#EBF2FB] text-[#235699] border-[#235699]/45',
      };
  }
}

export function exportCsv(filename: string, headers: string[], rows: (string | number)[][]): void {
  const escapeCell = (val: string | number) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csvContent =
    '\uFEFF' +
    [headers.map(escapeCell).join(','), ...rows.map((r) => r.map(escapeCell).join(','))].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
