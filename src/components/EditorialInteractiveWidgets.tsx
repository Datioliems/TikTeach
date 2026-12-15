import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeftRight,
  ArrowRight,
  Bell,
  Briefcase,
  Calculator,
  Camera,
  Check,
  CheckCircle2,
  Compass,
  FileCheck2,
  GraduationCap,
  LayoutGrid,
  Lock,
  LogIn,
  LogOut,
  MapPin,
  PlusCircle,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Star,
  Upload,
  User,
  Users,
  X,
} from 'lucide-react';
import { IMAGE_ASSETS } from '../data/seedData';
import { useTikTeach } from '../store/TikTeachContext';
import { TutorProfile, UserRole } from '../types/tikteach';
import { formatVnd } from '../utils/format';
import { animatePanelSwap, useAnimatedNumber } from '../utils/gsapAnimations';
import {
  EditorialSearchModalSkeleton,
  EditorialTutorQuickViewSkeleton,
  usePerceivedLoading,
} from './ui/EditorialSkeletons';
import { HanoiDistanceMap } from './HanoiDistanceMap';
import { ResilientImage } from './ui/SharedUI';

/* ============================================================================
 * 1. BẢNG TÌM KIẾM NHANH TOÀN HỆ THỐNG (Lớp học & Gia sư)
 * ========================================================================== */
export const EditorialQuickSearchModal: React.FC<{
  open: boolean;
  onClose: () => void;
}> = ({ open, onClose }) => {
  const { state, navigate } = useTikTeach();
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const isSearching = usePerceivedLoading([open, query], 160);

  useEffect(() => {
    if (!open) return;
    setTimeout(() => {
      inputRef.current?.focus();
      animatePanelSwap(panelRef.current);
    }, 10);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const { matchedClasses, matchedTutors } = useMemo(() => {
    const q = query.trim().toLowerCase();
    const activeClasses = state.classes.filter(
      (c) => c.moderationStatus === 'Đã duyệt' && c.status !== 'Đã hủy'
    );
    if (!q) {
      return {
        matchedClasses: activeClasses.slice(0, 4),
        matchedTutors: state.tutors.slice(0, 3),
      };
    }
    return {
      matchedClasses: activeClasses
        .filter(
          (c) =>
            c.subject.toLowerCase().includes(q) ||
            c.grade.toLowerCase().includes(q) ||
            c.district.toLowerCase().includes(q) ||
            c.code.toLowerCase().includes(q)
        )
        .slice(0, 5),
      matchedTutors: state.tutors
        .filter(
          (t) =>
            t.fullName.toLowerCase().includes(q) ||
            t.university.toLowerCase().includes(q) ||
            t.subjects.some((s) => s.toLowerCase().includes(q)) ||
            t.districts.some((d) => d.toLowerCase().includes(q))
        )
        .slice(0, 4),
    };
  }, [query, state.classes, state.tutors]);

  if (!open) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-[#0F241D]/50 px-4 pt-16 sm:pt-24"
      role="dialog"
      aria-modal="true"
      aria-label="Tìm kiếm nhanh lớp học và gia sư"
      onClick={onClose}
    >
      <div
        ref={panelRef}
        className="w-full max-w-2xl overflow-hidden rounded-xl border border-[#D8DFDC] bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-[#D8DFDC] px-4 py-3.5">
          <Search className="h-5 w-5 shrink-0 text-[#C84B28]" aria-hidden="true" />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm môn học, lớp, quận Hà Nội hoặc tên gia sư..."
            aria-label="Từ khóa tìm kiếm nhanh"
            className="w-full bg-transparent text-[15px] text-[#0F241D] outline-none placeholder:text-[#51605A]"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng tìm kiếm"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#D8DFDC] text-[#51605A] hover:bg-[#ECEFED] hover:text-[#0F241D]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="max-h-[65vh] divide-y divide-[#D8DFDC] overflow-y-auto">
          {isSearching ? (
            <EditorialSearchModalSkeleton />
          ) : (
            <>
              <div className="p-4">
                <p className="tt-kicker text-[#C84B28]">Lớp học phù hợp ({matchedClasses.length})</p>
                {matchedClasses.length === 0 ? (
                  <p className="mt-2 text-[14px] text-[#51605A]">Không tìm thấy lớp phù hợp.</p>
                ) : (
                  <div className="mt-2.5 space-y-1.5">
                    {matchedClasses.map((cls) => (
                      <button
                        key={cls.id}
                        type="button"
                        onClick={() => {
                          navigate(`/lop-hoc/${cls.id}`);
                          onClose();
                        }}
                        className="flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left hover:bg-[#F6F8F7]"
                      >
                        <div>
                          <p className="font-display text-[16px] font-bold text-[#0F241D]">
                            {cls.subject} {cls.grade}
                          </p>
                          <p className="text-[13px] text-[#51605A]">
                            {cls.code}, {cls.district}, {cls.mode}
                          </p>
                        </div>
                        <span className="font-mono-tabular text-[14px] font-bold text-[#C84B28]">
                          {formatVnd(cls.feePerSession)}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="p-4">
                <p className="tt-kicker text-[#1B5E4A]">Gia sư phù hợp ({matchedTutors.length})</p>
                {matchedTutors.length === 0 ? (
                  <p className="mt-2 text-[14px] text-[#51605A]">Không tìm thấy gia sư phù hợp.</p>
                ) : (
                  <div className="mt-2.5 space-y-1.5">
                    {matchedTutors.map((tutor) => (
                      <button
                        key={tutor.id}
                        type="button"
                        onClick={() => {
                          navigate(`/gia-su/${tutor.id}`);
                          onClose();
                        }}
                        className="flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left hover:bg-[#F6F8F7]"
                      >
                        <div className="flex items-center gap-3">
                          <ResilientImage
                            src={tutor.avatarUrl || IMAGE_ASSETS.tutorAvatar}
                            alt={tutor.fullName}
                            width={40}
                            height={40}
                            className="h-10 w-10 rounded-lg border border-[#D8DFDC] object-cover"
                          />
                          <div>
                            <p className="font-display text-[15px] font-bold text-[#0F241D]">
                              {tutor.fullName}
                            </p>
                            <p className="text-[13px] text-[#51605A]">
                              {tutor.university}, {tutor.subjects.join(', ')}
                            </p>
                          </div>
                        </div>
                        <span className="font-mono-tabular text-[13px] font-semibold text-[#235699]">
                          {tutor.reputationScore}/100 uy tín
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#D8DFDC] bg-[#F6F8F7] px-4 py-3 text-[13px]">
          <div className="flex flex-wrap gap-2">
            {['Toán', 'Tiếng Anh', 'Cầu Giấy', 'Trực tuyến'].map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => setQuery(tag)}
                className="rounded-md border border-[#D8DFDC] bg-white px-2.5 py-1 font-medium text-[#0F241D] hover:bg-[#ECEFED]"
              >
                {tag}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => {
              navigate(query.trim() ? `/lop-hoc?tuKhoa=${encodeURIComponent(query.trim())}` : '/lop-hoc');
              onClose();
            }}
            className="inline-flex items-center gap-1 font-semibold text-[#1B5E4A] hover:text-[#C84B28]"
          >
            <span>Mở toàn bộ danh mục</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};

/* ============================================================================
 * 2. TRÌNH ĐƠN TÀI KHOẢN, THÔNG BÁO & HAI CỔNG (KHÁCH: PH/GS & NHÂN VIÊN)
 * ========================================================================== */
export const EditorialAccountMenu: React.FC = () => {
  const {
    state,
    currentAccount,
    peerCustomerRole,
    hasPeerCustomerAccount,
    navigate,
    switchCustomerRole,
    activatePeerRole,
    logout,
    markNotificationRead,
    markAllNotificationsRead,
  } = useTikTeach();
  const [open, setOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'parent' | 'tutor' | 'staff' | 'notifications'>(() =>
    state.currentRole === 'admin'
      ? 'staff'
      : state.currentRole === 'tutor'
      ? 'tutor'
      : 'parent'
  );
  const [roleBusy, setRoleBusy] = useState(false);
  const [roleMsg, setRoleMsg] = useState('');
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (state.currentRole === 'admin') {
      setActiveTab((prev) => (prev === 'notifications' ? 'notifications' : 'staff'));
    } else if (state.currentRole === 'tutor') {
      setActiveTab((prev) => (prev === 'notifications' ? 'notifications' : 'tutor'));
    } else if (state.currentRole === 'parent') {
      setActiveTab((prev) => (prev === 'notifications' ? 'notifications' : 'parent'));
    } else {
      setActiveTab((prev) => (prev === 'staff' ? 'parent' : prev));
    }
  }, [state.currentRole]);

  useEffect(() => {
    if (!open) return;
    setRoleMsg('');
    const onDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const roleNotifications = useMemo(() => {
    if (state.currentRole === 'guest') return [];
    return state.notifications.filter((n) => n.targetRole === state.currentRole);
  }, [state.notifications, state.currentRole]);

  const unreadCount = roleNotifications.filter((n) => !n.read).length;

  const roleLabel: Record<UserRole, string> = {
    guest: 'Cổng Khách',
    parent: 'Phụ huynh',
    tutor: 'Gia sư',
    admin: 'Nhân viên',
  };

  const parentQuickLinks = [
    { to: '/phu-huynh/dang-bai', label: 'Đăng nhu cầu tìm gia sư', icon: PlusCircle },
    { to: '/phu-huynh/bai-dang', label: 'Bài đăng & chọn gia sư', icon: Briefcase },
    { to: '/danh-gia', label: 'Đánh giá & điểm uy tín', icon: Star },
    { to: '/khieu-nai', label: 'Khiếu nại và hỗ trợ', icon: FileCheck2 },
    { to: '/cai-dat', label: 'Cài đặt tài khoản', icon: SlidersHorizontal },
  ];

  const tutorQuickLinks = [
    { to: '/gia-su/lop-cua-toi', label: 'Lớp của tôi & nhận lớp', icon: Briefcase },
    { to: '/gia-su/ho-so', label: 'Hồ sơ năng lực gia sư', icon: GraduationCap },
    { to: '/gia-su/xac-minh', label: 'Xác minh căn cước OCR', icon: ShieldCheck },
    { to: '/gia-su/giao-dich', label: 'Giao dịch & hoàn phí', icon: FileCheck2 },
    { to: '/khieu-nai', label: 'Khiếu nại và hỗ trợ', icon: Compass },
    { to: '/cai-dat', label: 'Cài đặt tài khoản', icon: SlidersHorizontal },
  ];

  const staffQuickLinks = [
    { to: '/quan-tri', label: 'Tổng quan điều hành', icon: LayoutGrid },
    { to: '/quan-tri/bai-dang', label: 'Hàng chờ duyệt bài', icon: FileCheck2 },
    { to: '/quan-tri/ho-so', label: 'Kiểm duyệt OCR', icon: ShieldCheck },
    { to: '/quan-tri/sau-day-thu', label: 'Xử lý sau dạy thử', icon: CheckCircle2 },
    { to: '/quan-tri/bao-cao', label: 'Báo cáo & thống kê học phí', icon: Compass },
    { to: '/quan-tri/tai-khoan', label: 'Quản lý tài khoản', icon: Users },
  ];

  const handleCustomerPeerAction = async (targetRole: 'parent' | 'tutor') => {
    if (roleBusy || !currentAccount || currentAccount.role === 'admin') return;
    setRoleMsg('');
    setRoleBusy(true);
    const res = hasPeerCustomerAccount
      ? await switchCustomerRole(targetRole)
      : await activatePeerRole(targetRole);
    setRoleBusy(false);
    if (!res.ok) {
      setRoleMsg(res.error || 'Không thể chuyển vai trò lúc này.');
      return;
    }
    setActiveTab(targetRole);
    navigate(targetRole === 'parent' ? '/phu-huynh/bai-dang' : '/gia-su/lop-cua-toi');
    setOpen(false);
  };

  const isStaff = state.currentRole === 'admin';
  const isSignedCustomer = Boolean(
    currentAccount && (currentAccount.role === 'parent' || currentAccount.role === 'tutor')
  );

  return (
    <div ref={wrapRef} className="sm:relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls={open ? "tikteach-account-panel" : undefined}
        aria-label={roleLabel[state.currentRole]}
        className="tt-press relative inline-flex min-h-[42px] items-center gap-2 whitespace-nowrap rounded-lg border border-[#D8DFDC] bg-white px-3.5 text-[14px] font-semibold text-[#0F241D] hover:border-[#0F241D] hover:bg-[#ECEFED]"
      >
        {isStaff ? (
          <ShieldCheck className="h-4 w-4 text-[#C84B28]" aria-hidden="true" />
        ) : (
          <User className="h-4 w-4 text-[#1B5E4A]" aria-hidden="true" />
        )}
        <span className="hidden sm:inline">{roleLabel[state.currentRole]}</span>
        {unreadCount > 0 && (
          <span
            aria-label={`${unreadCount} thông báo mới`}
            className="font-mono-tabular inline-flex h-5 min-w-[20px] items-center justify-center rounded-md bg-[#C84B28] px-1 text-[11px] font-bold text-white"
          >
            {unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div id="tikteach-account-panel" className="tt-popover-in max-h-[calc(100dvh-6rem)] overflow-y-auto overscroll-contain absolute inset-x-4 top-full mt-2.5 sm:inset-x-auto sm:right-0 sm:w-[360px] sm:max-w-[calc(100vw-2rem)] rounded-xl border border-[#D8DFDC] bg-white shadow-[0_20px_48px_rgba(15,36,29,0.16)]">
          {/* Header tabs */}
          {isStaff ? (
            <div className="grid grid-cols-2 border-b border-[#D8DFDC] bg-[#F6F8F7] text-[13px] font-semibold">
              <button
                type="button"
                onClick={() => setActiveTab('staff')}
                aria-pressed={activeTab === 'staff'}
                className={`flex min-h-[44px] items-center justify-center gap-1 whitespace-nowrap border-b-2 px-1 ${
                  activeTab === 'staff'
                    ? 'border-[#C84B28] bg-white text-[#0F241D]'
                    : 'border-transparent text-[#51605A] hover:text-[#0F241D]'
                }`}
              >
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Nhân viên hệ thống</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('notifications')}
                aria-pressed={activeTab === 'notifications'}
                className={`flex min-h-[44px] items-center justify-center gap-1 whitespace-nowrap border-b-2 px-1 ${
                  activeTab === 'notifications'
                    ? 'border-[#C84B28] bg-white text-[#0F241D]'
                    : 'border-transparent text-[#51605A] hover:text-[#0F241D]'
                }`}
              >
                <Bell className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Thông báo ({unreadCount})</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-3 border-b border-[#D8DFDC] bg-[#F6F8F7] text-[12px] font-semibold">
              <button
                type="button"
                onClick={() => setActiveTab('parent')}
                aria-pressed={activeTab === 'parent'}
                className={`flex min-h-[44px] items-center justify-center gap-1 whitespace-nowrap border-b-2 px-1 ${
                  activeTab === 'parent'
                    ? 'border-[#C84B28] bg-white text-[#C84B28]'
                    : 'border-transparent text-[#51605A] hover:text-[#0F241D]'
                }`}
              >
                <Users className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Phụ huynh</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('tutor')}
                aria-pressed={activeTab === 'tutor'}
                className={`flex min-h-[44px] items-center justify-center gap-1 whitespace-nowrap border-b-2 px-1 ${
                  activeTab === 'tutor'
                    ? 'border-[#0F241D] bg-white text-[#0F241D]'
                    : 'border-transparent text-[#51605A] hover:text-[#0F241D]'
                }`}
              >
                <GraduationCap className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Gia sư</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('notifications')}
                aria-pressed={activeTab === 'notifications'}
                className={`flex min-h-[44px] items-center justify-center gap-1 whitespace-nowrap border-b-2 px-1 ${
                  activeTab === 'notifications'
                    ? 'border-[#235699] bg-white text-[#235699]'
                    : 'border-transparent text-[#51605A] hover:text-[#0F241D]'
                }`}
              >
                <Bell className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Thông báo{unreadCount > 0 ? ` (${unreadCount})` : ''}</span>
              </button>
            </div>
          )}

          {activeTab === 'notifications' ? (
            <div className="max-h-[340px] overflow-y-auto p-4">
              {state.currentRole === 'guest' ? (
                <div className="py-6 text-center">
                  <p className="text-[14px] text-[#51605A]">
                    Đăng nhập Phụ huynh hoặc Gia sư để xem thông báo trực tiếp của bạn.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      navigate('/dang-nhap');
                      setOpen(false);
                    }}
                    className="mt-3 rounded-lg bg-[#0F241D] px-4 py-2 text-[13px] font-semibold text-white"
                  >
                    Đăng nhập Cổng Khách
                  </button>
                </div>
              ) : roleNotifications.length === 0 ? (
                <p className="py-6 text-center text-[14px] text-[#51605A]">
                  Chưa có thông báo mới.
                </p>
              ) : (
                <div className="space-y-2">
                  <div className="flex items-center justify-between pb-1">
                    <span className="text-[12px] font-semibold text-[#51605A]">
                      Cập nhật mới nhất
                    </span>
                    <button
                      type="button"
                      onClick={markAllNotificationsRead}
                      className="text-[12px] font-semibold text-[#1B5E4A] hover:text-[#C84B28]"
                    >
                      Đánh dấu đã đọc
                    </button>
                  </div>
                  {roleNotifications.slice(0, 6).map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => {
                        markNotificationRead(n.id);
                        if (n.linkTo) {
                          navigate(n.linkTo);
                          setOpen(false);
                        }
                      }}
                      className={`w-full rounded-lg border p-3 text-left text-[13px] ${
                        n.read
                          ? 'border-[#D8DFDC] bg-white text-[#51605A]'
                          : 'border-[#F0C4B4] bg-[#FDF0EA]/55 text-[#0F241D]'
                      }`}
                    >
                      <p className="font-semibold text-[#0F241D]">{n.title}</p>
                      <p className="mt-0.5 line-clamp-2 text-[12px] text-[#51605A]">
                        {n.actor}: {n.actionRequired}
                      </p>
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : isStaff ? (
            <div className="p-4">
              <div className="rounded-lg border border-[#D8DFDC] bg-[#F6F8F7] p-3">
                <p className="text-[12px] font-bold text-[#C84B28]">Cổng 1 · Nhân viên hệ thống</p>
                <p className="mt-0.5 text-[14px] font-bold text-[#0F241D]">
                  {currentAccount?.fullName || 'Quản trị viên TikTeach'}
                </p>
                <p className="text-[12px] text-[#51605A]">
                  {currentAccount?.email || 'quantri@tikteach.vn'}
                </p>
              </div>

              <div className="mt-3 space-y-1">
                {staffQuickLinks.map((item) => {
                  const Icon = item.icon;
                  return (
                    <a
                      key={item.to}
                      href={item.to}
                      onClick={(e) => {
                        e.preventDefault();
                        navigate(item.to);
                        setOpen(false);
                      }}
                      className="flex min-h-[40px] items-center gap-2.5 rounded-lg px-2.5 text-[14px] font-medium text-[#0F241D] hover:bg-[#F6F8F7]"
                    >
                      <Icon className="h-4 w-4 shrink-0 text-[#1B5E4A]" aria-hidden="true" />
                      <span>{item.label}</span>
                    </a>
                  );
                })}
              </div>

              <div className="mt-3 flex items-center justify-between border-t border-[#D8DFDC] pt-3 text-[13px]">
                <a
                  href="/quan-tri/cau-hinh"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('/quan-tri/cau-hinh');
                    setOpen(false);
                  }}
                  className="inline-flex items-center gap-1.5 font-semibold text-[#1B5E4A] hover:text-[#0F241D]"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Cấu hình hệ thống</span>
                </a>
                <button
                  type="button"
                  onClick={() => {
                    logout();
                    setOpen(false);
                  }}
                  className="inline-flex min-h-[44px] items-center gap-1 font-semibold text-[#C22E2E]"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Đăng xuất</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="p-4">
              {(() => {
                const selectedTabRole: 'parent' | 'tutor' =
                  activeTab === 'tutor' ? 'tutor' : 'parent';
                const tabTitle = selectedTabRole === 'parent' ? 'Phụ huynh' : 'Gia sư';
                const links = selectedTabRole === 'parent' ? parentQuickLinks : tutorQuickLinks;
                const matchesSignedRole =
                  isSignedCustomer && currentAccount?.role === selectedTabRole;
                const isOtherSignedRole =
                  isSignedCustomer && currentAccount?.role !== selectedTabRole;

                return (
                  <>
                    {isSignedCustomer && currentAccount ? (
                      <div className="rounded-lg border border-[#D8DFDC] bg-[#F6F8F7] p-3">
                        <div className="flex items-center justify-between gap-2">
                          <p className="truncate text-[13px] font-bold text-[#0F241D]">
                            {currentAccount.fullName}
                          </p>
                          <span className="shrink-0 rounded border border-[#1B5E4A]/30 bg-[#E8F2EE] px-2 py-0.5 text-[11px] font-bold text-[#1B5E4A]">
                            {currentAccount.role === 'parent' ? 'Phụ huynh' : 'Gia sư'}
                          </span>
                        </div>
                        <p className="mt-0.5 truncate text-[12px] text-[#51605A]">
                          {currentAccount.email}
                        </p>

                        {peerCustomerRole && (
                          <button
                            type="button"
                            disabled={roleBusy}
                            onClick={() => void handleCustomerPeerAction(peerCustomerRole)}
                            className="tt-press mt-2.5 inline-flex min-h-[34px] w-full items-center justify-center gap-1.5 rounded-md border border-[#1B5E4A]/35 bg-white px-2.5 text-[12px] font-semibold text-[#1B5E4A] hover:bg-[#E8F2EE] disabled:opacity-60"
                          >
                            <ArrowLeftRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span>
                              {hasPeerCustomerAccount
                                ? `Chuyển sang vai trò ${peerCustomerRole === 'tutor' ? 'Gia sư' : 'Phụ huynh'}`
                                : `Dùng email này đăng ký thêm ${peerCustomerRole === 'tutor' ? 'Gia sư' : 'Phụ huynh'}`}
                            </span>
                          </button>
                        )}
                      </div>
                    ) : (
                      <div className="space-y-2 rounded-lg border border-[#D8DFDC] bg-[#F6F8F7] p-3">
                        <p className="text-[14px] font-bold text-[#0F241D]">
                          {tabTitle}
                        </p>
                        <p className="text-[12px] text-[#51605A]">Đăng nhập hoặc tạo tài khoản để sử dụng các chức năng bên dưới.</p>
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              navigate(`/dang-nhap?vaiTro=${selectedTabRole}`);
                              setOpen(false);
                            }}
                            className={`tt-press inline-flex min-h-[44px] select-none items-center justify-center gap-1.5 rounded-lg text-[13px] font-semibold text-white ${
                              selectedTabRole === 'parent'
                                ? 'bg-[#C84B28] hover:bg-[#A33A1C]'
                                : 'bg-[#0F241D] hover:bg-[#1B5E4A]'
                            }`}
                          >
                            <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Đăng nhập</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              navigate(`/dang-ky?vaiTro=${selectedTabRole}`);
                              setOpen(false);
                            }}
                            className="tt-press inline-flex min-h-[44px] select-none items-center justify-center rounded-lg border border-[#D8DFDC] bg-white text-[13px] font-semibold text-[#0F241D] hover:bg-[#ECEFED]"
                          >
                            Đăng ký
                          </button>
                        </div>

                      </div>
                    )}

                    {roleMsg && (
                      <p role="alert" className="mt-2 text-[12px] font-semibold text-[#C22E2E]">
                        {roleMsg}
                      </p>
                    )}

                    {isOtherSignedRole && (
                      <p className="mt-2.5 text-[12px] text-[#51605A]">
                        Bạn đang thao tác ở vai trò{' '}
                        <strong className="text-[#0F241D]">
                          {currentAccount?.role === 'parent' ? 'Phụ huynh' : 'Gia sư'}
                        </strong>
                        . Nhấn nút chuyển đổi ở trên để mở tab {tabTitle} với cùng email.
                      </p>
                    )}

                    {(matchesSignedRole || !isSignedCustomer) && (
                      <div className="mt-3 space-y-1 border-t border-[#D8DFDC] pt-3">
                        {links.map((item) => {
                          const Icon = item.icon;
                          return (
                            <a
                              key={item.to}
                              href={state.currentRole === 'guest'
                                ? `/dang-nhap?vaiTro=${selectedTabRole}&tiepTuc=${encodeURIComponent(item.to)}`
                                : item.to}
                              onClick={(e) => {
                                e.preventDefault();
                                navigate(e.currentTarget.getAttribute('href') || item.to);
                                setOpen(false);
                              }}
                              className="flex min-h-[44px] items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[14px] font-medium text-[#0F241D] hover:bg-[#F6F8F7]"
                            >
                              <Icon className="h-4 w-4 shrink-0 text-[#1B5E4A]" aria-hidden="true" />
                              <span>{item.label}</span>
                            </a>
                          );
                        })}
                      </div>
                    )}

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#D8DFDC] pt-3 text-[12px]">
                      <a
                        href={state.currentRole === 'guest'
                          ? `/dang-nhap?vaiTro=${selectedTabRole}&tiepTuc=%2Fthong-bao`
                          : '/thong-bao'}
                        onClick={(e) => {
                          e.preventDefault();
                          navigate(e.currentTarget.getAttribute('href') || '/thong-bao');
                          setOpen(false);
                        }}
                        className="inline-flex min-h-[44px] items-center gap-1 font-semibold text-[#1B5E4A] hover:text-[#0F241D]"
                      >
                        <Bell className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Trung tâm thông báo</span>
                      </a>

                      {state.currentRole !== 'guest' ? (
                        <button
                          type="button"
                          onClick={() => {
                            logout();
                            setOpen(false);
                          }}
                          className="inline-flex min-h-[44px] items-center gap-1 font-semibold text-[#C22E2E]"
                        >
                          <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Đăng xuất</span>
                        </button>
                      ) : (
                        <a
                          href="/nhan-vien/dang-nhap"
                          onClick={(e) => {
                            e.preventDefault();
                            navigate('/nhan-vien/dang-nhap');
                            setOpen(false);
                          }}
                          className="inline-flex min-h-[44px] items-center gap-1 font-semibold text-[#51605A] hover:text-[#0F241D]"
                        >
                          <Lock className="h-3 w-3" aria-hidden="true" />
                          <span>Cổng Nhân viên</span>
                        </a>
                      )}
                    </div>
                  </>
                );
              })()}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

/* ============================================================================
 * 3. MA TRẬN LỊCH HỌC & LỊCH RẢNH TRONG TUẦN (7 NGÀY × 3 BUỔI)
 * ========================================================================== */
const WEEK_DAYS = [
  { key: 'T2', label: 'T2' },
  { key: 'T3', label: 'T3' },
  { key: 'T4', label: 'T4' },
  { key: 'T5', label: 'T5' },
  { key: 'T6', label: 'T6' },
  { key: 'T7', label: 'T7' },
  { key: 'CN', label: 'CN' },
];
const DAY_PERIODS = ['Sáng', 'Chiều', 'Tối'] as const;

export const WeeklyScheduleMatrix: React.FC<{
  availableSlots: string[];
  requiredScheduleText?: string;
  selectedSlot?: string;
  onToggleSlot?: (slot: string) => void;
}> = ({ availableSlots, requiredScheduleText = '', selectedSlot, onToggleSlot }) => {
  const isClassNeededSlot = (period: string, dayKey: string) => {
    const txt = requiredScheduleText.toLowerCase();
    if (!txt) return false;
    const dayWord =
      dayKey === 'CN' ? 'chủ nhật' : `thứ ${dayKey.slice(1)}`;
    const hasDay = txt.includes(dayWord) || txt.includes(dayKey.toLowerCase());
    if (!hasDay) return false;
    if (txt.includes('sáng') || txt.includes('08:') || txt.includes('09:')) return period === 'Sáng';
    if (txt.includes('chiều') || txt.includes('14:') || txt.includes('15:')) return period === 'Chiều';
    return period === 'Tối';
  };

  return (
    <div className="rounded-xl border border-[#D8DFDC] bg-[#F6F8F7] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 text-[12px] font-semibold">
        <span className="text-[#0F241D]">Ma trận khung giờ rảnh trong tuần</span>
        <div className="flex items-center gap-3 text-[#51605A]">
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-xs bg-[#1B5E4A]" />
            <span>Gia sư rảnh</span>
          </span>
          {requiredScheduleText && (
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-2.5 w-2.5 rounded-xs bg-[#C84B28]" />
              <span>Khớp lịch lớp</span>
            </span>
          )}
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-center text-[12px]">
          <thead>
            <tr>
              <th className="py-1.5 pr-2 text-left font-semibold text-[#51605A]">Buổi</th>
              {WEEK_DAYS.map((d) => (
                <th key={d.key} className="px-1 py-1.5 font-mono-tabular font-semibold text-[#0F241D]">
                  {d.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {DAY_PERIODS.map((period) => (
              <tr key={period}>
                <td className="py-1 pr-2 text-left font-medium text-[#51605A]">{period}</td>
                {WEEK_DAYS.map((day) => {
                  const slotName = `${period} ${day.key}`;
                  const isAvailable = availableSlots.includes(slotName);
                  const isNeeded = isClassNeededSlot(period, day.key);
                  const isSelected = selectedSlot === slotName;

                  return (
                    <td key={slotName} className="p-1">
                      <button
                        type="button"
                        disabled={!onToggleSlot}
                        onClick={() => onToggleSlot?.(slotName)}
                        aria-label={`${slotName}: ${isAvailable ? 'Có lịch rảnh' : 'Chưa đăng ký'}`}
                        className={`flex h-7 w-full min-w-[30px] items-center justify-center rounded-md border text-[11px] font-bold transition-colors ${
                          isSelected
                            ? 'border-[#235699] bg-[#235699] text-white'
                            : isAvailable && isNeeded
                            ? 'border-[#C84B28] bg-[#C84B28] text-white'
                            : isAvailable
                            ? 'border-[#1B5E4A] bg-[#E8F2EE] text-[#1B5E4A]'
                            : isNeeded
                            ? 'border-[#F0C4B4] bg-[#FDF0EA] text-[#C84B28]'
                            : 'border-[#D8DFDC] bg-white text-[#BAC4C0]'
                        }`}
                      >
                        {isAvailable ? <Check className="h-3 w-3" aria-hidden="true" /> : ''}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

/* ============================================================================
 * 4. CÔNG CỤ ƯỚC TÍNH HỌC PHÍ & NGÂN SÁCH HÀNG THÁNG
 * ========================================================================== */
const SUBJECT_BASE_FEE: Record<string, number> = {
  Toán: 220000,
  'Tiếng Anh': 240000,
  'Vật lý': 230000,
  'Hóa học': 230000,
  'Ngữ văn': 200000,
};

const LEVEL_MULTIPLIER: Record<string, number> = {
  'Tiểu học': 0.85,
  THCS: 1.0,
  THPT: 1.15,
  'Luyện thi': 1.3,
};

export const TuitionEstimatorWidget: React.FC<{
  onApplySubject?: (subject: string) => void;
}> = ({ onApplySubject }) => {
  const { state, navigate } = useTikTeach();
  const [subject, setSubject] = useState('Toán');
  const [level, setLevel] = useState('THPT');
  const [mode, setMode] = useState<'Trực tiếp' | 'Trực tuyến'>('Trực tiếp');
  const [sessions, setSessions] = useState(2);
  const perSessionRef = useRef<HTMLSpanElement>(null);
  const monthlyBudgetRef = useRef<HTMLSpanElement>(null);

  const estimatedPerSession = useMemo(() => {
    const base = SUBJECT_BASE_FEE[subject] || 220000;
    const mult = LEVEL_MULTIPLIER[level] || 1;
    const modeFactor = mode === 'Trực tuyến' ? 0.9 : 1;
    return Math.round((base * mult * modeFactor) / 10000) * 10000;
  }, [subject, level, mode]);

  const monthlyBudget = estimatedPerSession * sessions * 4;
  useAnimatedNumber(perSessionRef, estimatedPerSession, formatVnd);
  useAnimatedNumber(monthlyBudgetRef, monthlyBudget, formatVnd);
  const matchingCount = state.classes.filter(
    (c) =>
      c.moderationStatus === 'Đã duyệt' &&
      c.status !== 'Đã hủy' &&
      c.subject === subject &&
      (mode === 'Trực tuyến' ? c.mode === 'Trực tuyến' : true)
  ).length;

  return (
    <section className="rounded-xl border border-[#D8DFDC] bg-[#F6F8F7] p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#D8DFDC] pb-4">
        <div className="flex items-center gap-2.5">
          <Calculator className="h-5 w-5 text-[#C84B28]" aria-hidden="true" />
          <h2 className="font-display text-[22px] font-bold text-[#0F241D]">
            Ước tính học phí &amp; ngân sách tháng
          </h2>
        </div>
        <span className="font-mono-tabular text-[13px] font-semibold text-[#1B5E4A]">
          {matchingCount} lớp {subject} đang tuyển
        </span>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-12 lg:items-center">
        <div className="grid gap-4 sm:grid-cols-2 lg:col-span-8">
          <div>
            <label htmlFor="est-subject" className="block text-[13px] font-semibold text-[#0F241D]">
              Môn học
            </label>
            <select
              id="est-subject"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="mt-1.5 min-h-[42px] w-full rounded-lg border border-[#D8DFDC] bg-white px-3 text-[14px] font-medium"
            >
              {Object.keys(SUBJECT_BASE_FEE).map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="est-level" className="block text-[13px] font-semibold text-[#0F241D]">
              Cấp học
            </label>
            <select
              id="est-level"
              value={level}
              onChange={(e) => setLevel(e.target.value)}
              className="mt-1.5 min-h-[42px] w-full rounded-lg border border-[#D8DFDC] bg-white px-3 text-[14px] font-medium"
            >
              {Object.keys(LEVEL_MULTIPLIER).map((lv) => (
                <option key={lv} value={lv}>
                  {lv}
                </option>
              ))}
            </select>
          </div>

          <div>
            <span className="block text-[13px] font-semibold text-[#0F241D]">Hình thức dạy</span>
            <div className="mt-1.5 grid grid-cols-2 gap-2">
              {(['Trực tiếp', 'Trực tuyến'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMode(m)}
                  className={`min-h-[42px] rounded-lg border text-[13px] font-semibold ${
                    mode === m
                      ? 'border-[#0F241D] bg-[#0F241D] text-white'
                      : 'border-[#D8DFDC] bg-white text-[#0F241D] hover:bg-[#ECEFED]'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between text-[13px] font-semibold text-[#0F241D]">
              <label htmlFor="est-sessions">Số buổi mỗi tuần</label>
              <span className="font-mono-tabular text-[#C84B28]">{sessions} buổi/tuần</span>
            </div>
            <input
              id="est-sessions"
              type="range"
              min={1}
              max={5}
              value={sessions}
              onChange={(e) => setSessions(Number(e.target.value))}
              className="mt-3 w-full accent-[#C84B28]"
            />
          </div>
        </div>

        <div className="rounded-xl border border-[#D8DFDC] bg-white p-5 lg:col-span-4">
          <div className="flex items-baseline justify-between">
            <span className="text-[13px] text-[#51605A]">Mức tham khảo / buổi</span>
            <span ref={perSessionRef} className="font-mono-tabular text-[20px] font-bold text-[#0F241D]">
              {formatVnd(estimatedPerSession)}
            </span>
          </div>
          <div className="mt-2 flex items-baseline justify-between border-t border-[#D8DFDC] pt-2.5">
            <span className="text-[13px] text-[#51605A]">Dự kiến 4 tuần</span>
            <span ref={monthlyBudgetRef} className="font-mono-tabular text-[22px] font-extrabold text-[#C84B28]">
              {formatVnd(monthlyBudget)}
            </span>
          </div>
          <div className="mt-4 flex gap-2">
            {onApplySubject ? (
              <button
                type="button"
                onClick={() => onApplySubject(subject)}
                className="tt-press min-h-[40px] flex-1 rounded-lg bg-[#0F241D] px-3 text-[13px] font-semibold text-white hover:bg-[#1B5E4A]"
              >
                Lọc lớp {subject}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => navigate(`/lop-hoc?mon=${encodeURIComponent(subject)}`)}
                className="tt-press min-h-[40px] flex-1 rounded-lg bg-[#0F241D] px-3 text-[13px] font-semibold text-white hover:bg-[#1B5E4A]"
              >
                Xem lớp {subject}
              </button>
            )}
            <button
              type="button"
              onClick={() => navigate('/phu-huynh/dang-bai')}
              className="tt-press min-h-[40px] rounded-lg border border-[#D8DFDC] bg-white px-3 text-[13px] font-semibold text-[#0F241D] hover:bg-[#ECEFED]"
            >
              Đăng lớp
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};

/* ============================================================================
 * 5. BẢN ĐỒ KHU VỰC HÀ NỘI TƯƠNG TÁC & ĐỊNH VỊ VĂN PHÒNG (ED-07)
 * ========================================================================== */
export const HanoiDistrictMapCard: React.FC = () => {
  const { navigate } = useTikTeach();
  const [originDistrict, setOriginDistrict] = useState('Cầu Giấy');
  const [selectedDistrict, setSelectedDistrict] = useState('Cầu Giấy');

  return (
    <HanoiDistanceMap
      originDistrict={originDistrict}
      onOriginChange={setOriginDistrict}
      selectedDistrict={selectedDistrict}
      onSelectDistrict={setSelectedDistrict}
      mode="classes"
      onApplyDistrictFilter={(district) =>
        navigate(
          `/lop-hoc?khuvuc=${encodeURIComponent(district)}&xuatPhat=${encodeURIComponent(originDistrict)}`
        )
      }
    />
  );
};

/* ============================================================================
 * 6. KHUNG KIỂM TRA CĂN GÓC ẢNH CCCD TRƯỚC KHI TẢI LÊN OCR (ED-05)
 * ========================================================================== */
export const OcrFrameInspectorWidget: React.FC = () => {
  const { navigate } = useTikTeach();
  const [previewUrl, setPreviewUrl] = useState<string>(IMAGE_ASSETS.ocrGuide);
  const [fileName, setFileName] = useState<string>('mau_cccd_dat_chuan.jpg');
  const [brightness, setBrightness] = useState<number>(100);
  const [tiltDeg, setTiltDeg] = useState<number>(0);

  useEffect(() => {
    return () => {
      if (previewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    setFileName(file.name);
  };

  const angleOk = Math.abs(tiltDeg) <= 6;
  const lightOk = brightness >= 85 && brightness <= 125;

  return (
    <div className="rounded-xl border border-[#D8DFDC] bg-white p-6 shadow-[var(--shadow-surface)]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#D8DFDC] pb-4">
        <div className="flex items-center gap-2.5">
          <Camera className="h-5 w-5 text-[#235699]" aria-hidden="true" />
          <h3 className="font-display text-[22px] font-bold text-[#0F241D]">
            Kiểm tra khung hình ảnh CCCD trước khi gửi
          </h3>
        </div>
        <label className="tt-press inline-flex min-h-[38px] cursor-pointer items-center gap-2 rounded-lg border border-[#0F241D] bg-[#0F241D] px-4 text-[13px] font-semibold text-white hover:bg-[#1B5E4A]">
          <Upload className="h-3.5 w-3.5 text-[#E0633C]" aria-hidden="true" />
          <span>Chọn ảnh từ máy</span>
          <input
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="sr-only"
          />
        </label>
      </div>

      <div className="mt-5 grid gap-6 lg:grid-cols-12 lg:items-center">
        <div className="relative overflow-hidden rounded-xl border border-[#D8DFDC] bg-[#0E1F19] p-4 lg:col-span-7">
          <div className="relative overflow-hidden rounded-lg">
            <img
              src={previewUrl}
              alt="Xem trước căn khung ảnh căn cước công dân"
              style={{
                filter: `brightness(${brightness}%)`,
                transform: `rotate(${tiltDeg}deg)`,
              }}
              className="h-56 w-full object-cover transition-transform duration-150"
            />
            {/* 4 Corner Alignment Guides */}
            <div className="pointer-events-none absolute inset-4 rounded-lg border-2 border-dashed border-[#E0633C]/90" />
          </div>
          <p className="font-mono-tabular mt-2.5 truncate text-[12px] text-[#BAC4C0]">
            Tệp hiện tại: {fileName}
          </p>
        </div>

        <div className="space-y-4 lg:col-span-5">
          <div>
            <div className="flex justify-between text-[13px] font-semibold">
              <label htmlFor="ocr-bright">Độ sáng ảnh</label>
              <span className="font-mono-tabular text-[#1B5E4A]">{brightness}%</span>
            </div>
            <input
              id="ocr-bright"
              type="range"
              min={60}
              max={145}
              value={brightness}
              onChange={(e) => setBrightness(Number(e.target.value))}
              className="mt-2 w-full accent-[#1B5E4A]"
            />
          </div>

          <div>
            <div className="flex justify-between text-[13px] font-semibold">
              <label htmlFor="ocr-tilt">Độ nghiêng khung thẻ</label>
              <span className="font-mono-tabular text-[#C84B28]">{tiltDeg}°</span>
            </div>
            <input
              id="ocr-tilt"
              type="range"
              min={-15}
              max={15}
              value={tiltDeg}
              onChange={(e) => setTiltDeg(Number(e.target.value))}
              className="mt-2 w-full accent-[#C84B28]"
            />
          </div>

          <div className="space-y-2 rounded-lg border border-[#D8DFDC] bg-[#F6F8F7] p-3.5 text-[13px] font-semibold">
            <p className={angleOk ? 'text-[#1B5E4A]' : 'text-[#C22E2E]'}>
              {angleOk ? 'Góc thẻ thẳng đạt chuẩn đối chiếu' : 'Thẻ nghiêng quá 6°, nên căn thẳng lại'}
            </p>
            <p className={lightOk ? 'text-[#1B5E4A]' : 'text-[#9A3412]'}>
              {lightOk ? 'Ánh sáng rõ nét không bị lóa' : 'Cần điều chỉnh ánh sáng cân bằng hơn'}
            </p>
          </div>

          <button
            type="button"
            onClick={() => navigate('/gia-su/xac-minh')}
            className="tt-press inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg bg-[#0F241D] px-4 text-[14px] font-semibold text-white hover:bg-[#1B5E4A]"
          >
            <span>Mở trang nộp hồ sơ OCR</span>
            <ArrowRight className="h-4 w-4 text-[#E0633C]" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * 7. CỬA SỔ XEM NHANH LỊCH RẢNH & HỒ SƠ GIA SƯ (ED-04)
 * ========================================================================== */
export const TutorQuickViewModal: React.FC<{
  tutor: TutorProfile | null;
  onClose: () => void;
}> = ({ tutor, onClose }) => {
  const { navigate } = useTikTeach();
  const modalRef = useRef<HTMLDivElement>(null);
  const isQuickViewLoading = usePerceivedLoading([tutor?.id], 180);

  useEffect(() => {
    if (!tutor) return;
    animatePanelSwap(modalRef.current);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [tutor, onClose]);

  if (!tutor) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F241D]/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Xem nhanh hồ sơ ${tutor.fullName}`}
      onClick={onClose}
    >
      <div
        ref={modalRef}
        className="w-full max-w-xl overflow-hidden rounded-xl border border-[#D8DFDC] bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#D8DFDC] bg-[#F6F8F7] p-5">
          <div className="flex items-center gap-4">
            <ResilientImage
              src={tutor.avatarUrl || IMAGE_ASSETS.tutorAvatar}
              alt={tutor.fullName}
              width={80}
              height={80}
              className="h-16 w-16 rounded-xl border border-[#D8DFDC] object-cover"
            />
            <div>
              <h3 className="font-display text-[22px] font-bold text-[#0F241D]">
                {tutor.fullName}
              </h3>
              <p className="text-[14px] text-[#51605A]">
                {tutor.university}, {tutor.major}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng xem nhanh"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#D8DFDC] bg-white text-[#0F241D] hover:bg-[#ECEFED]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {isQuickViewLoading ? (
          <EditorialTutorQuickViewSkeleton />
        ) : (
          <div className="space-y-4 p-5">
            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="rounded-lg border border-[#D8DFDC] bg-[#F6F8F7] p-3">
                <p className="font-mono-tabular text-[18px] font-bold text-[#C84B28]">
                  {tutor.reputationScore}/100
                </p>
                <p className="text-[12px] text-[#51605A]">Điểm uy tín</p>
              </div>
              <div className="rounded-lg border border-[#D8DFDC] bg-[#F6F8F7] p-3">
                <p className="font-mono-tabular text-[18px] font-bold text-[#1B5E4A]">
                  {tutor.completedClasses} lớp
                </p>
                <p className="text-[12px] text-[#51605A]">Đã hoàn thành</p>
              </div>
              <div className="rounded-lg border border-[#D8DFDC] bg-[#F6F8F7] p-3">
                <p className="font-mono-tabular text-[18px] font-bold text-[#0F241D]">
                  {formatVnd(tutor.expectedFee)}
                </p>
                <p className="text-[12px] text-[#51605A]">Đề xuất / buổi</p>
              </div>
            </div>

            <WeeklyScheduleMatrix availableSlots={tutor.availability} />

            <div className="rounded-lg border border-[#D8DFDC] bg-white p-3.5 text-[13px]">
              <span className="font-semibold text-[#51605A]">Thành tích nổi bật: </span>
              <span className="font-semibold text-[#0F241D]">{tutor.credentials}</span>
            </div>
          </div>
        )}

        <div className="flex items-center justify-end gap-3 border-t border-[#D8DFDC] bg-[#F6F8F7] px-5 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] rounded-lg border border-[#D8DFDC] bg-white px-4 text-[13px] font-semibold text-[#0F241D]"
          >
            Đóng
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              navigate(`/gia-su/${tutor.id}`);
            }}
            className="tt-press inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#0F241D] px-4 text-[13px] font-semibold text-white hover:bg-[#1B5E4A]"
          >
            <span>Mở hồ sơ đầy đủ</span>
            <ArrowRight className="h-3.5 w-3.5 text-[#E0633C]" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
