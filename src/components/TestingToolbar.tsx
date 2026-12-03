import React, { useState } from 'react';
import { RotateCcw, SlidersHorizontal, X } from 'lucide-react';
import { useTikTeach } from '../store/TikTeachContext';
import { UserRole, ViewSimMode } from '../types/tikteach';

const PAGE_DIRECTORY: { code: string; name: string; path: string; role?: UserRole }[] = [
  { code: 'ED-01', name: 'Trang chủ Biên tập (DESIGN.md)', path: '/an-pham' },
  { code: 'ED-02', name: 'Bộ sưu tập Lớp (DESIGN.md)', path: '/an-pham/lop-hoc' },
  { code: 'ED-03', name: 'Chi tiết 60/40 (DESIGN.md)', path: '/an-pham/lop/cls-1' },
  { code: 'ED-04', name: 'Đội ngũ Gia sư (Biên tập)', path: '/doi-ngu-gia-su' },
  { code: 'ED-05', name: 'Quy trình kiểm duyệt (Biên tập)', path: '/quy-trinh' },
  { code: 'ED-06', name: 'Tạp chí Giáo dục (Biên tập)', path: '/tap-chi' },
  { code: 'ED-07', name: 'Văn phòng & Liên hệ (Biên tập)', path: '/van-phong' },
  { code: 'PG-01', name: 'Trang chủ (Marketing)', path: '/' },
  { code: 'PG-02', name: 'Tìm kiếm & danh sách lớp', path: '/lop-hoc' },
  { code: 'PG-03', name: 'Hồ sơ công khai gia sư', path: '/gia-su/tutor-1' },
  { code: 'PG-04', name: 'Đăng ký', path: '/dang-ky' },
  { code: 'PG-05', name: 'Đăng nhập', path: '/dang-nhap' },
  { code: 'PG-06', name: 'Quên & đặt lại mật khẩu', path: '/quen-mat-khau' },
  { code: 'PG-07', name: 'Cài đặt tài khoản', path: '/cai-dat', role: 'parent' },
  { code: 'PG-08', name: 'Đăng bài tìm gia sư', path: '/phu-huynh/dang-bai', role: 'parent' },
  { code: 'PG-09', name: 'Bài đăng của tôi', path: '/phu-huynh/bai-dang', role: 'parent' },
  { code: 'PG-10', name: 'Chi tiết bài đăng & ứng viên', path: '/phu-huynh/bai-dang/cls-1', role: 'parent' },
  { code: 'PG-11', name: 'Lịch dạy thử (Phụ huynh)', path: '/phu-huynh/lop/cls-5/day-thu', role: 'parent' },
  { code: 'PG-12', name: 'Xác nhận sau dạy thử', path: '/lop/cls-5/xac-nhan', role: 'parent' },
  { code: 'PG-13', name: 'Hồ sơ gia sư (tạo, sửa)', path: '/gia-su/ho-so', role: 'tutor' },
  { code: 'PG-14', name: 'Xác minh căn cước (OCR)', path: '/gia-su/xac-minh', role: 'tutor' },
  { code: 'PG-15', name: 'Chi tiết bài & ứng tuyển', path: '/lop-hoc/cls-1', role: 'tutor' },
  { code: 'PG-16', name: 'Lớp của tôi (Gia sư)', path: '/gia-su/lop-cua-toi', role: 'tutor' },
  { code: 'PG-17', name: 'Thanh toán phí nhận lớp', path: '/gia-su/lop/cls-3/thanh-toan', role: 'tutor' },
  { code: 'PG-18', name: 'Lịch dạy thử & nhật ký (GS)', path: '/gia-su/lop/cls-4/day-thu', role: 'tutor' },
  { code: 'PG-19', name: 'Giao dịch & hoàn tiền (GS)', path: '/gia-su/giao-dich', role: 'tutor' },
  { code: 'PG-20', name: 'Trung tâm thông báo', path: '/thong-bao', role: 'parent' },
  { code: 'PG-21', name: 'Tin nhắn trong lớp', path: '/lop/cls-4/tin-nhan', role: 'tutor' },
  { code: 'PG-22', name: 'Khiếu nại', path: '/khieu-nai', role: 'parent' },
  { code: 'PG-23', name: 'Đánh giá & điểm uy tín', path: '/danh-gia', role: 'parent' },
  { code: 'PG-24', name: 'Bảng điều khiển quản trị', path: '/quan-tri', role: 'admin' },
  { code: 'PG-25', name: 'Duyệt bài đăng', path: '/quan-tri/bai-dang', role: 'admin' },
  { code: 'PG-26', name: 'Duyệt hồ sơ gia sư (OCR)', path: '/quan-tri/ho-so', role: 'admin' },
  { code: 'PG-27', name: 'Xử lý sau dạy thử & hoàn tiền', path: '/quan-tri/sau-day-thu', role: 'admin' },
  { code: 'PG-28', name: 'Giao dịch (Quản trị)', path: '/quan-tri/giao-dich', role: 'admin' },
  { code: 'PG-29', name: 'Xử lý khiếu nại (Quản trị)', path: '/quan-tri/khieu-nai', role: 'admin' },
  { code: 'PG-30', name: 'Quản lý tài khoản (Quản trị)', path: '/quan-tri/tai-khoan', role: 'admin' },
  { code: 'PG-31', name: 'Báo cáo thống kê', path: '/quan-tri/bao-cao', role: 'admin' },
  { code: 'PG-32', name: 'Nhật ký thao tác', path: '/quan-tri/nhat-ky', role: 'admin' },
  { code: 'PG-33', name: 'Cấu hình tham số', path: '/quan-tri/cau-hinh', role: 'admin' },
  { code: 'PG-34', name: 'Trang lỗi / Bảo trì (/404)', path: '/404' },
];

export const TestingToolbar: React.FC = () => {
  const {
    state,
    currentPath,
    viewSimMode,
    setViewSimMode,
    switchRole,
    navigate,
    resetDemoData,
    webEdition,
    setWebEdition,
  } = useTikTeach();
  const [open, setOpen] = useState(false);

  const roles: { id: UserRole; label: string }[] = [
    { id: 'guest', label: 'Khách' },
    { id: 'parent', label: 'Phụ huynh' },
    { id: 'tutor', label: 'Gia sư' },
    { id: 'admin', label: 'Quản trị' },
  ];

  const modes: { id: ViewSimMode; label: string }[] = [
    { id: 'normal', label: 'Thường' },
    { id: 'loading', label: 'Đang tải' },
    { id: 'empty', label: 'Rỗng' },
    { id: 'error', label: 'Lỗi' },
    { id: 'success', label: 'Thành công' },
  ];

  return (
    <div className="fixed bottom-16 left-4 z-40 md:bottom-5 md:left-5">
      {open && (
        <div className="tt-popover-in mb-3 w-[340px] max-w-[calc(100vw-2rem)] rounded-xl border border-[#D8DFDC] bg-white p-4 shadow-[0_16px_40px_rgba(15, 36, 29,0.16)]">
          <div className="flex items-center justify-between border-b border-[#D8DFDC] pb-2.5">
            <p className="text-[14px] font-bold text-[#0F241D]">Công cụ kiểm thử luồng &amp; trạng thái</p>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Đóng thanh kiểm thử"
              className="tt-press inline-flex h-8 w-8 items-center justify-center rounded-lg hover:bg-[#ECEFED]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-3 space-y-3">
            <div>
              <p className="text-[13px] font-semibold text-[#51605A]">Phiên bản giao diện</p>
              <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setWebEdition('editorial');
                    if (
                      ![
                        '/',
                        '/lop-hoc',
                        '/doi-ngu-gia-su',
                        '/quy-trinh',
                        '/tap-chi',
                        '/van-phong',
                      ].includes(currentPath) &&
                      !currentPath.startsWith('/an-pham')
                    ) {
                      navigate('/');
                    }
                  }}
                  className={`tt-press min-h-[38px] rounded-lg border px-2 text-[13px] font-semibold ${
                    webEdition === 'editorial'
                      ? 'border-[#C84B28] bg-[#FDF0EA] text-[#0F241D]'
                      : 'border-[#D8DFDC] bg-white text-[#0F241D] hover:bg-[#ECEFED]'
                  }`}
                >
                  Biên tập (DESIGN.md)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setWebEdition('standard');
                    if (
                      currentPath.startsWith('/an-pham') ||
                      ['/doi-ngu-gia-su', '/quy-trinh', '/tap-chi', '/van-phong'].includes(
                        currentPath
                      )
                    ) {
                      navigate('/');
                    }
                  }}
                  className={`tt-press min-h-[38px] rounded-lg border px-2 text-[13px] font-semibold ${
                    webEdition === 'standard'
                      ? 'border-[#0F241D] bg-[#0F241D] text-white'
                      : 'border-[#D8DFDC] bg-white text-[#0F241D] hover:bg-[#ECEFED]'
                  }`}
                >
                  Hệ thống (34 trang)
                </button>
              </div>
            </div>

            <div>
              <p className="text-[13px] font-semibold text-[#51605A]">Chuyển nhanh vai trò</p>
              <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                {roles.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => {
                      switchRole(r.id);
                      if (r.id === 'parent') navigate('/phu-huynh/bai-dang');
                      else if (r.id === 'tutor') navigate('/gia-su/lop-cua-toi');
                      else if (r.id === 'admin') navigate('/quan-tri');
                      else navigate('/');
                    }}
                    className={`tt-press min-h-[38px] rounded-lg border px-2.5 text-[14px] font-semibold ${
                      state.currentRole === r.id
                        ? 'border-[#0F241D] bg-[#0F241D] text-white'
                        : 'border-[#D8DFDC] bg-white text-[#0F241D] hover:bg-[#ECEFED]'
                    }`}
                  >
                    {r.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="text-[13px] font-semibold text-[#51605A]">Trạng thái hiển thị trang</p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {modes.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setViewSimMode(m.id)}
                    className={`tt-press min-h-[34px] rounded-lg border px-3 text-[13px] font-semibold ${
                      viewSimMode === m.id
                        ? 'border-[#C84B28] bg-[#C84B28] text-white'
                        : 'border-[#D8DFDC] bg-white text-[#0F241D] hover:bg-[#ECEFED]'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="pg-quick-jump" className="block text-[13px] font-semibold text-[#51605A]">
                Đi thẳng tới trang (PG-01..PG-34)
              </label>
              <select
                id="pg-quick-jump"
                value={currentPath}
                onChange={(e) => {
                  const chosen = PAGE_DIRECTORY.find((p) => p.path === e.target.value);
                  if (chosen?.role) switchRole(chosen.role);
                  navigate(e.target.value);
                  setOpen(false);
                }}
                className="mt-1.5 min-h-[40px] w-full rounded-lg border border-[#D8DFDC] bg-white px-2.5 text-[14px] text-[#0F241D]"
              >
                {PAGE_DIRECTORY.map((p) => (
                  <option key={p.code} value={p.path}>
                    {p.code} · {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center justify-between border-t border-[#D8DFDC] pt-3">
              <button
                type="button"
                onClick={() => {
                  resetDemoData();
                  navigate('/');
                }}
                className="tt-press inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#C22E2E] px-3.5 text-[13px] font-semibold text-[#C22E2E] hover:bg-[#FDECEC]"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Đặt lại dữ liệu mẫu</span>
              </button>
              <span className="text-[13px] font-medium text-[#51605A]">
                {state.currentRole === 'guest'
                  ? 'Khách'
                  : state.currentRole === 'parent'
                  ? 'Phụ huynh'
                  : state.currentRole === 'tutor'
                  ? 'Gia sư'
                  : 'Quản trị'}
              </span>
            </div>
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="tt-press flex min-h-[44px] items-center gap-2 rounded-lg border border-[#0F241D] bg-[#0F241D] px-4 py-2 text-[14px] font-semibold text-white shadow-[0_6px_18px_rgba(15, 36, 29,0.22)] hover:bg-[#1B5E4A]"
      >
        <SlidersHorizontal className="h-4 w-4 shrink-0 text-[#E0633C]" aria-hidden="true" />
        <span className="whitespace-nowrap">
          Kiểm thử ({state.currentRole === 'guest' ? 'Khách' : state.currentRole === 'parent' ? 'PH' : state.currentRole === 'tutor' ? 'GS' : 'QT'})
        </span>
      </button>
    </div>
  );
};
