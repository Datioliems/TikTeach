import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowRight,
  BarChart3,
  Bell,
  Bookmark,
  BookOpen,
  Calculator,
  Check,
  CheckCircle2,
  ChevronDown,
  ClipboardCheck,
  Clock,
  CreditCard,
  FileCheck2,
  FileText,
  Heart,
  Layers,
  LayoutDashboard,
  Lock,
  Mail,
  MapPin,
  Menu,
  MessageSquareWarning,
  Phone,
  PlusCircle,
  Quote,
  Scale,
  ScrollText,
  Search,
  Settings,
  ShieldCheck,
  Sliders,
  Star,
  User,
  Users,
  X,
} from 'lucide-react';
import { IMAGE_ASSETS } from '../data/seedData';
import { useTikTeach } from '../store/TikTeachContext';
import { UserRole } from '../types/tikteach';
import { formatDateVi, formatVnd } from '../utils/format';
import {
  animatePanelSwap,
  animatePulseBadge,
  useEditorialSmoothScroll,
  useFilterStagger,
  useFlipLayout,
  useHeroChoreography,
  usePageTransition,
  useScrollChoreography,
  useScrollProgressBar,
} from '../utils/gsapAnimations';
import {
  EditorialAccountMenu,
  EditorialQuickSearchModal,
  TuitionEstimatorWidget,
  WeeklyScheduleMatrix,
} from '../components/EditorialInteractiveWidgets';
import {
  EditorialClassDetailSkeleton,
  EditorialClassGridSkeleton,
  usePerceivedLoading,
} from '../components/ui/EditorialSkeletons';
import { OsmClassMap } from '../components/OsmClassMap';
import { TuitionAnalyticsCharts } from '../components/TuitionAnalyticsCharts';
import { Breadcrumbs, DeadlineText, ResilientImage, StateGuard, StatusBadge } from '../components/ui/SharedUI';
import { HANOI_GEO_POINTS, calculateHanoiCommute, findHanoiPoint } from '../utils/hanoiMap';
import { getClassCoverImage } from '../utils/textbookCovers';

export type ShellVariant = 'public' | 'parent' | 'tutor' | 'admin';

interface EditorialShellProps {
  shell?: ShellVariant;
  pageTitle?: string;
  breadcrumbs?: { label: string; to?: string }[];
  isWorkspaceRoute?: boolean;
  hideMobileBottomTabs?: boolean;
  children: React.ReactNode;
}

/* ============================================================================
 * EDITORIAL SHELL (Unified 3-Zone Header + Role Workspaces + 4-Col Footer)
 * ========================================================================== */
export const EditorialShell: React.FC<EditorialShellProps> = ({
  shell = 'public',
  pageTitle = '',
  breadcrumbs,
  isWorkspaceRoute = false,
  hideMobileBottomTabs = false,
  children,
}) => {
  const {
    state,
    currentAccount,
    peerCustomerRole,
    hasPeerCustomerAccount,
    currentPath,
    navigate,
    shortlistedClassIds,
    setShortlistOpen,
    switchRole,
    switchCustomerRole,
    activatePeerRole,
    liveMessage,
  } = useTikTeach();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterMsg, setNewsletterMsg] = useState('');
  const mainRef = useRef<HTMLElement>(null);
  const progressBarRef = useRef<HTMLDivElement>(null);
  const smoothWrapperRef = useRef<HTMLDivElement>(null);
  const smoothContentRef = useRef<HTMLDivElement>(null);
  const shortlistBtnRef = useRef<HTMLButtonElement>(null);
  const prevShortlistCountRef = useRef(shortlistedClassIds.length);

  useEditorialSmoothScroll(smoothWrapperRef, smoothContentRef, currentPath);
  useScrollProgressBar(progressBarRef, [currentPath]);
  usePageTransition(mainRef, currentPath);

  useEffect(() => {
    if (shortlistedClassIds.length !== prevShortlistCountRef.current) {
      prevShortlistCountRef.current = shortlistedClassIds.length;
      animatePulseBadge(shortlistBtnRef.current);
    }
  }, [shortlistedClassIds.length]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== '/' || searchOpen) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
        return;
      }
      e.preventDefault();
      setSearchOpen(true);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [searchOpen]);

  const navLinkClass = (target: string) => {
    const active =
      target === '/'
        ? currentPath === '/' || currentPath === '/an-pham'
        : currentPath.startsWith(target);
    return `whitespace-nowrap shrink-0 border-b-2 py-2 text-[15px] font-semibold ${
      active
        ? 'border-[#C84B28] text-[#0F241D]'
        : 'border-transparent text-[#51605A] hover:text-[#0F241D]'
    }`;
  };

  const handleNewsletter = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newsletterEmail.trim();
    if (!trimmed || !trimmed.includes('@')) {
      setNewsletterMsg('Vui lòng nhập địa chỉ email hợp lệ.');
      return;
    }
    setNewsletterMsg(`Đã đăng ký nhận bản tin lớp mới mỗi tuần tới ${trimmed}.`);
    setNewsletterEmail('');
  };

  return (
    <div className="flex min-h-screen flex-col bg-white text-[#0F241D]">
      <div aria-live="polite" className="sr-only">
        {liveMessage}
      </div>

      {/* Pure 3-Zone Top Bar + GSAP Scroll Progress Rail (fixed outside #smooth-wrapper) */}
      <header className="fixed inset-x-0 top-0 z-30 border-b border-[#D8DFDC] bg-white/95 backdrop-blur-xs">
        <div
          ref={progressBarRef}
          aria-hidden="true"
          className="h-[2.5px] w-full bg-gradient-to-r from-[#1B5E4A] via-[#C84B28] to-[#235699]"
        />
        <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <a
            href="/"
            translate="no"
            onClick={(e) => {
              e.preventDefault();
              navigate('/');
            }}
            className="font-display whitespace-nowrap shrink-0 text-[26px] font-bold tracking-tight text-[#0F241D]"
          >
            TikTeach
          </a>

          {/* Zone 2: 5 Single-line Webpage Links */}
          <nav aria-label="Điều hướng TikTeach" className="hidden items-center gap-4 lg:flex xl:gap-6">
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                navigate('/');
              }}
              className={navLinkClass('/')}
            >
              Trang chủ
            </a>
            <a
              href="/lop-hoc"
              onClick={(e) => {
                e.preventDefault();
                navigate('/lop-hoc');
              }}
              className={navLinkClass('/lop-hoc')}
            >
              Lớp học
            </a>
            <a
              href="/doi-ngu-gia-su"
              onClick={(e) => {
                e.preventDefault();
                navigate('/doi-ngu-gia-su');
              }}
              className={navLinkClass('/doi-ngu-gia-su')}
            >
              Gia sư
            </a>
            <a
              href="/quy-trinh"
              onClick={(e) => {
                e.preventDefault();
                navigate('/quy-trinh');
              }}
              className={navLinkClass('/quy-trinh')}
            >
              Quy trình
            </a>
            <a
              href="/tap-chi"
              onClick={(e) => {
                e.preventDefault();
                navigate('/tap-chi');
              }}
              className={navLinkClass('/tap-chi')}
            >
              Cẩm nang
            </a>
          </nav>

          {/* Zone 3: Quick Search + Account/Portal Menu + Shortlist */}
          <div className="flex items-center gap-2 shrink-0 sm:gap-2.5">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Tìm kiếm nhanh lớp học và gia sư (phím /)"
              className="tt-press inline-flex min-h-[42px] items-center gap-2 whitespace-nowrap rounded-lg border border-[#D8DFDC] bg-white px-3 text-[14px] font-semibold text-[#0F241D] hover:border-[#0F241D] hover:bg-[#ECEFED]"
            >
              <Search className="h-4 w-4 text-[#C84B28]" aria-hidden="true" />
              <span className="hidden lg:inline">Tìm nhanh</span>
              <kbd className="font-mono-tabular hidden rounded border border-[#D8DFDC] bg-[#F6F8F7] px-1.5 py-0.5 text-[11px] text-[#51605A] xl:inline-block">
                /
              </kbd>
            </button>

            <EditorialAccountMenu />

            <button
              ref={shortlistBtnRef}
              type="button"
              onClick={() => setShortlistOpen(true)}
              className="tt-press inline-flex min-h-[42px] items-center gap-2 whitespace-nowrap rounded-lg bg-[#0F241D] px-3.5 text-[14px] font-semibold text-white hover:bg-[#1B5E4A] sm:px-4"
            >
              <Bookmark className="h-4 w-4 shrink-0 text-[#E0633C]" aria-hidden="true" />
              <span className="hidden sm:inline">Danh sách chọn</span>
              <span className="font-mono-tabular text-[#E0633C]">({shortlistedClassIds.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-expanded={mobileMenuOpen}
              aria-label={mobileMenuOpen ? 'Đóng menu' : 'Mở menu'}
              className="tt-press inline-flex min-h-[42px] min-w-[42px] items-center justify-center rounded-lg border border-[#D8DFDC] text-[#0F241D] hover:bg-[#ECEFED] lg:hidden"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" aria-hidden="true" /> : <Menu className="h-5 w-5" aria-hidden="true" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer Menu */}
        {mobileMenuOpen && (
          <div className="tt-popover-in max-h-[calc(100vh-68px)] overflow-y-auto border-t border-[#D8DFDC] bg-white px-4 py-4 lg:hidden">
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                setSearchOpen(true);
              }}
              className="mb-3 flex min-h-[44px] w-full items-center gap-2.5 rounded-lg border border-[#D8DFDC] bg-[#F6F8F7] px-3.5 text-[14px] font-semibold text-[#0F241D]"
            >
              <Search className="h-4 w-4 text-[#C84B28]" aria-hidden="true" />
              <span>Tìm nhanh lớp học và gia sư...</span>
            </button>

            <div className="mb-3 space-y-2.5 rounded-lg border border-[#D8DFDC] bg-[#F6F8F7] p-3">
              {state.currentRole === 'admin' ? (
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-[12px] font-bold text-[#C84B28]">Cổng Nhân viên hệ thống</p>
                    <p className="text-[13px] font-semibold text-[#0F241D]">
                      {currentAccount?.email || 'quantri@tikteach.vn'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      navigate('/quan-tri');
                      setMobileMenuOpen(false);
                    }}
                    className="min-h-[36px] rounded-md bg-[#0F241D] px-3 text-[12px] font-semibold text-white"
                  >
                    Bảng quản trị
                  </button>
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[12px] font-bold text-[#1B5E4A]">
                      Cổng Khách · Phụ huynh &amp; Gia sư
                    </p>
                    {currentAccount && (
                      <span className="text-[11px] font-medium text-[#51605A]">
                        {currentAccount.email}
                      </span>
                    )}
                  </div>

                  {currentAccount && (currentAccount.role === 'parent' || currentAccount.role === 'tutor') && peerCustomerRole ? (
                    <button
                      type="button"
                      onClick={async () => {
                        const res = hasPeerCustomerAccount
                          ? await switchCustomerRole(peerCustomerRole)
                          : await activatePeerRole(peerCustomerRole);
                        if (res.ok) {
                          navigate(
                            peerCustomerRole === 'parent'
                              ? '/phu-huynh/bai-dang'
                              : '/gia-su/lop-cua-toi'
                          );
                          setMobileMenuOpen(false);
                        }
                      }}
                      className="min-h-[38px] w-full rounded-md border border-[#1B5E4A]/40 bg-white px-3 text-[13px] font-semibold text-[#1B5E4A]"
                    >
                      {hasPeerCustomerAccount
                        ? `Chuyển sang ${peerCustomerRole === 'tutor' ? 'Gia sư' : 'Phụ huynh'} (cùng email)`
                        : `Dùng email này đăng ký thêm ${peerCustomerRole === 'tutor' ? 'Gia sư' : 'Phụ huynh'}`}
                    </button>
                  ) : (
                    <>
                      <div className="grid grid-cols-3 gap-1.5">
                        {([
                          { id: 'guest', label: 'Khách' },
                          { id: 'parent', label: 'Phụ huynh' },
                          { id: 'tutor', label: 'Gia sư' },
                        ] as { id: UserRole; label: string }[]).map((r) => (
                          <button
                            key={r.id}
                            type="button"
                            onClick={() => switchRole(r.id)}
                            className={`min-h-[34px] rounded-md border text-[12px] font-semibold ${
                              state.currentRole === r.id
                                ? 'border-[#0F241D] bg-[#0F241D] text-white'
                                : 'border-[#D8DFDC] bg-white text-[#0F241D]'
                            }`}
                          >
                            {r.label}
                          </button>
                        ))}
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            navigate('/dang-nhap?vaiTro=parent');
                            setMobileMenuOpen(false);
                          }}
                          className="min-h-[36px] rounded-md bg-[#C84B28] px-2 text-[12px] font-semibold text-white"
                        >
                          Đăng nhập PH
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            navigate('/dang-nhap?vaiTro=tutor');
                            setMobileMenuOpen(false);
                          }}
                          className="min-h-[36px] rounded-md bg-[#0F241D] px-2 text-[12px] font-semibold text-white"
                        >
                          Đăng nhập Gia sư
                        </button>
                      </div>
                    </>
                  )}
                </>
              )}
            </div>

            <nav aria-label="Menu di động" className="flex flex-col gap-1.5">
              {[
                { to: '/', label: 'Trang chủ' },
                { to: '/lop-hoc', label: 'Tìm lớp học' },
                { to: '/doi-ngu-gia-su', label: 'Danh sách gia sư' },
                { to: '/quy-trinh', label: 'Quy trình & Xác minh OCR' },
                { to: '/tap-chi', label: 'Kinh nghiệm dạy & học' },
                { to: '/van-phong', label: 'Hỗ trợ & Liên hệ' },
                { to: '/phu-huynh/bai-dang', label: 'Cổng Phụ huynh' },
                { to: '/gia-su/lop-cua-toi', label: 'Cổng Gia sư' },
                {
                  to: state.currentRole === 'admin' ? '/quan-tri' : '/nhan-vien/dang-nhap',
                  label: 'Cổng Nhân viên hệ thống',
                },
              ].map((item) => (
                <a
                  key={item.to}
                  href={item.to}
                  onClick={(e) => {
                    e.preventDefault();
                    navigate(item.to);
                    setMobileMenuOpen(false);
                  }}
                  className="flex min-h-[44px] items-center rounded-lg px-3 text-[15px] font-semibold text-[#0F241D] hover:bg-[#ECEFED]"
                >
                  {item.label}
                </a>
              ))}
            </nav>
          </div>
        )}
      </header>

      <EditorialQuickSearchModal open={searchOpen} onClose={() => setSearchOpen(false)} />

      {/* Smooth-Scrolling Viewport Wrapper (GSAP ScrollSmoother) */}
      <div id="smooth-wrapper" ref={smoothWrapperRef}>
        <div id="smooth-content" ref={smoothContentRef} className="flex min-h-screen flex-col">
          {/* Role Workspace Sub-Navigation Strip (Parent / Tutor workflows) */}
          {(() => {
            const isAdminShell = shell === 'admin';
            const showRoleBar =
              !isAdminShell &&
              isWorkspaceRoute &&
              (shell === 'parent' || shell === 'tutor');
            const showMobileTabs =
              !isAdminShell &&
              !hideMobileBottomTabs &&
              isWorkspaceRoute &&
              (shell === 'parent' || shell === 'tutor');

            const adminItems = [
              { to: '/quan-tri', label: 'Tổng quan', icon: LayoutDashboard },
              { to: '/quan-tri/bai-dang', label: 'Duyệt bài', icon: FileCheck2 },
              { to: '/quan-tri/ho-so', label: 'Duyệt hồ sơ', icon: ClipboardCheck },
              { to: '/quan-tri/sau-day-thu', label: 'Sau dạy thử', icon: Scale },
              { to: '/quan-tri/giao-dich', label: 'Giao dịch', icon: CreditCard },
              { to: '/quan-tri/khieu-nai', label: 'Khiếu nại', icon: MessageSquareWarning },
              { to: '/quan-tri/tai-khoan', label: 'Tài khoản', icon: Users },
              { to: '/quan-tri/bao-cao', label: 'Báo cáo', icon: FileText },
              { to: '/quan-tri/nhat-ky', label: 'Nhật ký', icon: ScrollText },
              { to: '/quan-tri/cau-hinh', label: 'Cấu hình', icon: Sliders },
            ];

            const roleNavLinks =
              shell === 'parent'
                ? [
                    { to: '/phu-huynh/bai-dang', label: 'Bài đăng của tôi' },
                    { to: '/phu-huynh/dang-bai', label: 'Đăng nhu cầu' },
                    { to: '/doi-ngu-gia-su', label: 'Tìm gia sư' },
                    { to: '/danh-gia', label: 'Đánh giá' },
                    { to: '/khieu-nai', label: 'Khiếu nại' },
                    { to: '/thong-bao', label: 'Thông báo' },
                    { to: '/cai-dat', label: 'Cài đặt' },
                  ]
                : [
                    { to: '/lop-hoc', label: 'Tìm lớp' },
                    { to: '/gia-su/lop-cua-toi', label: 'Lớp của tôi' },
                    { to: '/gia-su/giao-dich', label: 'Giao dịch' },
                    { to: '/gia-su/ho-so', label: 'Hồ sơ' },
                    { to: '/gia-su/xac-minh', label: 'Xác minh OCR' },
                    { to: '/danh-gia', label: 'Uy tín' },
                    { to: '/khieu-nai', label: 'Khiếu nại' },
                  ];

            const mobileTabs =
              shell === 'parent'
                ? [
                    { to: '/phu-huynh/bai-dang', label: 'Bài đăng', icon: BookOpen },
                    { to: '/phu-huynh/dang-bai', label: 'Đăng bài', icon: PlusCircle },
                    { to: '/thong-bao', label: 'Thông báo', icon: Bell },
                    { to: '/danh-gia', label: 'Đánh giá', icon: Star },
                    { to: '/cai-dat', label: 'Tài khoản', icon: Settings },
                  ]
                : [
                    { to: '/lop-hoc', label: 'Tìm lớp', icon: Search },
                    { to: '/gia-su/lop-cua-toi', label: 'Lớp tôi', icon: BookOpen },
                    { to: '/gia-su/giao-dich', label: 'Giao dịch', icon: CreditCard },
                    { to: '/gia-su/ho-so', label: 'Hồ sơ', icon: User },
                    { to: '/thong-bao', label: 'Thông báo', icon: Bell },
                  ];

            return (
              <>
                <main
                  ref={mainRef}
                  className={`flex-1 pt-[70px] ${showMobileTabs ? 'pb-16 md:pb-0' : ''}`}
                >
                  {isAdminShell ? (
                    <div className="bg-[#F6F8F7]">
                      <div className="mx-auto flex min-h-[calc(100vh-70px)] max-w-[1440px]">
                        <aside className="hidden w-[250px] shrink-0 border-r border-[#D8DFDC] bg-white lg:block">
                          <div className="border-b border-[#D8DFDC] px-4 py-3.5">
                            <p className="text-[12px] font-bold uppercase tracking-wider text-[#C84B28]">
                              Cổng Nhân viên hệ thống
                            </p>
                            <p className="mt-0.5 truncate text-[13px] font-semibold text-[#0F241D]">
                              {currentAccount?.fullName || 'Quản trị viên TikTeach'}
                            </p>
                          </div>
                          <nav aria-label="Điều hướng nhân viên hệ thống" className="flex flex-col gap-1 p-3">
                            {adminItems.map((item) => {
                              const Icon = item.icon;
                              const active = currentPath === item.to;
                              return (
                                <a
                                  key={item.to}
                                  href={item.to}
                                  aria-current={active ? 'page' : undefined}
                                  onClick={(e) => {
                                    e.preventDefault();
                                    navigate(item.to);
                                  }}
                                  className={`flex min-h-[42px] items-center gap-3 rounded-lg px-3.5 text-[14px] font-semibold transition-colors ${
                                    active
                                      ? 'bg-[#0F241D] text-white shadow-xs'
                                      : 'text-[#0F241D] hover:bg-[#ECEFED]'
                                  }`}
                                >
                                  <Icon
                                    className={`h-4 w-4 shrink-0 ${
                                      active ? 'text-[#E0633C]' : 'text-[#1B5E4A]'
                                    }`}
                                    aria-hidden="true"
                                  />
                                  <span className="truncate">{item.label}</span>
                                </a>
                              );
                            })}
                          </nav>
                        </aside>

                        <div className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8">
                          {/* Mobile / Tablet Staff Nav Strip */}
                          <nav
                            aria-label="Điều hướng nhanh nhân viên"
                            className="mb-4 flex gap-2 overflow-x-auto border-b border-[#D8DFDC] pb-3 lg:hidden"
                          >
                            {adminItems.map((item) => {
                              const active = currentPath === item.to;
                              return (
                                <a
                                  key={item.to}
                                  href={item.to}
                                  onClick={(e) => {
                                    e.preventDefault();
                                    navigate(item.to);
                                  }}
                                  className={`shrink-0 whitespace-nowrap rounded-lg px-3 py-2 text-[13px] font-semibold ${
                                    active
                                      ? 'bg-[#0F241D] text-white'
                                      : 'border border-[#D8DFDC] bg-white text-[#0F241D]'
                                  }`}
                                >
                                  {item.label}
                                </a>
                              );
                            })}
                          </nav>

                          <Breadcrumbs
                            items={
                              breadcrumbs || [
                                { label: 'Quản trị', to: '/quan-tri' },
                                { label: pageTitle || 'Bảng điều khiển' },
                              ]
                            }
                          />
                          {children}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <>
                      {showRoleBar && (
                        <div className="border-b border-[#D8DFDC] bg-[#F6F8F7]">
                          <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-4 px-4 py-2 sm:px-6">
                            <span className="hidden shrink-0 text-[12px] font-bold uppercase tracking-wider text-[#C84B28] sm:inline">
                              {shell === 'parent' ? 'Không gian Phụ huynh' : 'Không gian Gia sư'}
                            </span>
                            <nav
                              aria-label={
                                shell === 'parent' ? 'Điều hướng phụ huynh' : 'Điều hướng gia sư'
                              }
                              className="flex flex-1 items-center gap-2 overflow-x-auto"
                            >
                              {roleNavLinks.map((item) => {
                                const active =
                                  currentPath === item.to ||
                                  (item.to !== '/' && currentPath.startsWith(`${item.to}/`));
                                return (
                                  <a
                                    key={item.to}
                                    href={item.to}
                                    aria-current={active ? 'page' : undefined}
                                    onClick={(e) => {
                                      e.preventDefault();
                                      navigate(item.to);
                                    }}
                                    className={`shrink-0 whitespace-nowrap rounded-lg px-3 py-1.5 text-[13px] font-semibold transition-colors ${
                                      active
                                        ? 'bg-[#0F241D] text-white'
                                        : 'text-[#51605A] hover:bg-white hover:text-[#0F241D]'
                                    }`}
                                  >
                                    {item.label}
                                  </a>
                                );
                              })}
                            </nav>
                          </div>
                        </div>
                      )}

                      {breadcrumbs && breadcrumbs.length >= 3 && (
                        <div className="mx-auto max-w-[1280px] px-4 pt-6 sm:px-6">
                          <Breadcrumbs items={breadcrumbs} />
                        </div>
                      )}

                      {children}
                    </>
                  )}
                </main>

                {showMobileTabs &&
                  typeof document !== 'undefined' &&
                  createPortal(
                    <nav
                      aria-label="Thanh điều hướng nhanh di động"
                      className="fixed bottom-0 left-0 right-0 z-20 flex border-t border-[#D8DFDC] bg-white shadow-[0_-6px_18px_rgba(15,36,29,0.06)] md:hidden"
                    >
                      {mobileTabs.map((tab) => {
                        const Icon = tab.icon;
                        const active = currentPath === tab.to;
                        return (
                          <a
                            key={tab.to}
                            href={tab.to}
                            aria-current={active ? 'page' : undefined}
                            onClick={(e) => {
                              e.preventDefault();
                              navigate(tab.to);
                            }}
                            className={`flex min-h-[54px] flex-1 flex-col items-center justify-center gap-0.5 px-1 text-[11px] font-semibold ${
                              active ? 'bg-[#FDF0EA]/75 text-[#0F241D]' : 'text-[#51605A]'
                            }`}
                          >
                            <Icon
                              className={`h-4 w-4 shrink-0 ${active ? 'text-[#C84B28]' : ''}`}
                              aria-hidden="true"
                            />
                            <span className="truncate">{tab.label}</span>
                          </a>
                        );
                      })}
                    </nav>,
                    document.body
                  )}
              </>
            );
          })()}

      {/* Minimalist 4-Column Footer (Section 3.6 DESIGN.md) */}
      <footer className="border-t-2 border-[#E0633C] bg-[#0F241D] text-white">
        <div className="mx-auto max-w-[1280px] px-4 py-14 sm:px-6">
          <div className="grid gap-10 md:grid-cols-12">
            {/* Col 1: Newsletter / Weekly Class Digest */}
            <div className="md:col-span-4">
              <p translate="no" className="font-display text-[30px] font-bold tracking-tight">
                TikTeach
              </p>
              <p className="tt-caption mt-3 text-[#BAC4C0]">
                Nhận danh sách lớp học mới tại Hà Nội được chọn lọc mỗi tuần qua email.
              </p>
              <form onSubmit={handleNewsletter} noValidate className="mt-5">
                <label htmlFor="editorial-newsletter" className="sr-only">
                  Email nhận bản tin lớp mới
                </label>
                <div className="flex items-center border-b border-white/35 pb-1.5 focus-within:border-[#E0633C]">
                  <input
                    id="editorial-newsletter"
                    type="email"
                    value={newsletterEmail}
                    onChange={(e) => {
                      setNewsletterEmail(e.target.value);
                      if (newsletterMsg) setNewsletterMsg('');
                    }}
                    placeholder="Email của bạn..."
                    className="min-h-[38px] flex-1 bg-transparent text-[15px] text-white placeholder:text-[#BAC4C0]/75 focus:outline-none"
                  />
                  <button
                    type="submit"
                    aria-label="Đăng ký nhận bản tin"
                    className="tt-press inline-flex h-9 w-9 items-center justify-center rounded-md text-[#E0633C] hover:bg-white/10"
                  >
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
                {newsletterMsg && (
                  <p role="status" className="mt-2 text-[13px] font-medium text-[#E0633C]">
                    {newsletterMsg}
                  </p>
                )}
              </form>
            </div>

            {/* Col 2: Hỗ trợ Phụ huynh & Gia sư */}
            <div className="md:col-span-3">
              <h2 className="font-sans text-[14px] font-bold text-white">Hỗ trợ Phụ huynh &amp; Gia sư</h2>
              <ul className="mt-4 space-y-2.5 text-[14px] text-[#BAC4C0]">
                <li>
                  <a
                    href="/phu-huynh/dang-bai"
                    onClick={(e) => {
                      e.preventDefault();
                      navigate('/phu-huynh/dang-bai');
                    }}
                    className="hover:text-white"
                  >
                    Đăng nhu cầu tìm gia sư
                  </a>
                </li>
                <li>
                  <a
                    href="/gia-su/xac-minh"
                    onClick={(e) => {
                      e.preventDefault();
                      navigate('/gia-su/xac-minh');
                    }}
                    className="hover:text-white"
                  >
                    Hướng dẫn xác minh CCCD OCR
                  </a>
                </li>
                <li>
                  <a
                    href="/khieu-nai"
                    onClick={(e) => {
                      e.preventDefault();
                      navigate('/khieu-nai');
                    }}
                    className="hover:text-white"
                  >
                    Khiếu nại &amp; bảo vệ 14 ngày
                  </a>
                </li>
                <li>
                  <a
                    href="/danh-gia"
                    onClick={(e) => {
                      e.preventDefault();
                      navigate('/danh-gia');
                    }}
                    className="hover:text-white"
                  >
                    Đánh giá &amp; điểm uy tín
                  </a>
                </li>
              </ul>
            </div>

            {/* Col 3: Văn phòng & Cổng nghiệp vụ */}
            <div className="md:col-span-3">
              <h2 className="font-sans text-[14px] font-bold text-white">Văn phòng &amp; Nghiệp vụ</h2>
              <ul className="mt-4 space-y-2.5 text-[14px] text-[#BAC4C0]">
                <li>
                  <a
                    href="/van-phong"
                    onClick={(e) => {
                      e.preventDefault();
                      navigate('/van-phong');
                    }}
                    className="hover:text-white"
                  >
                    Văn phòng 118 Xuân Thủy, Cầu Giấy
                  </a>
                </li>
                <li>
                  <a
                    href="/phu-huynh/bai-dang"
                    onClick={(e) => {
                      e.preventDefault();
                      navigate('/phu-huynh/bai-dang');
                    }}
                    className="hover:text-white"
                  >
                    Cổng Quản lý Phụ huynh
                  </a>
                </li>
                <li>
                  <a
                    href="/gia-su/lop-cua-toi"
                    onClick={(e) => {
                      e.preventDefault();
                      navigate('/gia-su/lop-cua-toi');
                    }}
                    className="hover:text-white"
                  >
                    Cổng Nhận lớp Gia sư
                  </a>
                </li>
                <li>
                  <a
                    href="/dang-nhap"
                    onClick={(e) => {
                      e.preventDefault();
                      navigate('/dang-nhap');
                    }}
                    className="hover:text-white"
                  >
                    {state.currentRole === 'guest' ? 'Đăng nhập tài khoản' : 'Chuyển tài khoản'}
                  </a>
                </li>
              </ul>
            </div>

            {/* Col 4: Phiên bản giao diện & Pháp lý */}
            <div className="md:col-span-2">
              <h2 className="font-sans text-[14px] font-bold text-white">Hệ thống</h2>
              <ul className="mt-4 space-y-2.5 text-[14px] text-[#BAC4C0]">
                <li>
                  <a
                    href="/lop-hoc"
                    onClick={(e) => {
                      e.preventDefault();
                      navigate('/lop-hoc');
                    }}
                    className="hover:text-white"
                  >
                    Tìm lớp đang tuyển
                  </a>
                </li>
                <li>
                  <a
                    href="/thong-bao"
                    onClick={(e) => {
                      e.preventDefault();
                      navigate('/thong-bao');
                    }}
                    className="hover:text-white"
                  >
                    Trung tâm thông báo
                  </a>
                </li>
                <li>
                  <a
                    href={state.currentRole === 'admin' ? '/quan-tri' : '/nhan-vien/dang-nhap'}
                    onClick={(e) => {
                      e.preventDefault();
                      navigate(state.currentRole === 'admin' ? '/quan-tri' : '/nhan-vien/dang-nhap');
                    }}
                    className="hover:text-white"
                  >
                    Cổng Nhân viên hệ thống
                  </a>
                </li>
                <li>
                  <a
                    href="/bao-tri"
                    onClick={(e) => {
                      e.preventDefault();
                      navigate('/bao-tri');
                    }}
                    className="hover:text-white"
                  >
                    Trạng thái hệ thống
                  </a>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-white/15 pt-6 text-[13px] text-[#BAC4C0]">
            <span>© 2026 TikTeach. Nền tảng Kết nối Gia sư &amp; Quản lý Lớp học Minh bạch.</span>
            <span className="font-mono-tabular">Hà Nội, TikTeach 2026</span>
          </div>
        </div>
      </footer>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * ED-01 · TRANG CHỦ ẤN PHẨM BIÊN TẬP (DESIGN.md Section 3.1)
 * ========================================================================== */
const LIFECYCLE_STAGES = [
  {
    num: '01',
    title: 'Đối chiếu CCCD OCR & Hồ sơ chuẩn',
    summary: 'Tự động trích xuất thông tin căn cước 2 mặt, kiểm tra chéo ngành học và khung giờ trước khi cho phép nhận lớp.',
    guarantee: '100% gia sư xác minh danh tính trước khi ứng tuyển',
    metric: '24 giờ duyệt',
    img: IMAGE_ASSETS.ocrGuide,
    alt: 'Hướng dẫn đặt căn cước công dân đối chiếu OCR',
    ctaLabel: 'Xem quy trình xác minh OCR',
    ctaTo: '/gia-su/xac-minh',
  },
  {
    num: '02',
    title: 'Xếp hạng phù hợp & Chọn tối đa 3 gia sư',
    summary: 'Hệ thống chấm điểm mức độ khớp môn học, khu vực, lịch rảnh và uy tín thực tế để phụ huynh sắp xếp thứ tự ưu tiên 1, 2, 3.',
    guarantee: 'Khóa chốt duy nhất 1 gia sư nhận lớp, không trùng lịch',
    metric: '1 đến 2 ngày ghép lớp',
    img: IMAGE_ASSETS.tutorAvatar,
    alt: 'Chân dung gia sư tại Hà Nội',
    ctaLabel: 'Xem hồ sơ gia sư',
    ctaTo: '/gia-su/tutor-1',
  },
  {
    num: '03',
    title: 'Giữ kín SĐT & Thanh toán phí nhận lớp',
    summary: 'Số điện thoại phụ huynh được ẩn hoàn toàn trên bài đăng công khai, chỉ mở khóa khi gia sư được chọn hoàn tất phí nhận lớp.',
    guarantee: 'Bảo vệ riêng tư tuyệt đối, không phát sinh trung gian ngoài luồng',
    metric: 'Minh bạch biên lai',
    img: IMAGE_ASSETS.onlineTutor,
    alt: 'Gia sư trao đổi giáo án trực tuyến sau khi mở thông tin lớp',
    ctaLabel: 'Xem danh sách lớp học',
    ctaTo: '/lop-hoc',
  },
  {
    num: '04',
    title: 'Dạy thử 14 ngày & Xác nhận độc lập 2 phía',
    summary: 'Ghi nhật ký từng buổi dạy thử, nhắc mốc kiểm tra 14 ngày và để phụ huynh cùng gia sư xác nhận độc lập kết quả dạy chính thức.',
    guarantee: 'Có cơ chế hoàn phí và giải quyết khiếu nại dựa trên nhật ký đối chứng',
    metric: '14 ngày bảo vệ',
    img: IMAGE_ASSETS.emptyNotebook,
    alt: 'Sổ tay ghi chép nhật ký buổi dạy thử',
    ctaLabel: 'Xem nhật ký dạy thử',
    ctaTo: '/phu-huynh/lop/cls-5/day-thu',
  },
];

const MARQUEE_ITEMS = [
  { subject: 'Toán THPT', district: 'Cầu Giấy', fee: '280.000 đ' },
  { subject: 'Tiếng Anh IELTS', district: 'Đống Đa', fee: '320.000 đ' },
  { subject: 'Vật lý Luyện thi', district: 'Ba Đình', fee: '260.000 đ' },
  { subject: 'Ngữ văn THCS', district: 'Hoàn Kiếm', fee: '240.000 đ' },
  { subject: 'Hóa học Lớp 12', district: 'Hai Bà Trưng', fee: '300.000 đ' },
  { subject: 'Toán Tư duy Tiểu học', district: 'Thanh Xuân', fee: '220.000 đ' },
];

export const EditorialHomePage: React.FC = () => {
  const { state, navigate, shortlistedClassIds, toggleShortlistClass, viewSimMode } = useTikTeach();
  const pageRef = useRef<HTMLDivElement>(null);
  const stagePanelRef = useRef<HTMLDivElement>(null);
  const trialLogPanelRef = useRef<HTMLDivElement>(null);
  const [activeStageIdx, setActiveStageIdx] = useState(0);
  const [activeLogIdx, setActiveLogIdx] = useState(0);
  const isHomeLoading = usePerceivedLoading([], 220) || viewSimMode === 'loading';

  useHeroChoreography(pageRef, []);
  useScrollChoreography(pageRef, [isHomeLoading]);

  const featuredClasses = useMemo(() => {
    return state.classes
      .filter((c) => c.moderationStatus === 'Đã duyệt' && c.status !== 'Đã hủy')
      .slice(0, 3);
  }, [state.classes]);

  const completedTrialLogs = useMemo(() => {
    return state.trialLogs.filter((l) => l.completed).slice(0, 3);
  }, [state.trialLogs]);

  const spotlightClass = featuredClasses[0] || state.classes[0];
  const featuredTutor = state.tutors[0];
  const activeStage = LIFECYCLE_STAGES[activeStageIdx];
  const activeTrialLog = completedTrialLogs[activeLogIdx] || completedTrialLogs[0];

  const handleStageSelect = (idx: number) => {
    if (idx === activeStageIdx) return;
    setActiveStageIdx(idx);
    animatePanelSwap(stagePanelRef.current);
  };

  return (
    <div ref={pageRef} className="bg-white text-[#0F241D]">
      {/* Section 1: Architectural Editorial Hero & Floating Class Spotlight */}
      <section
        data-gsap="hero-section"
        className="tt-editorial-grid-bg relative overflow-hidden border-b border-[#D8DFDC] bg-gradient-to-br from-[#E8F2EE] via-[#F6F8F7] to-[#FDF0EA]"
      >
        <div className="mx-auto max-w-[1280px] px-4 py-12 sm:px-6 lg:py-18">
          <div className="grid items-center gap-10 lg:grid-cols-12">
            <div data-gsap="hero-scroll-text" className="lg:col-span-7">
              <h1 className="text-[42px] font-extrabold leading-[1.06] tracking-tight text-[#0F241D] sm:text-[58px]">
                <span data-gsap="hero-title" data-gsap-split="words" className="block">
                  Kết nối gia sư{' '}
                  <span className="font-display italic font-normal text-[#C84B28]">xứng tầm</span>,
                </span>
                <span data-gsap="hero-title" data-gsap-split="words" className="block">
                  quản lý lớp học minh bạch.
                </span>
              </h1>

              <div data-gsap="hero-cta" className="mt-8 flex flex-wrap items-center gap-4">
                {state.currentRole !== 'guest' && (
                  <a
                    href={
                      state.currentRole === 'parent'
                        ? '/phu-huynh/bai-dang'
                        : state.currentRole === 'tutor'
                        ? '/gia-su/lop-cua-toi'
                        : '/quan-tri'
                    }
                    onClick={(e) => {
                      e.preventDefault();
                      navigate(
                        state.currentRole === 'parent'
                          ? '/phu-huynh/bai-dang'
                          : state.currentRole === 'tutor'
                          ? '/gia-su/lop-cua-toi'
                          : '/quan-tri'
                      );
                    }}
                    className="group tt-press inline-flex min-h-[48px] items-center gap-2 rounded-lg bg-[#C84B28] px-6 text-[15px] font-semibold text-white shadow-sm hover:bg-[#A33A1C]"
                  >
                    <span>Vào bảng điều khiển</span>
                    <ArrowRight
                      className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </a>
                )}
                <a
                  href="/lop-hoc"
                  data-gsap="magnetic"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('/lop-hoc');
                  }}
                  className="group tt-press inline-flex min-h-[48px] items-center gap-2 rounded-lg bg-[#0F241D] px-7 text-[15px] font-semibold text-white shadow-sm hover:bg-[#1B5E4A]"
                >
                  <span>Khám phá lớp đang tuyển</span>
                  <ArrowRight
                    className="h-4 w-4 text-[#E0633C] transition-transform group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </a>
                <a
                  href="/phu-huynh/dang-bai"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('/phu-huynh/dang-bai');
                  }}
                  className="inline-flex min-h-[44px] items-center border-b-2 border-[#C84B28] pb-0.5 text-[15px] font-semibold text-[#0F241D] hover:text-[#C84B28]"
                >
                  Đăng nhu cầu tìm gia sư
                </a>
                {state.currentRole === 'guest' && (
                  <a
                    href="/dang-ky"
                    onClick={(e) => {
                      e.preventDefault();
                      navigate('/dang-ky');
                    }}
                    className="inline-flex min-h-[44px] items-center border-b-2 border-[#1B5E4A] pb-0.5 text-[15px] font-semibold text-[#1B5E4A] hover:text-[#0F241D]"
                  >
                    Tạo tài khoản ngay
                  </a>
                )}
              </div>

              {/* 3-Column Editorial Metrics Index Strip with GSAP Count-Up */}
              <div
                data-gsap="hero-meta"
                className="mt-9 grid grid-cols-3 gap-4 border-t border-[#D8DFDC] pt-6 sm:gap-6"
              >
                <div>
                  <p
                    data-gsap="counter"
                    data-count-target="24"
                    data-count-suffix="h"
                    className="font-mono-tabular text-[26px] font-bold leading-none text-[#0F241D] sm:text-[32px]"
                  >
                    24h
                  </p>
                  <p className="mt-1.5 text-[13px] font-medium text-[#51605A]">
                    Thời hạn duyệt bài đăng
                  </p>
                </div>
                <div className="border-l border-[#D8DFDC] pl-4 sm:pl-6">
                  <p
                    data-gsap="counter"
                    data-count-target="14"
                    data-count-suffix=" ngày"
                    className="font-mono-tabular text-[26px] font-bold leading-none text-[#C84B28] sm:text-[32px]"
                  >
                    14 ngày
                  </p>
                  <p className="mt-1.5 text-[13px] font-medium text-[#51605A]">
                    Bảo vệ dạy thử 2 phía
                  </p>
                </div>
                <div className="border-l border-[#D8DFDC] pl-4 sm:pl-6">
                  <p
                    data-gsap="counter"
                    data-count-target="100"
                    data-count-suffix="%"
                    className="font-mono-tabular text-[26px] font-bold leading-none text-[#235699] sm:text-[32px]"
                  >
                    100%
                  </p>
                  <p className="mt-1.5 text-[13px] font-medium text-[#51605A]">
                    Gia sư xác minh CCCD OCR
                  </p>
                </div>
              </div>
            </div>

            {/* Right: 3:4 Editorial Portrait + Floating Live Dossier Card */}
            <div data-gsap="hero-scroll-media" className="relative lg:col-span-5">
              <div
                data-gsap="hero-media"
                className="tt-surface-elevated relative overflow-hidden"
              >
                <div className="flex items-center justify-center overflow-hidden bg-gradient-to-br from-[#F6F8F7] via-white to-[#FDF0EA]/70 px-6 py-6">
                  {spotlightClass ? (
                    (() => {
                      const spotlightCover = getClassCoverImage(
                        spotlightClass.subject,
                        spotlightClass.grade
                      );
                      return (
                        <ResilientImage
                          src={spotlightCover.src}
                          alt={spotlightCover.alt}
                          width={480}
                          height={640}
                          className="h-[300px] w-auto rounded-md object-contain drop-shadow-[0_14px_26px_rgba(15,36,29,0.18)] sm:h-[372px]"
                        />
                      );
                    })()
                  ) : (
                    <ResilientImage
                      src={IMAGE_ASSETS.parentStudent}
                      alt="Phụ huynh và học sinh học tập cùng gia sư tại Hà Nội"
                      width={640}
                      height={800}
                      className="h-[340px] w-full object-cover sm:h-[420px]"
                    />
                  )}
                </div>
                {isHomeLoading ? (
                  <div className="flex items-center justify-between gap-4 border-t border-[#D8DFDC] bg-[#F6F8F7] px-5 py-4">
                    <div className="space-y-1.5">
                      <div className="tt-editorial-skeleton h-3 w-24 rounded" />
                      <div className="tt-editorial-skeleton h-5 w-48 rounded" />
                    </div>
                    <div className="tt-editorial-skeleton h-5 w-24 rounded" />
                  </div>
                ) : (
                  spotlightClass && (
                    <div className="flex items-center justify-between gap-4 border-t border-[#D8DFDC] bg-[#F6F8F7] px-5 py-4">
                      <div className="min-w-0">
                        <p className="tt-caption text-[13px] text-[#C84B28]">Tiêu điểm tuần này</p>
                        <a
                          href={`/lop-hoc/${spotlightClass.id}`}
                          onClick={(e) => {
                            e.preventDefault();
                            navigate(`/lop-hoc/${spotlightClass.id}`);
                          }}
                          className="font-display block truncate text-[18px] font-bold text-[#0F241D] hover:text-[#1B5E4A]"
                        >
                          {spotlightClass.subject} {spotlightClass.grade} ({spotlightClass.district})
                        </a>
                      </div>
                      <span className="font-mono-tabular shrink-0 text-[16px] font-bold text-[#0F241D]">
                        {formatVnd(spotlightClass.feePerSession)}
                      </span>
                    </div>
                  )
                )}
              </div>

              {/* Ambient Floating Editorial Verification Tag (Desktop only, scrubbed scroll + float) */}
              {spotlightClass && (
                <div
                  data-gsap="hero-float-scroll"
                  className="hidden sm:block lg:absolute lg:-left-8 lg:top-6 lg:w-[232px]"
                >
                  <div
                    data-gsap="hero-float"
                    className="rounded-xl border border-[#D8DFDC] bg-white/95 p-3.5 shadow-[0_12px_28px_rgba(15,36,29,0.12)]"
                  >
                    <div className="flex items-center justify-between text-[12px]">
                      <span className="font-mono-tabular font-bold text-[#1B5E4A]">
                        {spotlightClass.code}
                      </span>
                      <span className="flex items-center gap-1 font-semibold text-[#235699]">
                        <Lock className="h-3 w-3" aria-hidden="true" />
                        <span>Ẩn SĐT</span>
                      </span>
                    </div>
                    <p className="mt-1.5 text-[13px] font-semibold text-[#0F241D]">
                      {spotlightClass.scheduleText}
                    </p>
                    <p className="tt-caption mt-0.5 text-[12px] text-[#51605A]">
                      Ưu tiên chọn tối đa 3 gia sư xác minh OCR
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Seamless GSAP Editorial Marquee Strip */}
      <div
        aria-label="Các lớp và quận trọng điểm tại Hà Nội"
        className="overflow-hidden border-b border-[#D8DFDC] bg-[#0F241D] py-3.5 text-white"
      >
        <div data-gsap="marquee-track" className="flex w-max items-center gap-10 pr-10">
          {[...MARQUEE_ITEMS, ...MARQUEE_ITEMS].map((item, idx) => (
            <div key={idx} className="flex items-center gap-3.5 whitespace-nowrap text-[14px]">
              <span className="font-display italic text-[16px] text-[#E0633C]">{item.subject}</span>
              <span className="font-medium text-white">{item.district}</span>
              <span className="font-mono-tabular text-[13px] text-[#BAC4C0]">{item.fee}/buổi</span>
            </div>
          ))}
        </div>
      </div>

      {/* Section 2: Featured Class Collection Grid (3-Column Editorial Bento) */}
      <section className="mx-auto max-w-[1280px] px-4 py-16 sm:px-6">
        <div data-gsap="reveal-up" className="flex flex-wrap items-end justify-between gap-4 pb-5">
          <div>
            <h2 className="tt-section-heading text-[#0F241D]">
              Lớp học đang tuyển gia sư
            </h2>
          </div>
          <a
            href="/lop-hoc"
            onClick={(e) => {
              e.preventDefault();
              navigate('/lop-hoc');
            }}
            className="inline-flex items-center gap-1.5 border-b border-[#0F241D] pb-0.5 text-[14px] font-semibold text-[#0F241D] hover:border-[#C84B28] hover:text-[#C84B28]"
          >
            <span>Xem toàn bộ danh mục</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </a>
        </div>
        <div data-gsap="line-draw" className="h-px w-full bg-[#D8DFDC]" />

        {isHomeLoading ? (
          <div className="mt-8">
            <EditorialClassGridSkeleton count={3} columns={3} />
          </div>
        ) : (
          <div data-gsap="stagger-group" className="mt-8 grid gap-6 md:grid-cols-3">
            {featuredClasses.map((cls, idx) => {
              const saved = shortlistedClassIds.includes(cls.id);
              const appCount = state.applications.filter((a) => a.classId === cls.id).length;
              const cover = getClassCoverImage(cls.subject, cls.grade);

              return (
                <article
                  key={cls.id}
                  data-gsap="stagger-item"
                  className="tt-surface-card group flex flex-col overflow-hidden"
                >
                  <div data-gsap="tilt-card" className="flex flex-1 flex-col">
                  <a
                    href={`/lop-hoc/${cls.id}`}
                    onClick={(e) => {
                      e.preventDefault();
                      navigate(`/lop-hoc/${cls.id}`);
                    }}
                    className="relative block overflow-hidden border-b border-[#D8DFDC] bg-[#F6F8F7]"
                  >
                    <div data-gsap="card-curtain" className="overflow-hidden">
                      <div
                        data-gsap="card-parallax-img"
                        className="flex h-64 items-center justify-center px-6 py-4"
                      >
                        <ResilientImage
                          src={cover.src}
                          alt={cover.alt}
                          width={360}
                          height={480}
                          lazy
                          className="max-h-full w-auto rounded-[4px] object-contain drop-shadow-[0_10px_18px_rgba(15,36,29,0.16)] transition-transform duration-500 group-hover:scale-[1.03]"
                        />
                      </div>
                    </div>
                    <div className="flex items-center justify-between border-t border-[#D8DFDC] bg-white px-4 py-2 text-[12px] text-[#51605A]">
                      <span className="font-mono-tabular font-semibold text-[#0F241D]">
                        <span className="tt-step-num mr-1.5 text-[#C84B28]">0{idx + 1}</span>
                        {cls.code}
                      </span>
                      <span>
                        {cls.mode}, {appCount} ứng viên
                      </span>
                    </div>
                  </a>

                  <div className="flex flex-1 flex-col justify-between p-5">
                    <div>
                      <div className="flex items-baseline justify-between gap-3">
                        <a
                          href={`/lop-hoc/${cls.id}`}
                          onClick={(e) => {
                            e.preventDefault();
                            navigate(`/lop-hoc/${cls.id}`);
                          }}
                          className="font-display text-[19px] font-bold leading-snug text-[#0F241D] hover:text-[#1B5E4A]"
                        >
                          {cls.subject} {cls.grade}
                        </a>
                        <span className="font-mono-tabular shrink-0 text-[15px] font-bold text-[#C84B28]">
                          {formatVnd(cls.feePerSession)}
                        </span>
                      </div>
                      <p className="mt-1.5 text-[14px] text-[#51605A]">
                        {cls.district}, {cls.scheduleText}
                      </p>
                    </div>

                    <div className="mt-5 flex items-center justify-between gap-3 border-t border-[#D8DFDC] pt-4">
                      <button
                        type="button"
                        onClick={() => toggleShortlistClass(cls.id, !saved)}
                        className={`tt-press inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-3.5 text-[13px] font-semibold ${
                          saved
                            ? 'border-[#235699] bg-[#EBF2FB] text-[#235699]'
                            : 'border-[#D8DFDC] bg-white text-[#0F241D] hover:border-[#0F241D] hover:bg-[#ECEFED]'
                        }`}
                      >
                        {saved ? (
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        <span>{saved ? 'Đã lưu' : 'Lưu chọn nhanh'}</span>
                      </button>
                      <a
                        href={`/lop-hoc/${cls.id}`}
                        onClick={(e) => {
                          e.preventDefault();
                          navigate(`/lop-hoc/${cls.id}`);
                        }}
                        className="text-[13px] font-semibold text-[#1B5E4A] underline underline-offset-4 hover:text-[#C84B28]"
                      >
                        Xem hồ sơ lớp
                      </a>
                    </div>
                  </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Section 2.2: 3-Block Role Band (Phụ huynh | Học tại nhà | Gia sư) */}
      <section className="border-t border-[#D8DFDC] bg-white py-12">
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6">
          <div data-gsap="reveal-up" className="grid gap-0 overflow-hidden rounded-xl border border-[#D8DFDC] shadow-[var(--shadow-surface)] lg:grid-cols-3">
            {/* Block 1: Phụ huynh */}
            <div className="flex flex-col justify-between border-b border-[#D8DFDC] bg-white p-8 lg:border-b-0 lg:border-r">
              <div>
                <p className="tt-kicker text-[#C84B28]">Dành cho phụ huynh</p>
                <h3 className="font-display mt-3 text-[25px] font-bold leading-tight text-[#0F241D]">
                  Đăng nhu cầu trong 3 bước, chọn gia sư có lý do rõ ràng
                </h3>
                <p className="mt-4 text-[15px] text-[#51605A]">
                  Bài đăng được duyệt trong 24 giờ. Khi có ứng viên, hệ thống hiển thị điểm phù hợp kèm các tiêu chí cụ thể để gia đình yên tâm lựa chọn.
                </p>
              </div>
              <div className="mt-7 flex flex-wrap gap-3">
                <a
                  href="/phu-huynh/dang-bai"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('/phu-huynh/dang-bai');
                  }}
                  className="tt-press inline-flex min-h-[44px] items-center rounded-lg bg-[#0F241D] px-5 text-[14px] font-semibold text-white hover:bg-[#1B5E4A]"
                >
                  Đăng nhu cầu tìm gia sư
                </a>
                <a
                  href="/dang-ky?vaiTro=parent"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('/dang-ky?vaiTro=parent');
                  }}
                  className="inline-flex min-h-[44px] items-center rounded-lg border border-[#D8DFDC] px-4 text-[14px] font-semibold text-[#0F241D] hover:bg-[#F6F8F7]"
                >
                  Tài khoản Phụ huynh
                </a>
              </div>
            </div>

            {/* Block 2: Editorial Home Learning Photo */}
            <div className="border-b border-[#D8DFDC] bg-[#FDF0EA] lg:border-b-0 lg:border-r">
              <ResilientImage
                src={IMAGE_ASSETS.parentStudent}
                alt="Phụ huynh và học sinh cùng học bài tại nhà ở Hà Nội"
                width={640}
                height={800}
                lazy
                className="h-full max-h-[420px] w-full rounded-none object-cover"
              />
            </div>

            {/* Block 3: Gia sư & Bìa giáo trình */}
            <div className="flex flex-col justify-between bg-[#0F241D] p-8 text-white">
              <div>
                <p className="tt-kicker text-[#E0633C]">Dành cho gia sư</p>
                <h3 className="font-display mt-3 text-[25px] font-bold leading-tight">
                  Tìm lớp phù hợp, rõ mức phí và quyền lợi hoàn phí
                </h3>
                <div className="mt-5 grid grid-cols-3 gap-2.5 overflow-hidden rounded-lg border border-white/15 bg-[#0E1F19] p-3">
                  {[
                    getClassCoverImage('Toán', 'Lớp 12'),
                    getClassCoverImage('Tiếng Anh', 'Lớp 12'),
                    getClassCoverImage('Ngữ văn', 'Lớp 12'),
                  ].map((item) => (
                    <ResilientImage
                      key={item.src}
                      src={item.src}
                      alt={item.alt}
                      width={180}
                      height={240}
                      lazy
                      className="h-28 w-full rounded bg-white/5 object-contain p-0.5"
                    />
                  ))}
                </div>
              </div>
              <div className="mt-6 flex flex-wrap gap-3">
                <a
                  href="/lop-hoc"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('/lop-hoc');
                  }}
                  className="tt-press inline-flex min-h-[44px] items-center rounded-lg bg-[#E0633C] px-5 text-[14px] font-bold text-[#0F241D] hover:bg-[#f0764f]"
                >
                  Xem lớp đang tuyển
                </a>
                <a
                  href="/dang-ky?vaiTro=tutor"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('/dang-ky?vaiTro=tutor');
                  }}
                  className="inline-flex min-h-[44px] items-center rounded-lg border border-white/25 px-4 text-[14px] font-semibold text-white hover:bg-white/10"
                >
                  Đăng ký Gia sư
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 2.5: Interactive 4-Stage Transparent Lifecycle (GSAP Panel Swap + Stagger) */}
      <section className="border-t border-[#D8DFDC] bg-[#F6F8F7] py-16">
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6">
          <div data-gsap="reveal-up" className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="tt-section-heading text-[#0F241D]">
                Hệ thống minh bạch và rõ ràng cho cả phụ huynh và gia sư
              </h2>
            </div>
          </div>

          <div className="mt-10 grid items-stretch gap-8 lg:grid-cols-12">
            {/* Stage Selector Rail */}
            <div data-gsap="stagger-group" className="space-y-3 lg:col-span-6">
              {LIFECYCLE_STAGES.map((stage, idx) => {
                const isActive = idx === activeStageIdx;
                return (
                  <button
                    key={stage.num}
                    type="button"
                    data-gsap="stagger-item"
                    onClick={() => handleStageSelect(idx)}
                    aria-pressed={isActive}
                    className={`tt-press w-full rounded-xl border p-5 text-left transition-all ${
                      isActive
                        ? 'border-[#0F241D] bg-white shadow-[0_12px_28px_rgba(15,36,29,0.08)]'
                        : 'border-[#D8DFDC] bg-white/60 hover:border-[#AEB9B4] hover:bg-white'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-baseline gap-3.5">
                        <span
                          className={`tt-step-num text-[24px] leading-none ${
                            isActive ? 'text-[#C84B28]' : 'text-[#51605A]'
                          }`}
                        >
                          {stage.num}
                        </span>
                        <h3 className="font-display text-[19px] font-bold text-[#0F241D]">
                          {stage.title}
                        </h3>
                      </div>
                      <span className="font-mono-tabular shrink-0 text-[12px] font-semibold text-[#1B5E4A]">
                        {stage.metric}
                      </span>
                    </div>
                    <p className="mt-2 pl-9 text-[14px] leading-relaxed text-[#51605A]">
                      {stage.summary}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Active Stage Preview Card (GSAP animated swap) */}
            <div className="lg:col-span-6">
              <div
                ref={stagePanelRef}
                className="tt-surface-elevated flex h-full flex-col justify-between overflow-hidden"
              >
                <div className="relative overflow-hidden border-b border-[#D8DFDC] bg-[#ECEFED]">
                  <ResilientImage
                    src={activeStage.img}
                    alt={activeStage.alt}
                    width={720}
                    height={420}
                    className="h-64 w-full object-cover sm:h-72"
                  />
                  <div className="flex items-center justify-between border-t border-[#D8DFDC] bg-[#F6F8F7] px-5 py-2.5 text-[13px]">
                    <span className="font-mono-tabular font-semibold text-[#C84B28]">
                      Bước {activeStage.num} / 04
                    </span>
                    <span className="font-medium text-[#51605A]">{activeStage.metric}</span>
                  </div>
                </div>

                <div className="flex flex-1 flex-col justify-between p-6">
                  <div>
                    <div className="flex items-center gap-2 text-[13px] font-semibold text-[#235699]">
                      <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{activeStage.guarantee}</span>
                    </div>
                    <h3 className="font-display mt-3 text-[24px] font-bold text-[#0F241D]">
                      {activeStage.title}
                    </h3>
                    <p className="mt-2.5 text-[15px] leading-relaxed text-[#51605A]">
                      {activeStage.summary}
                    </p>
                  </div>

                  <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#D8DFDC] pt-4">
                    <a
                      href={activeStage.ctaTo}
                      onClick={(e) => {
                        e.preventDefault();
                        navigate(activeStage.ctaTo);
                      }}
                      className="tt-press inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#0F241D] px-5 text-[14px] font-semibold text-white hover:bg-[#1B5E4A]"
                    >
                      <span>{activeStage.ctaLabel}</span>
                      <ArrowRight className="h-4 w-4 text-[#E0633C]" aria-hidden="true" />
                    </a>
                    <span className="flex items-center gap-1.5 text-[13px] font-medium text-[#51605A]">
                      <Layers className="h-4 w-4 text-[#C84B28]" aria-hidden="true" />
                      <span>Quy trình minh bạch</span>
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 3: Văn phòng & Trung tâm Vận hành Hà Nội (Parallax + Reveal) */}
      <section className="border-y border-[#D8DFDC] bg-white py-16">
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6">
          <div className="grid items-center gap-10 lg:grid-cols-12">
            <div className="overflow-hidden rounded-xl border border-[#D8DFDC] bg-[#ECEFED] shadow-[var(--shadow-surface)] lg:col-span-7">
              <div data-gsap="parallax-img">
                <ResilientImage
                  src={IMAGE_ASSETS.operationsTeam}
                  alt="Không gian làm việc của đội ngũ kiểm duyệt và hỗ trợ TikTeach tại Hà Nội"
                  width={960}
                  height={540}
                  lazy
                  className="h-[300px] w-full object-cover sm:h-[380px]"
                />
              </div>
            </div>

            <div data-gsap="reveal-up" className="lg:col-span-5">
              <h2 className="font-display text-[30px] font-bold leading-tight text-[#0F241D]">
                Văn phòng hỗ trợ tại Hà Nội
              </h2>

              <div className="mt-6 space-y-3 border-t border-[#D8DFDC] pt-5 text-[14px]">
                <p className="flex items-start gap-2.5 text-[#0F241D]">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#C84B28]" aria-hidden="true" />
                  <span>Tầng 5, 118 Xuân Thủy, Quận Cầu Giấy, Hà Nội</span>
                </p>
                <p className="flex items-center gap-2.5 text-[#0F241D]">
                  <Phone className="h-4 w-4 shrink-0 text-[#1B5E4A]" aria-hidden="true" />
                  <span className="font-mono-tabular font-semibold">024 7300 2026</span>
                </p>
                <p className="flex items-center gap-2.5 text-[#0F241D]">
                  <Mail className="h-4 w-4 shrink-0 text-[#1B5E4A]" aria-hidden="true" />
                  <span>hotro@tikteach.vn</span>
                </p>
              </div>

              <div className="mt-5 rounded-lg border border-[#D8DFDC] bg-[#F6F8F7] p-4">
                <p className="flex items-center gap-2 text-[13px] font-bold text-[#0F241D]">
                  <Clock className="h-4 w-4 text-[#C84B28]" aria-hidden="true" />
                  <span>Khung giờ tiếp nhận &amp; kiểm duyệt trực tiếp</span>
                </p>
                <dl className="mt-2.5 space-y-1.5 text-[14px]">
                  <div className="flex justify-between">
                    <dt className="font-normal text-[#51605A]">Thứ 2 đến Thứ 6</dt>
                    <dd className="font-mono-tabular font-semibold text-[#0F241D]">08:00 đến 20:00</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="font-normal text-[#51605A]">Thứ 7</dt>
                    <dd className="font-mono-tabular font-semibold text-[#0F241D]">08:30 đến 17:30</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="font-normal text-[#51605A]">Chủ nhật</dt>
                    <dd className="font-mono-tabular font-semibold text-[#0F241D]">09:00 đến 16:00</dd>
                  </div>
                </dl>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 4: Câu chuyện Xác minh */}
      <section className="mx-auto max-w-[1280px] px-4 py-16 sm:px-6">
        <div className="grid items-center gap-10 lg:grid-cols-12">
          <div data-gsap="reveal-up" className="overflow-hidden rounded-xl border border-[#D8DFDC] bg-[#ECEFED] shadow-[var(--shadow-surface)] lg:col-span-6">
            <div data-gsap="parallax-img">
              <ResilientImage
                src={IMAGE_ASSETS.ocrGuide}
                alt="Quy chuẩn đối chiếu căn cước công dân OCR trên TikTeach"
                width={800}
                height={560}
                lazy
                className="h-[320px] w-full object-cover sm:h-[380px]"
              />
            </div>
          </div>

          <div data-gsap="reveal-up" className="lg:col-span-6">
            <h2 className="tt-section-heading text-[#0F241D]">
              Xác minh danh tính gia sư rõ ràng, an toàn
            </h2>

            {featuredTutor && (
              <div className="tt-surface-secondary mt-6 flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
                <ResilientImage
                  src={featuredTutor.avatarUrl || IMAGE_ASSETS.tutorAvatar}
                  alt={featuredTutor.fullName}
                  width={120}
                  height={120}
                  lazy
                  className="h-24 w-24 shrink-0 rounded-lg border border-[#D8DFDC] object-cover"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-display text-[18px] font-bold text-[#0F241D]">
                      {featuredTutor.fullName}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-md border border-[#235699]/40 bg-[#EBF2FB] px-2 py-0.5 text-[12px] font-semibold text-[#235699]">
                      <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Đã xác minh OCR</span>
                    </span>
                  </div>
                  <p className="tt-caption mt-0.5 text-[#51605A]">
                    {featuredTutor.university}, {featuredTutor.major}, Uy tín{' '}
                    {featuredTutor.reputationScore}/100
                  </p>
                  <a
                    href={`/gia-su/${featuredTutor.id}`}
                    onClick={(e) => {
                      e.preventDefault();
                      navigate(`/gia-su/${featuredTutor.id}`);
                    }}
                    className="mt-2 inline-block text-[14px] font-semibold text-[#1B5E4A] underline underline-offset-4 hover:text-[#C84B28]"
                  >
                    Xem hồ sơ gia sư
                  </a>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Section 4.5: Real Parent Reviews & Interactive 14-Day Trial Log Showcase */}
      <section className="border-t border-[#D8DFDC] bg-white py-16">
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6">
          <div className="grid gap-10 lg:grid-cols-12 lg:items-start">
            {/* Parent Testimonials */}
            <div data-gsap="reveal-up" className="lg:col-span-6">
              <h2 className="font-display text-[30px] font-bold text-[#0F241D]">
                Đánh giá từ phụ huynh sau dạy thử
              </h2>

              <div className="mt-6 space-y-4">
                {state.reviews.slice(0, 2).map((rev) => (
                  <blockquote
                    key={rev.id}
                    className="tt-surface-secondary p-5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1 text-[#C84B28]" aria-label={`${rev.rating} trên 5 sao`}>
                        {Array.from({ length: rev.rating }).map((_, idx) => (
                          <Star key={idx} className="h-4 w-4 fill-[#C84B28]" aria-hidden="true" />
                        ))}
                      </div>
                      <span className="font-mono-tabular text-[12px] font-semibold text-[#1B5E4A]">
                        {rev.classTitle.replace(' — ', ', ')}
                      </span>
                    </div>
                    <p className="mt-3 flex gap-2 text-[15px] leading-relaxed text-[#0F241D]">
                      <Quote className="mt-1 h-4 w-4 shrink-0 text-[#C84B28]" aria-hidden="true" />
                      <span>{rev.comment}</span>
                    </p>
                    <footer className="mt-3 flex items-center justify-between border-t border-[#D8DFDC] pt-3 text-[13px]">
                      <span className="font-semibold text-[#0F241D]">{rev.fromName}</span>
                      {rev.targetTutorId && (
                        <a
                          href={`/gia-su/${rev.targetTutorId}`}
                          onClick={(e) => {
                            e.preventDefault();
                            navigate(`/gia-su/${rev.targetTutorId}`);
                          }}
                          className="font-semibold text-[#1B5E4A] underline underline-offset-4 hover:text-[#C84B28]"
                        >
                          Gia sư {rev.targetName}
                        </a>
                      )}
                    </footer>
                  </blockquote>
                ))}
              </div>
            </div>

            {/* Interactive 14-Day Trial Log Preview */}
            {activeTrialLog && (
              <div data-gsap="reveal-up" className="lg:col-span-6">
                <h2 className="font-display text-[30px] font-bold text-[#0F241D]">
                  Theo dõi nhật ký dạy thử
                </h2>

                <div className="tt-surface-elevated mt-6 overflow-hidden">
                  <div className="flex items-center justify-between gap-3 border-b border-[#D8DFDC] bg-[#F6F8F7] px-5 py-3">
                    <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Chọn buổi dạy thử">
                      {completedTrialLogs.map((log, idx) => (
                        <button
                          key={log.id}
                          type="button"
                          role="tab"
                          aria-selected={idx === activeLogIdx}
                          onClick={() => {
                            setActiveLogIdx(idx);
                            animatePanelSwap(trialLogPanelRef.current);
                          }}
                          className={`min-h-[34px] rounded-lg px-3 text-[13px] font-semibold ${
                            idx === activeLogIdx
                              ? 'bg-[#0F241D] text-white'
                              : 'border border-[#D8DFDC] bg-white text-[#0F241D] hover:bg-[#ECEFED]'
                          }`}
                        >
                          Buổi 0{idx + 1}
                        </button>
                      ))}
                    </div>
                    <span className="font-mono-tabular text-[12px] font-semibold text-[#235699]">
                      {activeTrialLog.durationMinutes} phút
                    </span>
                  </div>

                  <div ref={trialLogPanelRef} className="space-y-4 p-6">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[13px] text-[#51605A]">
                      <span className="font-mono-tabular font-semibold text-[#0F241D]">
                        Ngày {formatDateVi(activeTrialLog.sessionDate)}
                      </span>
                      <span className="inline-flex items-center gap-1 font-semibold text-[#1B5E4A]">
                        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                        <span>Đã hoàn thành buổi học</span>
                      </span>
                    </div>

                    <div className="rounded-lg border border-[#D8DFDC] bg-[#F6F8F7] p-4">
                      <p className="text-[12px] font-bold uppercase tracking-wider text-[#51605A]">
                        Nội dung giảng dạy
                      </p>
                      <p className="mt-1 text-[15px] font-semibold text-[#0F241D]">
                        {activeTrialLog.content}
                      </p>
                    </div>

                    <div>
                      <p className="text-[12px] font-bold uppercase tracking-wider text-[#51605A]">
                        Nhận xét của gia sư gửi phụ huynh
                      </p>
                      <p className="mt-1 text-[15px] leading-relaxed text-[#51605A]">
                        {activeTrialLog.tutorComment}
                      </p>
                    </div>

                    <div className="border-t border-[#D8DFDC] pt-4">
                      <a
                        href="/phu-huynh/lop/cls-5/day-thu"
                        onClick={(e) => {
                          e.preventDefault();
                          navigate('/phu-huynh/lop/cls-5/day-thu');
                        }}
                        className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-[#1B5E4A] underline underline-offset-4 hover:text-[#C84B28]"
                      >
                        <span>Mở luồng theo dõi dạy thử đầy đủ</span>
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </a>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Section 5: 4-Card Learning Moments Mosaic (GSAP Staggered Reveal) */}
      <section className="border-t border-[#D8DFDC] bg-[#F6F8F7] py-16">
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6">
          <div data-gsap="reveal-up" className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="font-display text-[28px] font-bold text-[#0F241D]">
                Hoạt động dạy học và xác minh hồ sơ
              </h2>
            </div>
          </div>

          <div data-gsap="stagger-group" className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                img: IMAGE_ASSETS.onlineTutor,
                alt: 'Gia sư dạy trực tuyến với bảng vẽ minh họa',
                caption: 'Giảng dạy 1 kèm 1 trực tuyến với giáo án số hóa.',
                to: '/lop-hoc',
              },
              {
                img: IMAGE_ASSETS.ocrGuide,
                alt: 'Hướng dẫn đặt căn cước công dân trên bàn đủ sáng để đối chiếu OCR',
                caption: 'Đối chiếu CCCD 2 mặt bảo đảm danh tính gia sư.',
                to: '/gia-su/xac-minh',
              },
              {
                img: IMAGE_ASSETS.emptyNotebook,
                alt: 'Sổ tay ghi chép nhật ký buổi dạy thử',
                caption: 'Lưu nhật ký từng buổi dạy thử làm căn cứ minh bạch.',
                to: '/phu-huynh/lop/cls-5/day-thu',
              },
              {
                img: IMAGE_ASSETS.tutorAvatar,
                alt: 'Chân dung gia sư tại Hà Nội',
                caption: 'Đội ngũ gia sư từ các trường đại học trọng điểm.',
                to: '/gia-su/tutor-1',
              },
            ].map((card, i) => (
              <a
                key={i}
                href={card.to}
                data-gsap="stagger-item"
                onClick={(e) => {
                  e.preventDefault();
                  navigate(card.to);
                }}
                className="tt-surface-card group overflow-hidden"
              >
                <div data-gsap="tilt-card">
                  <div data-gsap="card-curtain" className="overflow-hidden">
                    <div data-gsap="card-parallax-img">
                      <ResilientImage
                        src={card.img}
                        alt={card.alt}
                        width={400}
                        height={400}
                        lazy
                        className="h-56 w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                      />
                    </div>
                  </div>
                  <p className="tt-caption border-t border-[#D8DFDC] bg-white p-4 text-[14px] text-[#0F241D]">
                    {card.caption}
                  </p>
                </div>
              </a>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};

/* ============================================================================
 * ED-02 · BỘ SƯU TẬP LỚP HỌC (DESIGN.md Section 3.2 Collection Grid)
 * ========================================================================== */
export const EditorialClassCatalogPage: React.FC = () => {
  const { state, queryParams, navigate, switchRole, shortlistedClassIds, toggleShortlistClass } = useTikTeach();
  const [activeCategory, setActiveCategory] = useState<string>(queryParams.get('mon') || 'Tất cả');
  const [gradeFilter, setGradeFilter] = useState<string>(queryParams.get('cap') || 'Tất cả');
  const [districtFilter, setDistrictFilter] = useState<string>(queryParams.get('khuvuc') || 'Tất cả');
  const [modeFilter, setModeFilter] = useState<'Tất cả' | 'Trực tiếp' | 'Trực tuyến'>(
    (queryParams.get('hinhthuc') as 'Tất cả' | 'Trực tiếp' | 'Trực tuyến') || 'Tất cả'
  );
  const [feeRangeFilter, setFeeRangeFilter] = useState<
    'Tất cả' | 'duoi200' | '200den250' | 'duoi250' | '250den300' | 'tren250' | 'tren300'
  >(
    (queryParams.get('hocphi') as
      | 'Tất cả'
      | 'duoi200'
      | '200den250'
      | 'duoi250'
      | '250den300'
      | 'tren250'
      | 'tren300') || 'Tất cả'
  );
  const [sortBy, setSortBy] = useState<'newest' | 'fee-desc' | 'fee-asc' | 'apps' | 'distance'>(
    (queryParams.get('sapXep') as 'newest' | 'fee-desc' | 'fee-asc' | 'apps' | 'distance') || 'newest'
  );
  const [keyword, setKeyword] = useState(queryParams.get('tuKhoa') || '');
  const [originDistrict, setOriginDistrict] = useState<string>(queryParams.get('xuatPhat') || 'Cầu Giấy');
  const [maxDistanceKm, setMaxDistanceKm] = useState<number | null>(() => {
    const raw = queryParams.get('banKinh');
    const n = raw ? Number(raw) : NaN;
    return Number.isFinite(n) && n > 0 ? n : null;
  });
  const [visibleCount, setVisibleCount] = useState(6);
  const [showEstimator, setShowEstimator] = useState(false);
  const [showDistanceMap, setShowDistanceMap] = useState(true);
  const [showTuitionStats, setShowTuitionStats] = useState(false);
  const catalogRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const estimatorRef = useRef<HTMLDivElement>(null);
  const mapPanelRef = useRef<HTMLDivElement>(null);
  const isCatalogLoading = usePerceivedLoading(
    [
      activeCategory,
      gradeFilter,
      districtFilter,
      modeFilter,
      feeRangeFilter,
      sortBy,
      keyword,
      originDistrict,
      maxDistanceKm,
    ],
    180
  );

  useHeroChoreography(catalogRef, []);
  useScrollChoreography(catalogRef, []);
  useFilterStagger(gridRef, '[data-gsap="catalog-card"]', [isCatalogLoading, visibleCount]);
  const captureFlip = useFlipLayout(gridRef, '[data-gsap="catalog-card"]', [
    activeCategory,
    gradeFilter,
    districtFilter,
    modeFilter,
    feeRangeFilter,
    sortBy,
    keyword,
    originDistrict,
    maxDistanceKm,
  ]);

  // Sync URL query params cleanly so filters are shareable / bookmarkable
  useEffect(() => {
    const next = new URLSearchParams();
    if (keyword.trim()) next.set('tuKhoa', keyword.trim());
    if (activeCategory !== 'Tất cả') next.set('mon', activeCategory);
    if (gradeFilter !== 'Tất cả') next.set('cap', gradeFilter);
    if (districtFilter !== 'Tất cả') next.set('khuvuc', districtFilter);
    if (modeFilter !== 'Tất cả') next.set('hinhthuc', modeFilter);
    if (feeRangeFilter !== 'Tất cả') next.set('hocphi', feeRangeFilter);
    if (sortBy !== 'newest') next.set('sapXep', sortBy);
    if (originDistrict !== 'Cầu Giấy') next.set('xuatPhat', originDistrict);
    if (maxDistanceKm !== null) next.set('banKinh', String(maxDistanceKm));
    const qs = next.toString();
    const target = qs ? `/lop-hoc?${qs}` : '/lop-hoc';
    if (`${window.location.pathname}${window.location.search}` !== target) {
      navigate(target, { replace: true });
    }
  }, [
    keyword,
    activeCategory,
    gradeFilter,
    districtFilter,
    modeFilter,
    feeRangeFilter,
    sortBy,
    originDistrict,
    maxDistanceKm,
    navigate,
  ]);

  // Reset pagination when filter criteria change
  useEffect(() => {
    setVisibleCount(6);
  }, [
    activeCategory,
    gradeFilter,
    districtFilter,
    modeFilter,
    feeRangeFilter,
    keyword,
    originDistrict,
    maxDistanceKm,
    sortBy,
  ]);

  const categories = ['Tất cả', 'Toán', 'Tiếng Anh', 'Vật lý', 'Hóa học', 'Ngữ văn', 'Tin học', 'Trực tuyến'];
  const grades = ['Tất cả', 'Tiểu học', 'THCS', 'THPT', 'Lớp 6', 'Lớp 7', 'Lớp 8', 'Lớp 9', 'Lớp 10', 'Lớp 11', 'Lớp 12'];
  const districts = ['Tất cả', ...HANOI_GEO_POINTS.map((p) => p.id)];
  const originGeo = useMemo(() => findHanoiPoint(originDistrict), [originDistrict]);

  const matchesClassGrade = (clsGrade: string, filter: string) => {
    if (filter === 'Tất cả') return true;
    if (filter === 'Tiểu học') return /Lớp [1-5]\b|Tiểu học/i.test(clsGrade);
    if (filter === 'THCS') return /Lớp [6-9]\b|THCS/i.test(clsGrade);
    if (filter === 'THPT') return /Lớp 1[0-2]\b|THPT/i.test(clsGrade);
    return clsGrade === filter;
  };

  const matchesClassFee = (fee: number, tier: typeof feeRangeFilter) => {
    if (tier === 'duoi200') return fee < 200000;
    if (tier === '200den250') return fee >= 200000 && fee <= 250000;
    if (tier === 'duoi250') return fee < 250000;
    if (tier === '250den300') return fee >= 250000 && fee <= 300000;
    if (tier === 'tren250') return fee > 250000;
    if (tier === 'tren300') return fee > 300000;
    return true;
  };

  const filteredClasses = useMemo(() => {
    const enriched = state.classes
      .filter((c) => c.moderationStatus === 'Đã duyệt' && c.status !== 'Đã hủy')
      .map((c) => ({
        cls: c,
        commute:
          c.mode === 'Trực tuyến'
            ? { km: 0, minutes: 0, band: 'Rất gần' as const }
            : calculateHanoiCommute(originGeo, c.district),
      }))
      .filter(({ cls: c, commute }) => {
        if (activeCategory === 'Trực tuyến' && c.mode !== 'Trực tuyến') return false;
        if (
          activeCategory !== 'Tất cả' &&
          activeCategory !== 'Trực tuyến' &&
          c.subject !== activeCategory
        ) {
          return false;
        }
        if (!matchesClassGrade(c.grade, gradeFilter)) return false;
        if (districtFilter !== 'Tất cả' && c.district !== districtFilter) return false;
        if (modeFilter !== 'Tất cả' && c.mode !== modeFilter) return false;
        if (!matchesClassFee(c.feePerSession, feeRangeFilter)) return false;
        if (maxDistanceKm !== null && c.mode !== 'Trực tuyến' && commute.km > maxDistanceKm) {
          return false;
        }
        if (keyword.trim()) {
          const q = keyword.trim().toLowerCase();
          return (
            c.subject.toLowerCase().includes(q) ||
            c.grade.toLowerCase().includes(q) ||
            c.district.toLowerCase().includes(q) ||
            c.code.toLowerCase().includes(q) ||
            c.requirements.toLowerCase().includes(q)
          );
        }
        return true;
      });

    return [...enriched].sort((a, b) => {
      if (sortBy === 'distance') return a.commute.km - b.commute.km;
      if (sortBy === 'fee-desc') return b.cls.feePerSession - a.cls.feePerSession;
      if (sortBy === 'fee-asc') return a.cls.feePerSession - b.cls.feePerSession;
      if (sortBy === 'apps') {
        const aApps = state.applications.filter((ap) => ap.classId === a.cls.id).length;
        const bApps = state.applications.filter((ap) => ap.classId === b.cls.id).length;
        return bApps - aApps;
      }
      return b.cls.createdAt.localeCompare(a.cls.createdAt);
    });
  }, [
    state.classes,
    state.applications,
    activeCategory,
    gradeFilter,
    districtFilter,
    modeFilter,
    feeRangeFilter,
    keyword,
    sortBy,
    originGeo,
    maxDistanceKm,
  ]);

  const feeChipLabelMap: Record<string, string> = {
    duoi200: 'Dưới 200.000 đ',
    '200den250': '200.000 – 250.000 đ',
    duoi250: 'Dưới 250.000 đ',
    '250den300': '250.000 – 300.000 đ',
    tren250: 'Trên 250.000 đ',
    tren300: 'Trên 300.000 đ',
  };

  const activeChips: { key: string; label: string; onRemove: () => void }[] = [
    ...(activeCategory !== 'Tất cả'
      ? [{ key: 'cat', label: `Môn: ${activeCategory}`, onRemove: () => { captureFlip(); setActiveCategory('Tất cả'); } }]
      : []),
    ...(gradeFilter !== 'Tất cả'
      ? [{ key: 'cap', label: `Cấp: ${gradeFilter}`, onRemove: () => { captureFlip(); setGradeFilter('Tất cả'); } }]
      : []),
    ...(districtFilter !== 'Tất cả'
      ? [{ key: 'dist', label: `Quận: ${districtFilter}`, onRemove: () => { captureFlip(); setDistrictFilter('Tất cả'); } }]
      : []),
    ...(modeFilter !== 'Tất cả'
      ? [{ key: 'mode', label: modeFilter, onRemove: () => { captureFlip(); setModeFilter('Tất cả'); } }]
      : []),
    ...(maxDistanceKm !== null
      ? [{ key: 'radius', label: `Bán kính ≤ ${maxDistanceKm} km từ ${originDistrict}`, onRemove: () => { captureFlip(); setMaxDistanceKm(null); } }]
      : []),
    ...(feeRangeFilter !== 'Tất cả'
      ? [
          {
            key: 'fee',
            label: feeChipLabelMap[feeRangeFilter] || feeRangeFilter,
            onRemove: () => {
              captureFlip();
              setFeeRangeFilter('Tất cả');
            },
          },
        ]
      : []),
    ...(keyword.trim()
      ? [{ key: 'kw', label: `Từ khóa: ${keyword.trim()}`, onRemove: () => { captureFlip(); setKeyword(''); } }]
      : []),
  ];

  const resetAllFilters = () => {
    captureFlip();
    setActiveCategory('Tất cả');
    setGradeFilter('Tất cả');
    setDistrictFilter('Tất cả');
    setModeFilter('Tất cả');
    setFeeRangeFilter('Tất cả');
    setMaxDistanceKm(null);
    setSortBy('newest');
    setKeyword('');
  };

  const displayedClasses = filteredClasses.slice(0, visibleCount);

  return (
    <div ref={catalogRef} className="mx-auto max-w-[1280px] px-4 py-10 sm:px-6">
      {/* Collection Header */}
      <div className="border-b border-[#D8DFDC] pb-6">
        <h1 data-gsap="hero-title" className="text-[36px] font-bold leading-tight text-[#0F241D]">
          Danh sách lớp học đang tuyển gia sư
        </h1>
      </div>

      {/* Multi-tier Filter Toolbar + Sort + Search */}
      <div className="mt-6 space-y-3.5 rounded-xl border border-[#D8DFDC] bg-[#F6F8F7] p-4 sm:p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-nowrap items-center gap-2 overflow-x-auto pb-1 sm:flex-wrap" role="group" aria-label="Lọc theo môn học">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  captureFlip();
                  setActiveCategory(cat);
                }}
                className={`tt-press shrink-0 min-h-[42px] rounded-lg px-4 text-[14px] font-semibold ${
                  activeCategory === cat
                    ? 'bg-[#0F241D] text-white'
                    : 'border border-[#D8DFDC] bg-white text-[#0F241D] hover:bg-[#ECEFED]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 sm:w-52 sm:flex-none">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#51605A]" aria-hidden="true" />
              <input
                type="search"
                value={keyword}
                onChange={(e) => {
                  captureFlip();
                  setKeyword(e.target.value);
                }}
                placeholder="Tìm quận, mã lớp..."
                aria-label="Tìm kiếm theo từ khóa"
                className="min-h-[44px] w-full rounded-lg border border-[#D8DFDC] bg-white pl-9 pr-3 text-[15px]"
              />
            </div>

            <button
              type="button"
              aria-expanded={showDistanceMap}
              onClick={() => {
                setShowDistanceMap((prev) => {
                  const next = !prev;
                  if (next) setTimeout(() => animatePanelSwap(mapPanelRef.current), 15);
                  return next;
                });
              }}
              className={`tt-press inline-flex min-h-[44px] items-center gap-2 whitespace-nowrap rounded-lg border px-3.5 text-[14px] font-semibold ${
                showDistanceMap
                  ? 'border-[#1B5E4A] bg-[#E8F2EE] text-[#1B5E4A]'
                  : 'border-[#D8DFDC] bg-white text-[#0F241D] hover:bg-[#ECEFED]'
              }`}
            >
              <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{showDistanceMap ? 'Thu gọn bản đồ' : 'Bản đồ quanh đây'}</span>
            </button>

            <button
              type="button"
              aria-expanded={showEstimator}
              onClick={() => {
                setShowEstimator((prev) => {
                  const next = !prev;
                  if (next) setTimeout(() => animatePanelSwap(estimatorRef.current), 15);
                  return next;
                });
              }}
              className={`tt-press inline-flex min-h-[44px] items-center gap-2 whitespace-nowrap rounded-lg border px-3.5 text-[14px] font-semibold ${
                showEstimator
                  ? 'border-[#C84B28] bg-[#FDF0EA] text-[#C84B28]'
                  : 'border-[#D8DFDC] bg-white text-[#0F241D] hover:bg-[#ECEFED]'
              }`}
            >
              <Calculator className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Ước tính học phí</span>
            </button>

            <button
              type="button"
              aria-expanded={showTuitionStats}
              onClick={() => setShowTuitionStats((prev) => !prev)}
              className={`tt-press inline-flex min-h-[44px] items-center gap-2 whitespace-nowrap rounded-lg border px-3.5 text-[14px] font-semibold ${
                showTuitionStats
                  ? 'border-[#235699] bg-[#EBF2FB] text-[#235699]'
                  : 'border-[#D8DFDC] bg-white text-[#0F241D] hover:bg-[#ECEFED]'
              }`}
            >
              <BarChart3 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Thống kê học phí</span>
            </button>
          </div>
        </div>

        {/* Secondary Precision Filters (Origin, Grade, District, Mode, Fee Tier, Sort) */}
        <div className="grid gap-3 border-t border-[#D8DFDC] pt-3 sm:grid-cols-2 lg:grid-cols-6">
          <select
            value={originDistrict}
            onChange={(e) => {
              captureFlip();
              setOriginDistrict(e.target.value);
            }}
            aria-label="Điểm xuất phát tính khoảng cách"
            className="min-h-[44px] rounded-lg border border-[#D8DFDC] bg-white px-3 text-[14px] font-semibold text-[#0F241D]"
          >
            {HANOI_GEO_POINTS.map((p) => (
              <option key={p.id} value={p.id}>
                Xuất phát: {p.id}
              </option>
            ))}
          </select>

          <select
            value={gradeFilter}
            onChange={(e) => {
              captureFlip();
              setGradeFilter(e.target.value);
            }}
            aria-label="Lọc theo cấp lớp"
            className="min-h-[44px] rounded-lg border border-[#D8DFDC] bg-white px-3 text-[14px] font-semibold text-[#0F241D]"
          >
            {grades.map((g) => (
              <option key={g} value={g}>
                {g === 'Tất cả' ? 'Tất cả cấp lớp' : g}
              </option>
            ))}
          </select>

          <select
            value={districtFilter}
            onChange={(e) => {
              captureFlip();
              setDistrictFilter(e.target.value);
            }}
            aria-label="Lọc theo quận Hà Nội"
            className="min-h-[44px] rounded-lg border border-[#D8DFDC] bg-white px-3 text-[14px] font-semibold text-[#0F241D]"
          >
            {districts.map((d) => (
              <option key={d} value={d}>
                {d === 'Tất cả' ? 'Mọi quận tại Hà Nội' : `Quận ${d}`}
              </option>
            ))}
          </select>

          <select
            value={modeFilter}
            onChange={(e) => {
              captureFlip();
              setModeFilter(e.target.value as typeof modeFilter);
            }}
            aria-label="Lọc theo hình thức dạy"
            className="min-h-[44px] rounded-lg border border-[#D8DFDC] bg-white px-3 text-[14px] font-semibold text-[#0F241D]"
          >
            <option value="Tất cả">Mọi hình thức dạy</option>
            <option value="Trực tiếp">Dạy trực tiếp tại nhà</option>
            <option value="Trực tuyến">Dạy trực tuyến</option>
          </select>

          <select
            value={feeRangeFilter}
            onChange={(e) => {
              captureFlip();
              setFeeRangeFilter(e.target.value as typeof feeRangeFilter);
            }}
            aria-label="Lọc theo mức học phí"
            className="min-h-[44px] rounded-lg border border-[#D8DFDC] bg-white px-3 text-[14px] font-semibold text-[#0F241D]"
          >
            <option value="Tất cả">Mọi mức học phí</option>
            <option value="duoi200">Dưới 200.000 đ / buổi</option>
            <option value="200den250">200.000 – 250.000 đ / buổi</option>
            <option value="250den300">250.000 – 300.000 đ / buổi</option>
            <option value="tren300">Trên 300.000 đ / buổi</option>
          </select>

          <select
            value={sortBy}
            onChange={(e) => {
              captureFlip();
              setSortBy(e.target.value as typeof sortBy);
            }}
            aria-label="Sắp xếp danh sách lớp"
            className="min-h-[44px] rounded-lg border border-[#D8DFDC] bg-white px-3 text-[14px] font-semibold text-[#0F241D]"
          >
            <option value="newest">Sắp xếp: Mới nhất</option>
            <option value="distance">Gần vị trí nhất</option>
            <option value="fee-desc">Học phí: Cao đến thấp</option>
            <option value="fee-asc">Học phí: Thấp đến cao</option>
            <option value="apps">Nhiều ứng viên nhất</option>
          </select>
        </div>

        {/* Mobile-First Quick Distance Radius Bar */}
        <div className="flex flex-wrap items-center gap-2 border-t border-[#D8DFDC] pt-3" role="group" aria-label="Bán kính di chuyển">
          <span className="text-[14px] font-semibold text-[#51605A]">Khoảng cách từ {originDistrict}:</span>
          {[
            { label: 'Mọi khoảng cách', value: null },
            { label: '≤ 3 km', value: 3 },
            { label: '≤ 5 km', value: 5 },
            { label: '≤ 8 km', value: 8 },
          ].map((opt) => (
            <button
              key={opt.label}
              type="button"
              onClick={() => {
                captureFlip();
                setMaxDistanceKm(opt.value);
              }}
              className={`tt-press min-h-[38px] rounded-lg px-3.5 text-[14px] font-semibold ${
                maxDistanceKm === opt.value
                  ? 'bg-[#1B5E4A] text-white'
                  : 'border border-[#D8DFDC] bg-white text-[#0F241D] hover:bg-[#ECEFED]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {/* Removable Active Filter Chips */}
        {activeChips.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 border-t border-[#D8DFDC] pt-3">
            <span className="text-[13px] font-semibold text-[#51605A]">Đang lọc:</span>
            {activeChips.map((chip) => (
              <button
                key={chip.key}
                type="button"
                onClick={chip.onRemove}
                className="tt-press inline-flex min-h-[32px] items-center gap-1.5 rounded-lg border border-[#F0C4B4] bg-[#FDF0EA] px-2.5 text-[13px] font-semibold text-[#9A3412] hover:bg-[#FDE4D8]"
              >
                <span>{chip.label}</span>
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            ))}
            <button
              type="button"
              onClick={resetAllFilters}
              className="text-[13px] font-semibold text-[#1B5E4A] underline underline-offset-4 hover:text-[#C84B28]"
            >
              Xóa tất cả
            </button>
          </div>
        )}
      </div>

      {showDistanceMap && (
        <div ref={mapPanelRef} className="mt-5">
          <OsmClassMap
            originDistrict={originDistrict}
            onOriginChange={(d) => {
              captureFlip();
              setOriginDistrict(d);
            }}
            maxDistanceKm={maxDistanceKm}
            onMaxDistanceChange={(km) => {
              captureFlip();
              setMaxDistanceKm(km);
            }}
            activeSubject={activeCategory}
            onSubjectChange={(sub) => {
              captureFlip();
              setActiveCategory(sub);
            }}
            classes={state.classes.filter((c) => {
              if (c.moderationStatus !== 'Đã duyệt' || c.status === 'Đã hủy') return false;
              if (!matchesClassGrade(c.grade, gradeFilter)) return false;
              if (districtFilter !== 'Tất cả' && c.district !== districtFilter) return false;
              if (modeFilter !== 'Tất cả' && c.mode !== modeFilter) return false;
              if (!matchesClassFee(c.feePerSession, feeRangeFilter)) return false;
              return true;
            })}
          />
        </div>
      )}

      {showEstimator && (
        <div ref={estimatorRef} className="mt-5">
          <TuitionEstimatorWidget
            onApplySubject={(subject) => {
              captureFlip();
              setActiveCategory(subject);
              setShowEstimator(false);
            }}
          />
        </div>
      )}

      {showTuitionStats && (
        <div className="mt-5">
          <TuitionAnalyticsCharts
            defaultScope="both"
            compact
            onSelectSubject={(subj) => {
              captureFlip();
              setActiveCategory(subj);
            }}
            onSelectDistrict={(dist) => {
              captureFlip();
              setDistrictFilter(dist);
            }}
          />
        </div>
      )}

      {/* Modular 3-Column Class Grid */}
      <div ref={gridRef} className="mt-8">
        <StateGuard
          isLoading={isCatalogLoading}
          loadingVariant="cards"
          skeletonCount={6}
          isEmpty={filteredClasses.length === 0}
          emptyTitle="Không có lớp phù hợp với bộ lọc hiện tại."
          emptyActionLabel="Hiện tất cả lớp"
          onEmptyAction={resetAllFilters}
        >
          <p className="mb-4 font-mono-tabular text-[14px] font-medium text-[#51605A]">
            Hiển thị {displayedClasses.length} / {filteredClasses.length} lớp (khoảng cách tính từ {originDistrict})
          </p>

          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {displayedClasses.map(({ cls, commute }) => {
              const saved = shortlistedClassIds.includes(cls.id);
              const appCount = state.applications.filter((a) => a.classId === cls.id).length;
              const cover = getClassCoverImage(cls.subject, cls.grade);

              return (
                <article
                  key={cls.id}
                  data-gsap="catalog-card"
                  className="tt-surface-card group flex flex-col overflow-hidden transition-transform duration-300 hover:-translate-y-1"
                >
                  <a
                    href={`/lop-hoc/${cls.id}`}
                    onClick={(e) => {
                      e.preventDefault();
                      navigate(`/lop-hoc/${cls.id}`);
                    }}
                    className="relative block overflow-hidden border-b border-[#D8DFDC] bg-[#F6F8F7]"
                  >
                    <div className="flex h-60 items-center justify-center px-6 py-4">
                      <ResilientImage
                        src={cover.src}
                        alt={cover.alt}
                        width={360}
                        height={480}
                        lazy
                        className="max-h-full w-auto rounded-[4px] object-contain drop-shadow-[0_10px_18px_rgba(15,36,29,0.16)] transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                    </div>
                    <div className="flex items-center justify-between border-t border-[#D8DFDC] bg-white px-4 py-2 text-[12px]">
                      <span className="font-mono-tabular font-bold text-[#0F241D]">{cls.code}</span>
                      <span className="font-medium text-[#51605A]">
                        {cls.mode}, {appCount} ứng viên
                      </span>
                    </div>
                  </a>

                  <div className="flex flex-1 flex-col justify-between p-5">
                    <div>
                      <div className="flex items-baseline justify-between gap-2">
                        <a
                          href={`/lop-hoc/${cls.id}`}
                          onClick={(e) => {
                            e.preventDefault();
                            navigate(`/lop-hoc/${cls.id}`);
                          }}
                          className="font-display text-[18px] font-bold text-[#0F241D] hover:text-[#1B5E4A]"
                        >
                          {cls.subject} {cls.grade}
                        </a>
                        <span className="font-mono-tabular shrink-0 text-[15px] font-bold text-[#C84B28]">
                          {formatVnd(cls.feePerSession)}
                        </span>
                      </div>

                      <p className="mt-1 text-[12px] font-medium text-[#1B5E4A]">{cover.bookTitle}</p>
                      <p className="mt-1 text-[14px] text-[#51605A]">
                        {cls.district}, {cls.scheduleText}
                      </p>

                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                        <StatusBadge status={cls.status} />
                        {cls.mode === 'Trực tuyến' ? (
                          <span className="font-mono-tabular text-[13px] font-semibold text-[#235699]">
                            Học trực tuyến
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 font-mono-tabular text-[13px] font-semibold text-[#1B5E4A]">
                            <MapPin className="h-4 w-4 text-[#C84B28]" aria-hidden="true" />
                            <span>
                              {commute.km} km · ~{commute.minutes} phút
                            </span>
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="mt-5 flex items-center justify-between gap-2 border-t border-[#D8DFDC] pt-4">
                      <button
                        type="button"
                        onClick={() => toggleShortlistClass(cls.id, !saved)}
                        className={`tt-press inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border px-3 text-[13px] font-semibold ${
                          saved
                            ? 'border-[#235699] bg-[#EBF2FB] text-[#235699]'
                            : 'border-[#D8DFDC] bg-white text-[#0F241D] hover:border-[#0F241D] hover:bg-[#ECEFED]'
                        }`}
                      >
                        {saved ? <Check className="h-4 w-4" aria-hidden="true" /> : <Bookmark className="h-4 w-4" aria-hidden="true" />}
                        <span>{saved ? 'Đã lưu' : 'Lưu chọn'}</span>
                      </button>
                      <div className="flex items-center gap-2">
                        {(cls.status === 'Đang tuyển' || cls.status === 'Đã ứng tuyển') &&
                        state.currentRole !== 'parent' ? (
                          <button
                            type="button"
                            onClick={() => {
                              if (state.currentRole === 'guest') {
                                navigate(`/dang-nhap?tiepTuc=${encodeURIComponent(`/lop-hoc/${cls.id}`)}`);
                                return;
                              }
                              if (state.currentRole !== 'tutor') {
                                switchRole('tutor');
                              }
                              navigate(`/lop-hoc/${cls.id}`);
                            }}
                            className="tt-press inline-flex min-h-[44px] items-center rounded-lg bg-[#0F241D] px-4 text-[13px] font-semibold text-white hover:bg-[#1B5E4A]"
                          >
                            Ứng tuyển
                          </button>
                        ) : (
                          <a
                            href={`/lop-hoc/${cls.id}`}
                            onClick={(e) => {
                              e.preventDefault();
                              navigate(`/lop-hoc/${cls.id}`);
                            }}
                            className="tt-press inline-flex min-h-[44px] items-center rounded-lg bg-[#0F241D] px-4 text-[13px] font-semibold text-white hover:bg-[#1B5E4A]"
                          >
                            Chi tiết lớp
                          </a>
                        )}
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {visibleCount < filteredClasses.length && (
            <div className="mt-8 text-center">
              <button
                type="button"
                onClick={() => setVisibleCount((n) => n + 6)}
                className="tt-press inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#D8DFDC] bg-white px-7 text-[14px] font-semibold text-[#0F241D] hover:border-[#0F241D] hover:bg-[#ECEFED]"
              >
                <span>Xem thêm lớp học (còn {filteredClasses.length - visibleCount} lớp)</span>
                <ArrowRight className="h-4 w-4 text-[#C84B28]" aria-hidden="true" />
              </button>
            </div>
          )}
        </StateGuard>
      </div>
    </div>
  );
};

/* ============================================================================
 * ED-03 · CHI TIẾT LỚP HỌC BẤT ĐỐI XỨNG 60/40 (DESIGN.md Section 3.3 PDP)
 * ========================================================================== */
export const EditorialClassDetailPage: React.FC<{ classId: string }> = ({ classId }) => {
  const {
    state,
    navigate,
    switchRole,
    shortlistedClassIds,
    setShortlistOpen,
    toggleShortlistClass,
    applyToClass,
    viewSimMode,
  } = useTikTeach();
  const detailRef = useRef<HTMLDivElement>(null);
  const candidateCardRef = useRef<HTMLDivElement>(null);
  const accordionBodyRef = useRef<HTMLDivElement>(null);
  const isDetailLoading = usePerceivedLoading([classId], 220) || viewSimMode === 'loading';

  useHeroChoreography(detailRef, [classId, isDetailLoading]);
  useScrollChoreography(detailRef, [classId, isDetailLoading]);

  const cls = state.classes.find((c) => c.id === classId) || state.classes[0];
  const currentTutor = state.tutors.find((t) => t.id === state.currentTutorId) || state.tutors[0];
  const saved = shortlistedClassIds.includes(cls.id);
  const apps = state.applications.filter((a) => a.classId === cls.id);
  const alreadyApplied =
    Boolean(currentTutor) &&
    state.currentRole === 'tutor' &&
    apps.some((a) => a.tutorId === currentTutor.id);
  const isClosed = !['Đang tuyển', 'Đã ứng tuyển'].includes(cls.status);
  const profileComplete = Boolean(
    currentTutor?.university && currentTutor?.subjects.length && currentTutor?.bio
  );
  const ocrOk = currentTutor?.ocrStatus === 'Đã xác minh';
  const accountOk =
    currentTutor?.restriction !== 'Tạm hạn chế' && currentTutor?.restriction !== 'Chặn';
  const eligible = profileComplete && ocrOk && accountOk;

  const candidateTutors = useMemo(() => {
    const appliedTutors = apps
      .map((a) => ({
        tutor: state.tutors.find((t) => t.id === a.tutorId),
        app: a,
      }))
      .filter((x): x is { tutor: NonNullable<typeof x.tutor>; app: typeof x.app } => Boolean(x.tutor));
    if (appliedTutors.length > 0) return appliedTutors;
    return state.tutors.slice(0, 3).map((t, idx) => ({
      tutor: t,
      app: {
        id: `preview-${t.id}`,
        classId: cls.id,
        tutorId: t.id,
        matchScore: 95 - idx * 4,
        intro: t.bio,
        availableSlots: t.availability,
        createdAt: cls.createdAt,
        matchCriteria: [{ label: 'Đúng chuyên môn và khu vực giảng dạy', points: 40 }],
      },
    }));
  }, [apps, state.tutors, cls.id, cls.createdAt]);

  const [selectedTutorId, setSelectedTutorId] = useState<string>(
    candidateTutors[0]?.tutor.id || state.tutors[0]?.id || ''
  );
  const [openAccordion, setOpenAccordion] = useState<'schedule' | 'privacy' | 'trial'>('schedule');
  const [applyOpen, setApplyOpen] = useState(false);
  const [introText, setIntroText] = useState(
    'Tôi có kinh nghiệm kèm sát lộ trình và hệ thống bài tập phù hợp mục tiêu học tập của học sinh.'
  );
  const [slots, setSlots] = useState<string[]>(['Tối T2', 'Tối T5']);
  const [applyNotice, setApplyNotice] = useState('');

  useEffect(() => {
    setSelectedTutorId(candidateTutors[0]?.tutor.id || state.tutors[0]?.id || '');
    setApplyOpen(false);
    setApplyNotice('');
  }, [classId]);

  const activeCandidate =
    candidateTutors.find((c) => c.tutor.id === selectedTutorId) || candidateTutors[0];

  const handleQuickApply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (state.currentRole === 'guest') {
      navigate(`/dang-nhap?tiepTuc=${encodeURIComponent(`/lop-hoc/${cls.id}`)}`);
      return;
    }
    if (!introText.trim()) {
      setApplyNotice('Vui lòng viết lời giới thiệu ngắn gửi phụ huynh.');
      return;
    }
    if (state.currentRole !== 'tutor') {
      switchRole('tutor');
    }
    const chosenSlots = slots.length > 0 ? slots : [cls.scheduleText];
    const res = await applyToClass(cls.id, introText.trim(), chosenSlots);
    if (!res.ok) {
      setApplyNotice(res.error || 'Vui lòng hoàn thiện hồ sơ gia sư trước khi ứng tuyển.');
      return;
    }
    setApplyNotice('Đã gửi hồ sơ ứng tuyển thành công!');
    setApplyOpen(false);
  };

  if (isDetailLoading) {
    return <EditorialClassDetailSkeleton />;
  }

  return (
    <div ref={detailRef} className="mx-auto max-w-[1280px] px-4 py-8 pb-24 sm:px-6 md:pb-12">
      {/* Breadcrumb Back Navigation */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <a
          href="/lop-hoc"
          onClick={(e) => {
            e.preventDefault();
            navigate('/lop-hoc');
          }}
          className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-[#1B5E4A] hover:text-[#C84B28]"
        >
          <span>← Quay lại Danh sách lớp</span>
        </a>
        <div className="flex flex-wrap items-center gap-4 text-[13px] font-medium text-[#51605A]">
          <span className="font-mono-tabular">Đăng ngày {formatDateVi(cls.createdAt)}</span>
          <span aria-hidden="true">·</span>
          <span>
            Hạn ứng tuyển: <DeadlineText deadlineIso={cls.applicationDeadline} />
          </span>
        </div>
      </div>

      {/* 60 / 40 Asymmetric Split Layout (Section 3.3 DESIGN.md) */}
      <div className="grid gap-10 lg:grid-cols-12 lg:items-start">
        {/* Left Column (~60% = 7 cols): Visual Stack & Class Dossier */}
        <div className="space-y-6 lg:col-span-7">
          {(() => {
            const detailCover = getClassCoverImage(cls.subject, cls.grade);
            return (
              <div
                data-gsap="hero-media"
                className="overflow-hidden rounded-xl border border-[#D8DFDC] bg-[#F6F8F7]"
              >
                <div data-gsap="parallax-img" className="flex items-center justify-center px-6 py-6">
                  <ResilientImage
                    src={detailCover.src}
                    alt={detailCover.alt}
                    width={480}
                    height={640}
                    className="h-[300px] w-auto rounded-md object-contain drop-shadow-[0_14px_26px_rgba(15,36,29,0.18)] sm:h-[380px]"
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#D8DFDC] bg-white px-5 py-3 text-[13px]">
                  <span className="font-semibold text-[#0F241D]">
                    Giáo trình tham chiếu: {detailCover.bookTitle}
                  </span>
                  <span className="text-[#51605A]">{detailCover.publisherSeries}</span>
                </div>
              </div>
            );
          })()}

          {/* Student & Class Context Block */}
          <section className="tt-surface-secondary p-6">
            <h2 className="font-display text-[24px] font-bold text-[#0F241D]">
              Thông tin và yêu cầu lớp học
            </h2>
            <p className="mt-3 text-[16px] leading-relaxed text-[#0F241D]">{cls.requirements}</p>

            <dl className="mt-6 grid gap-4 border-t border-[#D8DFDC] pt-5 sm:grid-cols-2 text-[14px]">
              <div>
                <dt className="text-[#51605A]">Học sinh &amp; Trình độ</dt>
                <dd className="mt-0.5 font-semibold text-[#0F241D]">{cls.studentNote}</dd>
              </div>
              <div>
                <dt className="text-[#51605A]">Khu vực &amp; Hình thức</dt>
                <dd className="mt-0.5 font-semibold text-[#0F241D]">
                  {cls.district}, {cls.mode}
                </dd>
              </div>
              <div>
                <dt className="text-[#51605A]">Lịch dự kiến</dt>
                <dd className="mt-0.5 font-semibold text-[#0F241D]">{cls.scheduleText}</dd>
              </div>
              <div>
                <dt className="text-[#51605A]">Phụ huynh đăng bài</dt>
                <dd className="mt-0.5 font-semibold text-[#0F241D]">{cls.parentName}</dd>
              </div>
            </dl>
          </section>

          {activeCandidate && (
            <section className="space-y-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="font-display text-[22px] font-bold text-[#0F241D]">
                  Đối chiếu lịch rảnh với {activeCandidate.tutor.fullName}
                </h2>
                <span className="font-mono-tabular text-[13px] font-semibold text-[#1B5E4A]">
                  {activeCandidate.tutor.availability.length} khung giờ trống
                </span>
              </div>
              <WeeklyScheduleMatrix
                availableSlots={activeCandidate.tutor.availability}
                requiredScheduleText={cls.scheduleText}
              />
            </section>
          )}
        </div>

        {/* Right Column (~40% = 5 cols): Sticky Action & Priority Box */}
        <aside
          data-gsap="sticky-aside"
          className="rounded-xl border border-[#D8DFDC] bg-white p-6 shadow-[var(--shadow-surface)] lg:sticky lg:top-24 lg:col-span-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="tt-kicker text-[#C84B28]">{cls.code}, {cls.mode}</span>
            <StatusBadge status={cls.status} />
          </div>

          <h1 className="mt-3 text-[30px] font-bold leading-tight text-[#0F241D]">
            {cls.subject} {cls.grade}
          </h1>
          <p className="mt-1 text-[15px] text-[#51605A]">
            {cls.district}, {cls.scheduleText}
          </p>

          <div className="mt-4 flex items-baseline justify-between border-y border-[#D8DFDC] py-4">
            <span className="font-mono-tabular text-[26px] font-extrabold text-[#0F241D]">
              {formatVnd(cls.feePerSession)}
              <span className="text-[14px] font-medium text-[#51605A]"> / buổi</span>
            </span>
            <span className="text-[13px] font-semibold text-[#235699]">
              Kiểm chứng dạy thử 14 ngày
            </span>
          </div>

          {/* Visual Variant / Candidate Selector Grid (Section 3.3 DESIGN.md) */}
          <div className="mt-5">
            <div className="flex items-center justify-between">
              <p className="text-[14px] font-bold text-[#0F241D]">
                Gia sư ứng tuyển ({candidateTutors.length})
              </p>
              {activeCandidate && (
                <span className="font-mono-tabular text-[13px] font-bold text-[#C84B28]">
                  {activeCandidate.app.matchScore}/100 phù hợp
                </span>
              )}
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-2">
              {candidateTutors.map(({ tutor, app }) => {
                const isSelected = activeCandidate?.tutor.id === tutor.id;
                return (
                  <button
                    key={tutor.id}
                    type="button"
                    onClick={() => {
                      setSelectedTutorId(tutor.id);
                      animatePanelSwap(candidateCardRef.current);
                    }}
                    className={`tt-press flex items-center gap-2.5 rounded-lg border p-2.5 text-left ${
                      isSelected
                        ? 'border-[#0F241D] bg-[#E8F2EE]/50 ring-1 ring-[#0F241D]'
                        : 'border-[#D8DFDC] bg-white hover:bg-[#ECEFED]'
                    }`}
                  >
                    <ResilientImage
                      src={tutor.avatarUrl || IMAGE_ASSETS.tutorAvatar}
                      alt={tutor.fullName}
                      width={48}
                      height={48}
                      className="h-11 w-11 shrink-0 rounded-md border border-[#D8DFDC] object-cover"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-bold text-[#0F241D]">{tutor.fullName}</p>
                      <p className="font-mono-tabular text-[12px] text-[#C84B28]">
                        {app.matchScore}đ, {tutor.reputationScore} uy tín
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>

            {activeCandidate && (() => {
              const tutorOrigin = activeCandidate.tutor.homeDistrict || activeCandidate.tutor.districts[0] || 'Cầu Giấy';
              const commute =
                cls.mode === 'Trực tuyến'
                  ? null
                  : calculateHanoiCommute(findHanoiPoint(tutorOrigin), cls.district);
              return (
                <div
                  ref={candidateCardRef}
                  className="mt-3 rounded-lg border border-[#D8DFDC] bg-[#F6F8F7] p-3.5 text-[13px]"
                >
                  <p className="font-semibold text-[#0F241D]">
                    {activeCandidate.tutor.university}, {activeCandidate.tutor.major}
                  </p>
                  <p className="mt-1 line-clamp-2 text-[#51605A]">{activeCandidate.app.intro}</p>
                  {activeCandidate.app.matchCriteria.length > 0 && (
                    <ul className="mt-2 space-y-1 border-t border-[#D8DFDC] pt-2 text-[12px] text-[#0F241D]">
                      {activeCandidate.app.matchCriteria.map((item) => (
                        <li key={item.label} className="flex items-center justify-between gap-2">
                          <span className="text-[#51605A]">{item.label}</span>
                          <span className="font-mono-tabular font-semibold text-[#1B5E4A]">+{item.points}đ</span>
                        </li>
                      ))}
                    </ul>
                  )}
                  {commute && (
                    <p className="mt-2 inline-flex items-center gap-1.5 rounded-md border border-[#D8DFDC] bg-white px-2.5 py-1 text-[12px] font-semibold text-[#1B5E4A]">
                      <MapPin className="h-3.5 w-3.5 text-[#C84B28]" aria-hidden="true" />
                      <span>
                        Từ {tutorOrigin} đến {cls.district}: {commute.km} km (~{commute.minutes} phút xe máy · {commute.band})
                      </span>
                    </p>
                  )}
                  <a
                    href={`/gia-su/${activeCandidate.tutor.id}`}
                    onClick={(e) => {
                      e.preventDefault();
                      navigate(`/gia-su/${activeCandidate.tutor.id}`);
                    }}
                    className="mt-2 block font-semibold text-[#1B5E4A] underline underline-offset-4 hover:text-[#C84B28]"
                  >
                    Xem hồ sơ gia sư này
                  </a>
                </div>
              );
            })()}
          </div>

          {applyNotice && (
            <div
              role="status"
              className="mt-4 rounded-lg border border-[#235699]/40 bg-[#EBF2FB] p-3 text-[14px] font-semibold text-[#235699]"
            >
              {applyNotice}
            </div>
          )}

          {/* Tutor Eligibility Checklist */}
          {state.currentRole === 'tutor' && currentTutor && !isClosed && (
            <div className="mt-4 rounded-lg border border-[#D8DFDC] bg-[#F6F8F7] p-3.5 text-[13px]">
              <p className="font-bold text-[#0F241D]">Điều kiện ứng tuyển</p>
              <ul className="mt-2 space-y-1.5">
                <li className="flex items-center justify-between gap-2">
                  <span className="text-[#51605A]">1. Hồ sơ đạt tối thiểu</span>
                  {profileComplete ? (
                    <span className="font-semibold text-[#235699]">Đạt</span>
                  ) : (
                    <a
                      href="/gia-su/ho-so"
                      onClick={(e) => {
                        e.preventDefault();
                        navigate('/gia-su/ho-so');
                      }}
                      className="font-semibold text-[#C22E2E] underline"
                    >
                      Cập nhật ngay
                    </a>
                  )}
                </li>
                <li className="flex items-center justify-between gap-2">
                  <span className="text-[#51605A]">2. Xác minh căn cước OCR</span>
                  {ocrOk ? (
                    <span className="font-semibold text-[#235699]">Đã xác minh</span>
                  ) : (
                    <a
                      href="/gia-su/xac-minh"
                      onClick={(e) => {
                        e.preventDefault();
                        navigate('/gia-su/xac-minh');
                      }}
                      className="font-semibold text-[#C22E2E] underline"
                    >
                      {currentTutor.ocrStatus} — Hoàn tất OCR
                    </a>
                  )}
                </li>
                <li className="flex items-center justify-between gap-2">
                  <span className="text-[#51605A]">3. Trạng thái tài khoản</span>
                  <span className={`font-semibold ${accountOk ? 'text-[#235699]' : 'text-[#C22E2E]'}`}>
                    {currentTutor.restriction}
                  </span>
                </li>
              </ul>
            </div>
          )}

          {/* Primary CTA Row */}
          {isClosed && state.currentRole !== 'parent' ? (
            <div className="mt-5 rounded-lg border border-[#D8DFDC] bg-[#F6F8F7] p-3.5 text-[14px] font-semibold text-[#51605A]">
              Lớp này đã có gia sư hoặc đã ngừng tuyển ứng viên mới.
            </div>
          ) : alreadyApplied ? (
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#235699]/35 bg-[#EBF2FB] p-3.5">
              <div className="flex items-center gap-2 text-[#235699]">
                <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span className="text-[13px] font-bold">
                  Bạn đã ứng tuyển lớp này.
                </span>
              </div>
              <a
                href="/gia-su/lop-cua-toi"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/gia-su/lop-cua-toi');
                }}
                className="tt-press inline-flex min-h-[38px] items-center rounded-lg border border-[#0F241D] bg-white px-3.5 text-[13px] font-semibold text-[#0F241D] hover:bg-[#ECEFED]"
              >
                Xem Lớp của tôi
              </a>
            </div>
          ) : (
            <div className="mt-5 flex items-center gap-2.5">
              {state.currentRole === 'parent' ? (
                <button
                  type="button"
                  onClick={() => navigate(`/phu-huynh/bai-dang/${cls.id}`)}
                  className="tt-press min-h-[48px] flex-1 rounded-lg bg-[#0F241D] px-5 text-[15px] font-semibold text-white hover:bg-[#1B5E4A]"
                >
                  Chọn tối đa 3 gia sư
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setApplyOpen((v) => !v)}
                  className="tt-press min-h-[48px] flex-1 rounded-lg bg-[#0F241D] px-5 text-[15px] font-semibold text-white hover:bg-[#1B5E4A]"
                >
                  {applyOpen ? 'Thu gọn biểu mẫu ứng tuyển' : 'Ứng tuyển lớp học này'}
                </button>
              )}

              <button
                type="button"
                onClick={() => toggleShortlistClass(cls.id, !saved)}
                aria-label={saved ? 'Bỏ lưu lớp khỏi danh sách quan tâm' : 'Lưu lớp vào danh sách quan tâm'}
                className={`tt-press inline-flex h-[48px] w-[48px] shrink-0 items-center justify-center rounded-lg border ${
                  saved
                    ? 'border-[#C84B28] bg-[#FDF0EA] text-[#C84B28]'
                    : 'border-[#D8DFDC] bg-white text-[#0F241D] hover:bg-[#ECEFED]'
                }`}
              >
                <Heart className={`h-5 w-5 ${saved ? 'fill-[#C84B28]' : ''}`} aria-hidden="true" />
              </button>
            </div>
          )}

          {/* Inline Quick Apply Form */}
          {applyOpen && !alreadyApplied && !isClosed && (
            <form onSubmit={handleQuickApply} className="mt-4 space-y-3 rounded-lg border border-[#D8DFDC] bg-[#F6F8F7] p-4">
              <label htmlFor="ed-apply-intro" className="block text-[13px] font-semibold text-[#0F241D]">
                Lời giới thiệu gửi phụ huynh
              </label>
              <textarea
                id="ed-apply-intro"
                rows={3}
                value={introText}
                onChange={(e) => setIntroText(e.target.value)}
                className="w-full rounded-lg border border-[#D8DFDC] bg-white px-3 py-2 text-[14px]"
              />
              <fieldset>
                <legend className="text-[13px] font-semibold text-[#0F241D]">Khung giờ có thể dạy</legend>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {['Tối T2', 'Tối T3', 'Tối T4', 'Tối T5', 'Tối T6', 'Chiều T7', 'Sáng CN'].map((s) => (
                    <label
                      key={s}
                      className={`tt-press inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 text-[13px] font-medium ${
                        slots.includes(s)
                          ? 'border-[#0F241D] bg-[#E8F2EE] text-[#0F241D]'
                          : 'border-[#D8DFDC] bg-white text-[#51605A] hover:bg-[#ECEFED]'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={slots.includes(s)}
                        onChange={() =>
                          setSlots((prev) =>
                            prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s]
                          )
                        }
                        className="h-3.5 w-3.5 accent-[#0F241D]"
                      />
                      <span>{s}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
              <div className="flex flex-wrap gap-2">
                <button
                  type="submit"
                  disabled={state.currentRole === 'tutor' && !eligible}
                  className="tt-press min-h-[42px] flex-1 rounded-lg bg-[#C84B28] px-4 text-[14px] font-semibold text-white hover:bg-[#A33A1C] disabled:opacity-50"
                >
                  {state.currentRole === 'guest' ? 'Đăng nhập để ứng tuyển' : 'Gửi hồ sơ ứng tuyển'}
                </button>
                <a
                  href="/gia-su/ho-so"
                  onClick={(e) => {
                    e.preventDefault();
                    if (state.currentRole === 'guest') {
                      navigate('/dang-nhap');
                      return;
                    }
                    switchRole('tutor');
                    navigate('/gia-su/ho-so');
                  }}
                  className="inline-flex min-h-[42px] items-center rounded-lg border border-[#D8DFDC] bg-white px-3.5 text-[13px] font-semibold text-[#0F241D] hover:bg-[#ECEFED]"
                >
                  Sửa hồ sơ gia sư
                </a>
              </div>
            </form>
          )}

          {/* 3 Accordions (Section 3.3 DESIGN.md) */}
          <div className="mt-6 divide-y divide-[#D8DFDC] border-t border-[#D8DFDC]">
            {[
              {
                id: 'schedule' as const,
                title: 'Yêu cầu môn học & Lịch giảng dạy',
                body: `${cls.requirements} Hình thức ${cls.mode} tại ${cls.district} theo khung giờ ${cls.scheduleText}.`,
              },
              {
                id: 'privacy' as const,
                title: 'Phí nhận lớp & Bảo vệ số điện thoại',
                body: `Phí nhận lớp hiện hành: ${formatVnd(state.config.placementFee)}. Số điện thoại phụ huynh luôn được giữ kín và chỉ mở sau khi gia sư được chọn và thanh toán đúng hạn (${state.config.paymentDeadlineHours} giờ).`,
              },
              {
                id: 'trial' as const,
                title: 'Quy định dạy thử 14 ngày & Hoàn tiền',
                body: `Sau khi mở thông tin liên hệ, hai bên thống nhất buổi dạy thử trong vòng ${state.config.trialWarningDays} ngày. Phụ huynh và gia sư xác nhận kết quả độc lập trên hệ thống để kích hoạt dạy chính thức hoặc hoàn phí minh bạch.`,
              },
            ].map((acc) => {
              const isOpen = openAccordion === acc.id;
              return (
                <div key={acc.id}>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => {
                      setOpenAccordion(acc.id);
                      animatePanelSwap(accordionBodyRef.current);
                    }}
                    className="flex min-h-[48px] w-full items-center justify-between gap-2 py-3 text-left text-[14px] font-bold text-[#0F241D]"
                  >
                    <span>{acc.title}</span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-[#51605A] transition-transform ${
                        isOpen ? 'rotate-180 text-[#C84B28]' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                  {isOpen && (
                    <div ref={accordionBodyRef}>
                      <p className="pb-4 text-[14px] leading-relaxed text-[#51605A]">{acc.body}</p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </aside>
      </div>

      {/* Mobile Sticky Bottom Action Bar rendered via portal outside ScrollSmoother */}
      {typeof document !== 'undefined' &&
        createPortal(
          <div className="fixed bottom-0 left-0 right-0 z-30 flex items-center justify-between gap-3 border-t border-[#D8DFDC] bg-white px-4 py-2.5 shadow-[0_-8px_20px_rgba(15,36,29,0.08)] md:hidden">
            <div>
              <p className="text-[12px] font-medium text-[#51605A]">Học phí đề xuất</p>
              <p className="font-mono-tabular text-[16px] font-bold text-[#0F241D]">
                {formatVnd(cls.feePerSession)}/buổi
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                if (state.currentRole === 'parent') {
                  navigate(`/phu-huynh/bai-dang/${cls.id}`);
                } else if (saved) {
                  setShortlistOpen(true);
                } else {
                  toggleShortlistClass(cls.id, false);
                  setApplyOpen(true);
                  setTimeout(() => {
                    document.getElementById('ed-apply-intro')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                  }, 60);
                }
              }}
              className="tt-press min-h-[44px] whitespace-nowrap rounded-lg bg-[#0F241D] px-5 text-[14px] font-semibold text-white"
            >
              {state.currentRole === 'parent' ? 'Chọn gia sư' : saved ? 'Mở danh sách chọn' : 'Lưu & Ứng tuyển'}
            </button>
          </div>,
          document.body
        )}
    </div>
  );
};
