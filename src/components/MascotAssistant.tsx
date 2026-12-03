import React, { useState } from 'react';
import { Bot, ChevronDown, ChevronUp } from 'lucide-react';
import { useTikTeach } from '../store/TikTeachContext';
import { MascotScene } from './three/MascotScene';

function getContextualMascotTip(path: string, role: string): {
  title: string;
  body: string;
  actionLabel: string;
  actionTo: string;
} {
  if (path === '/') {
    return {
      title: 'Chào bạn đến với TikTeach',
      body: 'Tôi là linh vật trợ lý đồng hành cùng bạn trên TikTeach. Bạn có thể tìm lớp đang tuyển hoặc đăng nhu cầu tìm gia sư chỉ với 3 bước.',
      actionLabel: 'Xem lớp đang tuyển',
      actionTo: '/lop-hoc',
    };
  }
  if (path.startsWith('/phu-huynh/dang-bai')) {
    return {
      title: 'Mẹo để bài được duyệt nhanh',
      body: 'Tránh ghi số điện thoại hay liên kết mạng xã hội vào mô tả — quản trị viên sẽ duyệt bài của bạn trong vòng 24 giờ.',
      actionLabel: 'Bài đăng của tôi',
      actionTo: '/phu-huynh/bai-dang',
    };
  }
  if (path.startsWith('/phu-huynh/bai-dang/')) {
    return {
      title: 'Chọn 1 gia sư phù hợp',
      body: 'So sánh điểm xếp hạng (70% mức phù hợp + 30% uy tín) rồi chọn 1 gia sư. Gia sư xác nhận nhận lớp và thanh toán phí trước khi mở thông tin liên hệ.',
      actionLabel: 'Xem lịch dạy thử',
      actionTo: '/phu-huynh/lop/cls-5/day-thu',
    };
  }
  if (path.startsWith('/gia-su/xac-minh')) {
    return {
      title: 'Mẹo chụp CCCD rõ nét',
      body: 'Đặt thẻ trên mặt bàn phẳng, đủ ánh sáng và tránh lóa góc thẻ để hệ thống đọc khớp ngay lần đầu.',
      actionLabel: 'Về hồ sơ gia sư',
      actionTo: '/gia-su/ho-so',
    };
  }
  if (path.startsWith('/gia-su/lop/') && path.includes('/thanh-toan')) {
    return {
      title: 'Mở thông tin liên hệ phụ huynh',
      body: 'Hoàn tất phí nhận lớp đúng hạn để nhận số điện thoại phụ huynh và đặt lịch dạy thử ngay.',
      actionLabel: 'Xem lớp của tôi',
      actionTo: '/gia-su/lop-cua-toi',
    };
  }
  if (path.startsWith('/quan-tri')) {
    return {
      title: 'Gợi ý vận hành nhanh',
      body: 'Ưu tiên xử lý các bài đăng sắp chạm mốc 24 giờ và hồ sơ OCR cần đối chiếu thủ công.',
      actionLabel: 'Mở hàng chờ duyệt bài',
      actionTo: '/quan-tri/bai-dang',
    };
  }
  return {
    title: 'Linh vật TikTeach',
    body:
      role === 'parent'
        ? 'Theo dõi trạng thái lớp và xác nhận lịch dạy thử đúng hạn để đảm bảo quyền lợi cho gia đình.'
        : 'Hoàn thiện hồ sơ và theo dõi các mốc thời hạn trên từng thẻ lớp để không bỏ lỡ lớp phù hợp.',
    actionLabel: role === 'parent' ? 'Bài đăng của tôi' : 'Tìm lớp phù hợp',
    actionTo: role === 'parent' ? '/phu-huynh/bai-dang' : '/lop-hoc',
  };
}

export const MascotAssistant: React.FC = () => {
  const { currentPath, state, navigate } = useTikTeach();
  const [open, setOpen] = useState(false);

  const tip = getContextualMascotTip(currentPath, state.currentRole);

  return (
    <aside
      aria-label="Trợ lý linh vật TikTeach 3D"
      className="fixed bottom-16 right-4 z-40 md:bottom-5 md:right-5"
    >
      {open && (
        <div className="tt-popover-in mb-3 w-[320px] overflow-hidden rounded-xl border border-[#D8DFDC] bg-white shadow-[0_16px_40px_rgba(15, 36, 29,0.16)]">
          <div className="flex items-center justify-between border-b border-[#D8DFDC] bg-[#0F241D] px-4 py-2.5 text-white">
            <div className="min-w-0">
              <p className="font-display truncate text-[15px] font-bold">Linh vật TikTeach</p>
              <p className="tt-caption text-[12px] text-[#E0633C]">Trợ lý đồng hành 3D</p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Thu gọn trợ lý linh vật"
              className="tt-press inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/25 text-white hover:bg-white/10"
            >
              <ChevronDown className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <MascotScene variant="compact" className="rounded-none border-x-0 border-t-0 shadow-none" />

          <div className="p-4">
            <h3 className="font-display text-[16px] font-bold text-[#0F241D]">{tip.title}</h3>
            <p className="mt-1 text-[14px] text-[#51605A]">{tip.body}</p>
            <div className="mt-3.5 flex items-center justify-between gap-2">
              <a
                href={tip.actionTo}
                onClick={(e) => {
                  e.preventDefault();
                  navigate(tip.actionTo);
                  setOpen(false);
                }}
                className="tt-press inline-flex min-h-[40px] items-center rounded-lg bg-[#0F241D] px-4 text-[14px] font-semibold text-white hover:bg-[#1B5E4A]"
              >
                {tip.actionLabel}
              </a>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="tt-press min-h-[40px] rounded-lg border border-[#D8DFDC] px-3.5 text-[14px] font-medium text-[#0F241D] hover:bg-[#ECEFED]"
              >
                Thu gọn
              </button>
            </div>
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={open ? 'Thu gọn trợ lý linh vật TikTeach' : 'Mở trợ lý linh vật TikTeach'}
        className="tt-press flex min-h-[44px] items-center gap-2 rounded-lg border border-[#D8DFDC] bg-white px-4 py-2 text-[14px] font-semibold text-[#0F241D] shadow-[0_6px_18px_rgba(15, 36, 29,0.12)] hover:border-[#C84B28]/60 hover:bg-[#FDF0EA]/40"
      >
        <Bot className="h-4 w-4 shrink-0 text-[#C84B28]" aria-hidden="true" />
        <span className="whitespace-nowrap">Trợ lý TikTeach</span>
        {open ? (
          <ChevronDown className="h-4 w-4 shrink-0" aria-hidden="true" />
        ) : (
          <ChevronUp className="h-4 w-4 shrink-0" aria-hidden="true" />
        )}
      </button>
    </aside>
  );
};
